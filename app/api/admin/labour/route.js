import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import Builder from "@/models/builderSchema";
import Labourer from "@/models/labourerSchema";
import LabourReport from "@/models/labourReportSchema";
import LabourContactRequest from "@/models/labourContactRequestSchema";
import { isValidObjectId } from "@/app/lib/labour/search";
import { isBuilderSubscriptionRequired } from "@/app/lib/labour/access";
import { getAdminUser } from "../auth";
import { sendApprovalEmail } from "@/app/lib/labour/emails";
import { notifyAdminsPending, notifyUser, signalUser } from "@/app/lib/realtime";

export const dynamic = "force-dynamic";

// Accounts created before approval existed have no approvalStatus: treat them as pending.
const PENDING = { approvalStatus: { $in: ["pending", null] } };

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function getStats() {
  const n = await Promise.all([
    Labourer.countDocuments(),
    Builder.countDocuments(),
    LabourContactRequest.countDocuments(),
    LabourContactRequest.countDocuments({ status: "accepted" }),
    LabourReport.countDocuments({ status: "open" }),
    Builder.countDocuments(PENDING),
    Labourer.countDocuments(PENDING),
  ]);
  return { labourers: n[0], builders: n[1], requests: n[2], accepted: n[3], openReports: n[4], pending: n[5] + n[6] };
}

export async function GET(req) {
  if (!(await getAdminUser())) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  await connectDB();
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "labourers";
  const q = String(searchParams.get("q") || "").trim();
  const status = searchParams.get("status") || "";

  if (type === "pending") {
    const pick = "-password -otp -otpExpires -shortlist -location";
    const [builders, labourers] = await Promise.all([
      Builder.find(PENDING).select(pick).sort({ createdAt: 1 }).lean(),
      Labourer.find(PENDING).select(pick).sort({ createdAt: 1 }).lean(),
    ]);
    const items = [
      ...builders.map((b) => ({ ...b, kind: "builder" })),
      ...labourers.map((l) => ({ ...l, kind: "labourer" })),
    ].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    return NextResponse.json({ items, stats: await getStats(), subscriptionRequired: isBuilderSubscriptionRequired() });
  }

  if (type === "reports") {
    const reports = await LabourReport.find(status ? { status } : {})
      .populate("target", "fullName companyName email status")
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    return NextResponse.json({ reports });
  }

  const filter = {};
  if (status === "pending") Object.assign(filter, PENDING);
  else if (["approved", "rejected"].includes(status)) filter.approvalStatus = status;
  else if (status) filter.status = status;
  if (q) {
    const re = new RegExp(escapeRe(q), "i");
    filter.$or = [{ fullName: re }, { email: re }, { city: re }, { postcode: re }, ...(type === "builders" ? [{ companyName: re }] : [])];
  }

  const Model = type === "builders" ? Builder : Labourer;
  const [items, stats] = await Promise.all([
    Model.find(filter).select("-password -otp -otpExpires -shortlist -location").sort({ createdAt: -1 }).limit(300).lean(),
    getStats(),
  ]);

  return NextResponse.json({ items, stats, subscriptionRequired: isBuilderSubscriptionRequired() });
}

/**
 * body:
 *  { type: "labourer"|"builder", id, action: "suspend"|"unsuspend", reason? }
 *  { type: "builder", id, action: "setSubscription", status: "active"|"none", expiresAt? }
 *  { type: "report", id, action: "reviewed"|"suspend" }
 */
export async function PATCH(req) {
  if (!(await getAdminUser())) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  if (!isValidObjectId(body.id)) return NextResponse.json({ message: "Invalid id" }, { status: 400 });
  await connectDB();

  if (body.type === "report") {
    const report = await LabourReport.findById(body.id);
    if (!report) return NextResponse.json({ message: "Report not found" }, { status: 404 });
    if (body.action === "suspend") {
      const Model = report.targetModel === "Builder" ? Builder : Labourer;
      await Model.updateOne({ _id: report.target }, { $set: { status: "suspended", suspendedReason: report.reason } });
      report.status = "actioned";
    } else {
      report.status = "reviewed";
    }
    report.reviewedAt = new Date();
    await report.save();
    return NextResponse.json({ message: body.action === "suspend" ? "Profile suspended" : "Report marked as reviewed" });
  }

  const Model = body.type === "builder" ? Builder : body.type === "labourer" ? Labourer : null;
  if (!Model) return NextResponse.json({ message: "Invalid type" }, { status: 400 });

  // Document verification: nothing is ever verified automatically.
  if (body.action === "verifyDoc" || body.action === "rejectDoc") {
    if (body.type !== "labourer" || !isValidObjectId(body.docId)) return NextResponse.json({ message: "Invalid document" }, { status: 400 });
    const verified = body.action === "verifyDoc";
    const note = String(body.note || "").slice(0, 300);
    const result = await Labourer.updateOne(
      { _id: body.id, "documents._id": body.docId },
      { $set: { "documents.$.status": verified ? "verified" : "rejected", "documents.$.adminNote": note, "documents.$.reviewedAt": new Date() } },
    );
    if (!result.matchedCount) return NextResponse.json({ message: "Document not found" }, { status: 404 });
    const worker = await Labourer.findById(body.id).select("documents fullName").lean();
    const doc = worker.documents.find((d) => String(d._id) === String(body.docId));
    notifyAdminsPending();
    notifyUser(body.id, verified
      ? { type: "success", title: `${doc.type} verified`, message: "It now shows as verified on your profile.", link: "/dashboard/labourer" }
      : { type: "error", title: `${doc.type} was not verified`, message: note || "Please upload a clearer or valid document.", link: "/dashboard/labourer" });
    signalUser(body.id, "account:update");
    return NextResponse.json({ message: verified ? "Document verified" : "Document rejected" });
  }

  if (body.action === "approve" || body.action === "reject") {
    const approved = body.action === "approve";
    const reason = approved ? "" : String(body.reason || "").slice(0, 300);
    const account = await Model.findByIdAndUpdate(
      body.id,
      { $set: { approvalStatus: approved ? "approved" : "rejected", approvedAt: approved ? new Date() : null, rejectionReason: reason } },
      { new: true },
    ).select("fullName email");
    if (!account) return NextResponse.json({ message: "Account not found" }, { status: 404 });
    await sendApprovalEmail({ account, role: body.type, approved, reason });
    notifyAdminsPending();
    notifyUser(account._id, approved
      ? { type: "success", title: "Your account is approved", message: body.type === "builder" ? "You can now send contact requests." : "Your profile is now visible to builders.", link: `/dashboard/${body.type}` }
      : { type: "error", title: "Your account was not approved", message: reason, link: `/dashboard/${body.type}` });
    signalUser(account._id, "account:update");
    return NextResponse.json({ message: approved ? "Account approved" : "Account rejected" });
  }

  if (body.action === "suspend" || body.action === "unsuspend") {
    const suspended = body.action === "suspend";
    const result = await Model.updateOne(
      { _id: body.id },
      { $set: { status: suspended ? "suspended" : "active", suspendedReason: suspended ? String(body.reason || "").slice(0, 300) : "" } },
    );
    if (!result.matchedCount) return NextResponse.json({ message: "Account not found" }, { status: 404 });
    if (suspended && body.type === "labourer") {
      await LabourContactRequest.updateMany({ labourer: body.id, status: "pending" }, { $set: { status: "cancelled" } });
    }
    return NextResponse.json({ message: suspended ? "Account suspended" : "Account reactivated" });
  }

  if (body.action === "setSubscription" && body.type === "builder") {
    const active = body.status === "active";
    const expiresAt = active && body.expiresAt ? new Date(body.expiresAt) : null;
    await Builder.updateOne(
      { _id: body.id },
      {
        $set: {
          "subscription.status": active ? "active" : "none",
          "subscription.startedAt": active ? new Date() : null,
          "subscription.expiresAt": expiresAt && !Number.isNaN(expiresAt.getTime()) ? expiresAt : null,
        },
      },
    );
    return NextResponse.json({ message: active ? "Subscription activated" : "Subscription removed" });
  }

  return NextResponse.json({ message: "Invalid action" }, { status: 400 });
}

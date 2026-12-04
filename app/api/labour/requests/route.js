import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import Labourer from "@/models/labourerSchema";
import Builder from "@/models/builderSchema";
import LabourContactRequest from "@/models/labourContactRequestSchema";
import { builderCanContact, getLabourSession, toUtcDay } from "@/app/lib/labour/access";
import { isValidObjectId } from "@/app/lib/labour/search";
import { normalisePostcode } from "@/app/lib/labour/constants";
import { sendNewRequestEmail } from "@/app/lib/labour/emails";
import { notifyUser, signalUser } from "@/app/lib/realtime";

export const dynamic = "force-dynamic";
const DAILY_LIMIT = 30;

// Lists requests for the signed-in builder (sent) or labourer (received).
// Contact details are only included where the request is accepted.
export async function GET() {
  const { user, account } = await getLabourSession();
  if (!account) return NextResponse.json({ message: "Please log in" }, { status: 401 });
  await connectDB();

  if (user.role === "builder") {
    const requests = await LabourContactRequest.find({ builder: account._id })
      .populate("labourer", "fullName picture skills dayRate city status email phone")
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    return NextResponse.json({
      requests: requests.map((r) => {
        const l = r.labourer || {};
        const accepted = r.status === "accepted" && l.status === "active";
        return {
          _id: String(r._id),
          status: r.status,
          message: r.message,
          workDate: r.workDate,
          sitePostcode: r.sitePostcode,
          createdAt: r.createdAt,
          respondedAt: r.respondedAt,
          labourer: l._id
            ? {
                _id: String(l._id),
                fullName: l.fullName,
                picture: l.picture,
                skills: l.skills,
                dayRate: l.dayRate,
                city: l.city,
                ...(accepted && { email: l.email, phone: l.phone }),
              }
            : null,
        };
      }),
    });
  }

  const requests = await LabourContactRequest.find({ labourer: account._id, status: { $ne: "cancelled" } })
    .populate("builder", "fullName companyName trade city email phone status")
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();
  return NextResponse.json({
    requests: requests.map((r) => {
      const b = r.builder || {};
      return {
        _id: String(r._id),
        status: r.status,
        message: r.message,
        workDate: r.workDate,
        sitePostcode: r.sitePostcode,
        createdAt: r.createdAt,
        respondedAt: r.respondedAt,
        builder: b._id
          ? {
              _id: String(b._id),
              fullName: b.fullName,
              companyName: b.companyName,
              trade: b.trade,
              city: b.city,
              ...(r.status === "accepted" && { email: b.email, phone: b.phone }),
            }
          : null,
      };
    }),
  });
}

// Builder sends a contact request.
export async function POST(req) {
  try {
    const { user, account } = await getLabourSession();
    if (!account || user.role !== "builder") {
      return NextResponse.json({ message: "Log in as a builder to send contact requests" }, { status: 401 });
    }
    if (account.approvalStatus !== "approved") {
      return NextResponse.json(
        { message: "Your builder account is waiting for admin approval. You can send requests once it is approved.", code: "PENDING_APPROVAL" },
        { status: 403 },
      );
    }
    if (!builderCanContact(account)) {
      return NextResponse.json(
        { message: "An active builder subscription is needed to send contact requests.", code: "SUBSCRIPTION_REQUIRED" },
        { status: 402 },
      );
    }

    const { labourerId, message, workDate, sitePostcode } = await req.json();
    if (!isValidObjectId(labourerId)) return NextResponse.json({ message: "Invalid labourer" }, { status: 400 });

    await connectDB();
    const labourer = await Labourer.findOne({ _id: labourerId, status: "active", isVerified: true, approvalStatus: "approved", profileStatus: { $ne: "deactivated" } });
    if (!labourer) return NextResponse.json({ message: "Labourer not found" }, { status: 404 });

    const open = await LabourContactRequest.findOne({
      builder: account._id,
      labourer: labourerId,
      status: { $in: ["pending", "accepted"] },
    });
    if (open) {
      return NextResponse.json(
        { message: open.status === "accepted" ? "This labourer already accepted your request" : "You already have a pending request with this labourer" },
        { status: 409 },
      );
    }

    const sentToday = await LabourContactRequest.countDocuments({
      builder: account._id,
      createdAt: { $gte: new Date(Date.now() - 24 * 3600 * 1000) },
    });
    if (sentToday >= DAILY_LIMIT) {
      return NextResponse.json({ message: `Daily limit reached (${DAILY_LIMIT} requests). Try again tomorrow.` }, { status: 429 });
    }

    const request = await LabourContactRequest.create({
      builder: account._id,
      labourer: labourerId,
      message: String(message || "").trim().slice(0, 1000),
      workDate: toUtcDay(workDate),
      sitePostcode: normalisePostcode(sitePostcode || "").slice(0, 10),
    });
    await Builder.updateOne({ _id: account._id }, { $addToSet: { shortlist: labourerId } });

    await sendNewRequestEmail({ labourer, builder: account, request });
    notifyUser(labourer._id, {
      title: "New contact request",
      message: `${account.companyName || account.fullName} wants to contact you about work.`,
      link: "/dashboard/labourer",
    });
    signalUser(labourer._id, "requests:update");
    return NextResponse.json({ message: "Request sent. You will get an email when they reply.", requestId: String(request._id) }, { status: 201 });
  } catch (error) {
    console.error("[labour/requests POST]", error);
    return NextResponse.json({ message: "Could not send the request" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/config/db";
import BabySitterRegistration from "@/models/BabySitterRegistrationSchema";
import { CATEGORY_LABEL } from "@/app/lib/providerServices";
import { sendEmail } from "@/app/lib/mailer";
import { notifyAdminsPending, notifyUser } from "@/app/lib/realtime";
import { getAdminUser } from "../auth";

export const dynamic = "force-dynamic";
const esc = (v = "") => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Approve or reject a service a provider added: { providerId, serviceId, action, reason }
export async function PATCH(req) {
  if (!(await getAdminUser())) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const { providerId, serviceId, action, reason = "" } = await req.json();
  if (!mongoose.Types.ObjectId.isValid(providerId || "") || !mongoose.Types.ObjectId.isValid(serviceId || "") || !["approve", "reject"].includes(action)) {
    return NextResponse.json({ message: "Invalid request" }, { status: 400 });
  }
  await connectDB();
  const provider = await BabySitterRegistration.findById(providerId);
  const service = provider?.additionalServices.id(serviceId);
  if (!service) return NextResponse.json({ message: "Service not found" }, { status: 404 });

  const approved = action === "approve";
  service.status = approved ? "approved" : "rejected";
  service.reviewedAt = new Date();
  service.rejectionReason = approved ? "" : String(reason).slice(0, 300);
  await provider.save();

  const label = CATEGORY_LABEL[service.category];
  notifyAdminsPending();
  notifyUser(provider._id, approved
    ? { type: "success", title: `${label} approved`, message: "Clients can now find you for this service.", link: "/dashboard/babySitter" }
    : { type: "error", title: `${label} was not approved`, message: service.rejectionReason, link: "/dashboard/babySitter" });
  sendEmail({
    to: provider.email,
    subject: approved ? `Your ${label.toLowerCase()} service is approved on JungleZone` : `Update on your ${label.toLowerCase()} service on JungleZone`,
    html: approved
      ? `<p>Hi ${esc(provider.fullName)},</p><p>Your <strong>${label}</strong> service is now approved. Clients searching for ${label.toLowerCase()} can find your profile.</p>`
      : `<p>Hi ${esc(provider.fullName)},</p><p>We could not approve your <strong>${label}</strong> service.</p>${service.rejectionReason ? `<p>Reason: ${esc(service.rejectionReason)}</p>` : ""}<p>You can update it from your dashboard and submit it again.</p>`,
  }).catch((e) => console.error("[provider-services] email failed:", e?.message));

  return NextResponse.json({ message: approved ? `${label} approved` : `${label} rejected` });
}

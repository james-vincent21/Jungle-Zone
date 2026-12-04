import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import Labourer from "@/models/labourerSchema";
import LabourContactRequest from "@/models/labourContactRequestSchema";
import { getLabourSession, PUBLIC_LABOURER_FIELDS, toPublicLabourer } from "@/app/lib/labour/access";
import { isValidObjectId } from "@/app/lib/labour/search";

export const dynamic = "force-dynamic";

// Public profile. Contact details are added ONLY for a builder whose request
// this labourer has accepted.
export async function GET(_req, { params }) {
  const { id } = await params;
  if (!isValidObjectId(id)) return NextResponse.json({ message: "Not found" }, { status: 404 });
  await connectDB();
  const labourer = await Labourer.findOne({ _id: id, status: "active", isVerified: true, approvalStatus: "approved", profileStatus: { $ne: "deactivated" } })
    .select(`${PUBLIC_LABOURER_FIELDS} email phone`)
    .lean();
  if (!labourer) return NextResponse.json({ message: "Not found" }, { status: 404 });

  const { user, account } = await getLabourSession();
  let viewer = { role: user?.role || null, shortlisted: false, request: null, contact: null };

  if (account && user.role === "builder") {
    const latest = await LabourContactRequest.findOne({ builder: account._id, labourer: id })
      .sort({ createdAt: -1 })
      .lean();
    viewer.shortlisted = (account.shortlist || []).some((x) => String(x) === id);
    if (latest) viewer.request = { _id: String(latest._id), status: latest.status, createdAt: latest.createdAt };
    if (latest?.status === "accepted") viewer.contact = { email: labourer.email, phone: labourer.phone };
  }

  return NextResponse.json({ labourer: toPublicLabourer(labourer), viewer });
}

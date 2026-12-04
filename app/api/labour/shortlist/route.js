import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import Labourer from "@/models/labourerSchema";
import LabourContactRequest from "@/models/labourContactRequestSchema";
import { getLabourSession, PUBLIC_LABOURER_FIELDS, toPublicLabourer } from "@/app/lib/labour/access";
import { isValidObjectId } from "@/app/lib/labour/search";

export const dynamic = "force-dynamic";

const builderOnly = async () => {
  const { user, account } = await getLabourSession();
  if (!account || user.role !== "builder") return null;
  return account;
};

export async function GET() {
  const builder = await builderOnly();
  if (!builder) return NextResponse.json({ message: "Builders only" }, { status: 401 });
  await connectDB();
  const [labourers, requests] = await Promise.all([
    Labourer.find({ _id: { $in: builder.shortlist }, status: "active", approvalStatus: "approved", profileStatus: { $ne: "deactivated" } }).select(PUBLIC_LABOURER_FIELDS).lean(),
    LabourContactRequest.find({ builder: builder._id, labourer: { $in: builder.shortlist } }).sort({ createdAt: -1 }).lean(),
  ]);
  const latest = new Map();
  for (const r of requests) if (!latest.has(String(r.labourer))) latest.set(String(r.labourer), r.status);
  return NextResponse.json({
    labourers: labourers.map((l) => toPublicLabourer(l, { requestStatus: latest.get(String(l._id)) || null })),
  });
}

export async function POST(req) {
  const builder = await builderOnly();
  if (!builder) return NextResponse.json({ message: "Log in as a builder to shortlist" }, { status: 401 });
  const { labourerId } = await req.json();
  if (!isValidObjectId(labourerId)) return NextResponse.json({ message: "Invalid labourer" }, { status: 400 });
  await connectDB();
  if (!(await Labourer.exists({ _id: labourerId, status: "active", approvalStatus: "approved", profileStatus: { $ne: "deactivated" } }))) {
    return NextResponse.json({ message: "Labourer not found" }, { status: 404 });
  }
  if (builder.shortlist.length >= 200) return NextResponse.json({ message: "Shortlist is full (200)" }, { status: 400 });
  await builder.constructor.updateOne({ _id: builder._id }, { $addToSet: { shortlist: labourerId } });
  return NextResponse.json({ message: "Added to shortlist" });
}

export async function DELETE(req) {
  const builder = await builderOnly();
  if (!builder) return NextResponse.json({ message: "Builders only" }, { status: 401 });
  const { labourerId } = await req.json();
  if (!isValidObjectId(labourerId)) return NextResponse.json({ message: "Invalid labourer" }, { status: 400 });
  await builder.constructor.updateOne({ _id: builder._id }, { $pull: { shortlist: labourerId } });
  return NextResponse.json({ message: "Removed from shortlist" });
}

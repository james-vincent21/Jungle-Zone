import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import Labourer from "@/models/labourerSchema";
import LabourReport from "@/models/labourReportSchema";
import { getAuthenticatedUser } from "@/middleware/auth";
import { isValidObjectId } from "@/app/lib/labour/search";
import { REPORT_REASONS } from "@/app/lib/labour/constants";


export async function POST(req, { params }) {
  try {
    const { id } = await params;
    if (!isValidObjectId(id)) return NextResponse.json({ message: "Not found" }, { status: 404 });
    const user = await getAuthenticatedUser();
    if (!user?.id) return NextResponse.json({ message: "Please log in to report a profile" }, { status: 401 });

    const { reason, details } = await req.json();
    if (!REPORT_REASONS.includes(reason)) return NextResponse.json({ message: "Choose a reason" }, { status: 400 });

    await connectDB();
    if (!(await Labourer.exists({ _id: id }))) return NextResponse.json({ message: "Not found" }, { status: 404 });

    const recent = await LabourReport.exists({
      target: id,
      reporterId: user.id,
      createdAt: { $gte: new Date(Date.now() - 24 * 3600 * 1000) },
    });
    if (recent) return NextResponse.json({ message: "You have already reported this profile today" }, { status: 429 });

    await LabourReport.create({
      targetType: "labourer",
      targetModel: "Labourer",
      target: id,
      reporterId: user.id,
      reporterRole: user.role,
      reporterEmail: user.email || "",
      reason,
      details: String(details || "").slice(0, 2000),
    });
    return NextResponse.json({ message: "Thanks. Our team will review this profile." }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ message: "Could not send the report" }, { status: 500 });
  }
}

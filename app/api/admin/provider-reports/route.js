import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import Report from "@/models/reportSchema";
import BabySitterRegistration from "@/models/BabySitterRegistrationSchema";
import { verifyAdmin } from "../auth";

export async function GET() {
  try {
    await verifyAdmin();
    await connectDB();
    const reports = await Report.find()
      .populate("sitter", "fullName companyName email serviceCategory isApproved")
      .populate("parent", "fullName email")
      .sort({ createdAt: -1 }).limit(100).lean();
    return NextResponse.json({ reports });
  } catch (error) {
    return NextResponse.json({ error: error.message || "Could not load reports" }, { status: 500 });
  }
}

export async function PATCH(req) {
  try {
    await verifyAdmin();
    const body = await req.json();
    if (!mongoose.Types.ObjectId.isValid(body.reportId || "") || !["reviewed", "remove"].includes(body.action)) {
      return NextResponse.json({ error: "Choose a report and a valid action" }, { status: 400 });
    }
    await connectDB();
    const report = await Report.findById(body.reportId);
    if (!report) return NextResponse.json({ error: "Report not found" }, { status: 404 });
    if (body.action === "remove") {
      await BabySitterRegistration.updateOne({ _id: report.sitter, serviceCategory: "cleaning" }, { $set: { isApproved: false } });
      // If cleaning was an added service, take only that service down.
      await BabySitterRegistration.updateOne(
        { _id: report.sitter, additionalServices: { $elemMatch: { category: "cleaning", status: "approved" } } },
        { $set: { "additionalServices.$.status": "removed", "additionalServices.$.reviewedAt": new Date() } },
      );
      report.status = "actioned";
    } else {
      report.status = "reviewed";
    }
    report.reviewedAt = new Date();
    await report.save();
    return NextResponse.json({ message: body.action === "remove" ? "Cleaning profile removed from public listings" : "Report marked as reviewed" });
  } catch (error) {
    return NextResponse.json({ error: error.message || "Could not update report" }, { status: 500 });
  }
}

import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import BabySitterRegistration from "@/models/BabySitterRegistrationSchema";
import Report from "@/models/reportSchema";
import { getAuthenticatedUser } from "@/middleware/auth";

export async function POST(req, context) {
  try {
    const auth = await getAuthenticatedUser();
    if (!auth?.id || auth.role !== "parent") return NextResponse.json({ error: "Log in to report a provider" }, { status: 401 });
    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid provider" }, { status: 400 });
    const { report = "" } = await req.json();
    const reason = String(report).trim();
    if (reason.length < 10 || reason.length > 1000) return NextResponse.json({ error: "Describe the issue in 10–1000 characters" }, { status: 400 });
    await connectDB();
    const provider = await BabySitterRegistration.findOne({ _id: id, $or: [{ serviceCategory: "cleaning" }, { additionalServices: { $elemMatch: { category: "cleaning", status: "approved" } } }] }).select("_id");
    if (!provider) return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    await Report.create({ sitter: id, parent: auth.id, report: reason });
    return NextResponse.json({ message: "Report received for review" }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message || "Could not submit report" }, { status: 500 });
  }
}

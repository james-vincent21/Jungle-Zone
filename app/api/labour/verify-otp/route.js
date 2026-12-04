import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import Builder from "@/models/builderSchema";
import Labourer from "@/models/labourerSchema";

export const dynamic = "force-dynamic";

export async function POST(req) {
  try {
    const { email, otp, role } = await req.json();
    const normalizedEmail = String(email || "").trim().toLowerCase();
    if (!normalizedEmail || !otp || !["builder", "labourer"].includes(role)) {
      return NextResponse.json({ message: "Email, role and code are required" }, { status: 400 });
    }
    await connectDB();
    const Model = role === "builder" ? Builder : Labourer;
    const account = await Model.findOne({ email: normalizedEmail });
    if (!account) return NextResponse.json({ message: "Account not found" }, { status: 404 });
    if (account.isVerified) return NextResponse.json({ message: "Email already verified" });
    if (!account.otp || account.otp !== String(otp).trim()) {
      return NextResponse.json({ message: "Incorrect verification code" }, { status: 400 });
    }
    if (!account.otpExpires || account.otpExpires.getTime() < Date.now()) {
      return NextResponse.json({ message: "Code has expired. Please request a new one." }, { status: 400 });
    }
    account.isVerified = true;
    account.otp = "";
    account.otpExpires = null;
    await account.save();
    return NextResponse.json({ message: "Email verified. You can now log in." });
  } catch (error) {
    return NextResponse.json({ message: error.message || "Server error" }, { status: 500 });
  }
}

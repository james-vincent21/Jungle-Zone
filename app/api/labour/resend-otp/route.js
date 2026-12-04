import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import Builder from "@/models/builderSchema";
import Labourer from "@/models/labourerSchema";
import { sendEmail } from "@/app/lib/mailer";
import { otpEmail } from "@/app/lib/emailTemplates";
import { generateOtp, OTP_EXPIRY_MINUTES } from "@/app/lib/otp";

export const dynamic = "force-dynamic";

export async function POST(req) {
  try {
    const { email, role } = await req.json();
    const normalizedEmail = String(email || "").trim().toLowerCase();
    if (!normalizedEmail || !["builder", "labourer"].includes(role)) {
      return NextResponse.json({ message: "Email and role are required" }, { status: 400 });
    }
    await connectDB();
    const Model = role === "builder" ? Builder : Labourer;
    const account = await Model.findOne({ email: normalizedEmail });
    if (!account) return NextResponse.json({ message: "Account not found" }, { status: 404 });
    if (account.isVerified) return NextResponse.json({ message: "Email already verified" });

    const otp = generateOtp();
    account.otp = otp;
    account.otpExpires = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
    await account.save();

    await sendEmail({
      to: normalizedEmail,
      subject: "Your JungleZone verification code",
      html: otpEmail({ name: account.fullName, otp, expiryMinutes: OTP_EXPIRY_MINUTES }),
    });
    return NextResponse.json({ message: "A new code has been sent to your email" });
  } catch (error) {
    return NextResponse.json({ message: "Could not send the code. Please try again." }, { status: 500 });
  }
}

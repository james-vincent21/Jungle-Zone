import bcrypt from "bcrypt";
import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import Builder from "@/models/builderSchema";
import Labourer from "@/models/labourerSchema";
import { emailInUse } from "@/app/lib/labour/access";
import { BUILDER_TRADES, normalisePostcode, slugify, UK_POSTCODE_RE } from "@/app/lib/labour/constants";
import { parseWorkerFields } from "@/app/lib/labour/workerFields";
import { geocodeUk, toPoint } from "@/app/lib/labour/geo";
import { saveProfilePhoto } from "@/app/lib/imageUpload";
import { sendEmail } from "@/app/lib/mailer";
import { otpEmail } from "@/app/lib/emailTemplates";
import { generateOtp, OTP_EXPIRY_MINUTES } from "@/app/lib/otp";
import { notifyAdminsPending } from "@/app/lib/realtime";

export const runtime = "nodejs";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

const str = (form, key) => String(form.get(key) ?? "").trim();
const list = (form, key) => {
  const raw = form.getAll(key).flatMap((v) => String(v).split(","));
  return Array.from(new Set(raw.map((v) => v.trim()).filter(Boolean)));
};

export async function POST(req) {
  try {
    const form = await req.formData();
    const role = str(form, "role");
    if (!["builder", "labourer"].includes(role)) {
      return NextResponse.json({ message: "Choose builder or labourer" }, { status: 400 });
    }

    const fullName = str(form, "fullName");
    const email = str(form, "email").toLowerCase();
    const password = String(form.get("password") || "");
    const phone = str(form, "phone");
    const city = str(form, "city");
    const postcode = normalisePostcode(str(form, "postcode"));
    const acceptedDisclaimer = str(form, "acceptDisclaimer") === "true";

    const errors = [];
    if (fullName.length < 2) errors.push("Full name");
    if (!EMAIL_RE.test(email)) errors.push("Valid email");
    if (password.length < 8) errors.push("Password (at least 8 characters)");
    if (!/^[+\d][\d\s()-]{7,}$/.test(phone)) errors.push("Valid phone number");
    if (!city) errors.push("City");
    if (!UK_POSTCODE_RE.test(postcode.replace(/\s/g, ""))) errors.push("Valid UK postcode");
    if (!acceptedDisclaimer) errors.push("Agreement to the introduction-only disclaimer");

    let labourerFields = {};
    let builderFields = {};

    if (role === "builder") {
      const trade = str(form, "trade");
      if (!trade || !BUILDER_TRADES.includes(trade)) errors.push("Trade");
      builderFields = { companyName: str(form, "companyName"), trade };
    } else {
      const { values, errors: workerErrors } = parseWorkerFields({
        trade: str(form, "trade"),
        jobTitle: str(form, "jobTitle"),
        bio: str(form, "bio"),
        skills: list(form, "skills"),
        dayRate: str(form, "dayRate"),
        hourlyRate: str(form, "hourlyRate"),
        experienceYears: str(form, "experienceYears"),
        travelRadiusMiles: str(form, "travelRadiusMiles"),
        workingHours: list(form, "workingHours"),
        preferredLocations: list(form, "preferredLocations"),
        availableFrom: str(form, "availableFrom"),
        workDays: list(form, "workDays"),
        cscs: { hasCard: str(form, "cscsHasCard") === "true", cardType: str(form, "cscsCardType"), expiryDate: str(form, "cscsExpiry") },
      });
      errors.push(...workerErrors);
      labourerFields = values;
    }

    if (errors.length) {
      return NextResponse.json({ message: `Please check: ${errors.join(", ")}` }, { status: 400 });
    }

    await connectDB();
    if (await emailInUse(email)) {
      return NextResponse.json({ message: "An account with this email already exists. Please log in." }, { status: 409 });
    }

    const otp = generateOtp();
    const base = {
      fullName,
      email,
      phone,
      city,
      citySlug: slugify(city),
      postcode,
      password: await bcrypt.hash(password, 10),
      otp,
      otpExpires: new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000),
      isVerified: false,
      acceptedDisclaimerAt: new Date(),
    };

    if (role === "builder") {
      await Builder.create({ ...base, ...builderFields });
    } else {
      const photo = form.get("photo");
      let picture = "";
      if (photo && typeof photo === "object" && photo.size > 0) {
        if (!String(photo.type).startsWith("image/") || photo.size > MAX_PHOTO_BYTES) {
          return NextResponse.json({ message: "Photo must be an image under 5 MB" }, { status: 400 });
        }
        picture = await saveProfilePhoto(
          { buffer: Buffer.from(await photo.arrayBuffer()), originalname: photo.name || "photo.jpg" },
          "labour",
        );
      }
      const geo = await geocodeUk(postcode);
      await Labourer.create({ ...base, ...labourerFields, picture, location: toPoint(geo) });
    }

    notifyAdminsPending({ title: `New ${role} waiting for approval`, message: fullName, link: "/dashboard/admin?tab=pending" });

    try {
      await sendEmail({
        to: email,
        subject: "Verify your JungleZone email",
        html: otpEmail({ name: fullName, otp, expiryMinutes: OTP_EXPIRY_MINUTES }),
      });
    } catch (mailErr) {
      console.error("[labour/register] OTP email failed:", mailErr?.message);
    }

    return NextResponse.json(
      { message: "Account created. Check your email for the verification code.", requiresVerification: true, email, role },
      { status: 201 },
    );
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json({ message: "An account with this email already exists." }, { status: 409 });
    }
    console.error("[labour/register]", error);
    return NextResponse.json({ message: "Could not create the account. Please try again." }, { status: 500 });
  }
}

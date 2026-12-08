import { connectDB } from "@/config/db";
import { signToken } from "@/middleware/auth";
import adminSchema from "@/models/adminSchema";
import BabySitterRegistration from "@/models/BabySitterRegistrationSchema";
import parentSchema from "@/models/parentSchema";
import Builder from "@/models/builderSchema";
import Labourer from "@/models/labourerSchema";
import bcrypt from "bcrypt";
import { NextResponse } from "next/server";
import { resolveAuthAccount } from "@/app/lib/authAccountResolver";
import { recordActivity } from "@/app/lib/activityLogger";

export async function POST(req) {
  try {
    const { email, password, userAgent, timezone } = await req.json();
    if (!email || !password)
      return NextResponse.json(
        { message: "All fields required" },
        { status: 400 },
      );

    await connectDB();

    const normalizedEmail = String(email).trim().toLowerCase();
    // Match the stored email regardless of case or stray spaces.
    const emailMatch = { email: new RegExp(`^\\s*${normalizedEmail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "i") };
    const [parent, sitter, admin, builder, labourer] = await Promise.all([
      parentSchema.findOne(emailMatch),
      BabySitterRegistration.findOne(emailMatch),
      adminSchema.findOne(emailMatch),
      Builder.findOne({ email: normalizedEmail }),
      Labourer.findOne({ email: normalizedEmail }),
    ]);

    const resolved = resolveAuthAccount({ parent, sitter, admin, builder, labourer, email: normalizedEmail });
    let account = resolved.account;
    let role = resolved.role;
    let passwordChecked = false;

    // Admin emails always sign in as admin. Admin records added from the panel
    // have no password, so accept the password of another account on the same
    // email (parent, provider, builder or labourer) and still open the admin panel.
    if (role === "admin" && !account?.password) {
      const withPassword = [sitter, parent, builder, labourer].find((doc) => doc?.password && doc.provider !== "google");
      if (withPassword) {
        if (!(await bcrypt.compare(password, withPassword.password))) {
          return NextResponse.json({ message: "Invalid credentials" }, { status: 401 });
        }
        account = admin || withPassword;
        passwordChecked = true;
      }
    }

    if (!account)
      return NextResponse.json(
        { message: "Invalid credentials" },
        { status: 401 },
      );

    if (account.isVerified === false)
      return NextResponse.json(
        {
          message:
            "Please verify your email address first. Check your inbox for the verification code sent during signup.",
        },
        { status: 401 },
      );

    if (account.status === "suspended" && ["builder", "labourer"].includes(role)) {
      return NextResponse.json(
        { message: "This account has been suspended. Please contact JungleZone support." },
        { status: 403 },
      );
    }

    if (!passwordChecked && (!account.password || account.provider === "google")) {
      return NextResponse.json(
        {
          message:
            "This account uses Google sign-in. Please continue with Google.",
        },
        { status: 401 },
      );
    }

    const ok = passwordChecked || (await bcrypt.compare(password, account.password));

    if (!ok)
      return NextResponse.json(
        { message: "Invalid credentials" },
        { status: 401 },
      );

    account = account.toObject();
    account.role = role;
    delete account.password;

    const token = signToken({ id: account._id, email: account.email, role });

    // Store token in httpOnly cookie (secure way)
    const res = NextResponse.json(
      {
        success: true,
        message: "Login success",
        account,
        pendingApproval:
          (role === "sitter" && account.isApproved === false) ||
          (["builder", "labourer"].includes(role) && account.approvalStatus !== "approved"),
      },
      { status: 200 },
    );

    // Drop any older Google session so it cannot override this login.
    for (const name of ["next-auth.session-token", "__Secure-next-auth.session-token", "authjs.session-token", "__Secure-authjs.session-token"]) {
      if (req.cookies.get(name)) res.cookies.set(name, "", { path: "/", maxAge: 0, secure: name.startsWith("__Secure-") });
    }

    res.cookies.set("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    await recordActivity(req, {
      action: "login",
      userAgent: userAgent || undefined,
      timezone: timezone || undefined,
      user: {
        id: account._id?.toString(),
        email: account.email,
        name: account.fullName || account.name,
        role,
        timezone,
      },
    });

    return res;
  } catch (err) {
    const message = String(err?.message || "Server error");
    const isMongoAuthIssue =
      /not allowed|not authorized|authorization|authentication/i.test(message);
    const isMongoTimeout =
      /timed out|server selection|ECONNREFUSED|ENOTFOUND|topology/i.test(
        message,
      );

    if (isMongoTimeout) {
      return NextResponse.json(
        {
          message:
            "We could not reach the database right now. Please try again in a moment.",
        },
        { status: 503 },
      );
    }

    if (isMongoAuthIssue) {
      return NextResponse.json(
        {
          message:
            "The database user does not have permission to read the account data.",
        },
        { status: 500 },
      );
    }

    return NextResponse.json({ message }, { status: 500 });
  }
}

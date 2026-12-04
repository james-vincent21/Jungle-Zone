import { connectDB } from "@/config/db";
import BabySitterRegistration from "@/models/BabySitterRegistrationSchema";
import { getAuthenticatedUser } from "@/middleware/auth";
import { getFacilityAccessForUser } from "@/app/lib/subscriptionAccess";
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import Parent from "@/models/parentSchema";
import Review from "@/models/reviewSchema";
import { primaryCategory, viewAsCategory } from "@/app/lib/providerServices";

export async function GET(req, context) {
  try {
    const params = await context.params;
    const id = params?.id;

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return new Response(JSON.stringify({ error: "Invalid ID" }), {
        status: 400,
      });
    }

    await connectDB();

    const auth = await getAuthenticatedUser();
    const access = await getFacilityAccessForUser(auth, { allowedRoles: ["parent"] });
    let data = await BabySitterRegistration.findById(id).lean();

    if (!data) {
      return new Response(JSON.stringify({ error: "Not found" }), {
        status: 404,
      });
    }

    // ?category= shows the provider for one of their services (if approved).
    const requestedCategory = new URL(req.url).searchParams.get("category");
    data = viewAsCategory(data, requestedCategory || primaryCategory(data));
    // Never send the private additional-service data or OTP fields.
    delete data.otp;
    delete data.otpExpires;
    delete data.password;

    const isCommercialCleaner = data.serviceCategory === "cleaning";
    if (!isCommercialCleaner && !access.isLoggedIn) {
      return NextResponse.json({ error: "Please log in to view this profile", viewer: access }, { status: 401 });
    }
    if (isCommercialCleaner && !data.isApproved) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    if (isCommercialCleaner) {
      const reviews = await Review.find({ sitter: id, job: { $ne: null } }).select("rating review createdAt").sort({ createdAt: -1 }).lean();
      data.reviews = reviews;
      data.averageRating = reviews.length ? reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length : null;
    }

    const client = isCommercialCleaner && access.role === "parent" && auth?.id
      ? await Parent.findById(auth.id).select("blockedProviders").lean()
      : null;
    const isProviderBlocked = Boolean(client?.blockedProviders?.some((providerId) => String(providerId) === String(id)));
    const canSeeContact = isCommercialCleaner ? access.role === "parent" && !isProviderBlocked : access.hasPaidSubscription;
    if (isCommercialCleaner) {
      const visibleFields = ["_id", "serviceCategory", "offeredServices", "fullName", "companyName", "teamSize", "serviceRadiusMiles", "profilePhoto", "location", "zipCode", "description", "certifications", "yearsOfExperience", "hourlyRate", "comfortableWith", "skills", "availability", "preferences", "verificationDocs", "createdAt", "updatedAt", "lastActivity", "isApproved", "reviews", "averageRating"];
      if (canSeeContact) visibleFields.push("phoneNumber", "email");
      for (const key of Object.keys(data)) if (!visibleFields.includes(key)) delete data[key];
    } else if (!canSeeContact) {
      data.phoneNumber = undefined;
      data.email = undefined;
    }

    return new Response(
      JSON.stringify({
        message: "Success",
        data,
        viewer: {
          ...access,
          canSeeContact,
          isProviderBlocked,
        },
      }),
      { status: 200 },
    );
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
    });
  }
}

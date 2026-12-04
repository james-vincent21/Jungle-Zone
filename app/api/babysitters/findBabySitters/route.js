import { connectDB } from "@/config/db";
import BabySitterRegistration from "@/models/BabySitterRegistrationSchema";
import { getAuthenticatedUser } from "@/middleware/auth";
import { getFacilityAccessForUser } from "@/app/lib/subscriptionAccess";
import Parent from "@/models/parentSchema";
import Review from "@/models/reviewSchema";
import { offersCategoryFilter, viewAsCategory } from "@/app/lib/providerServices";

await connectDB();

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);

    const zipCode = searchParams.get("zipCode");
    const name = searchParams.get("name");
    const minRate = searchParams.get("minRate");
    const maxRate = searchParams.get("maxRate");
    const availabilityDays = searchParams.get("availabilityDays");
    const serviceCategory = searchParams.get("category") || "babysitting";
    const page = Number(searchParams.get("page")) || 1;
    const limit = Number(searchParams.get("limit")) || 9;

    const filter = {};
    if (!["babysitting", "cleaning", "cooking"].includes(serviceCategory)) {
      return new Response(JSON.stringify({ error: "Invalid service category" }), { status: 400 });
    }

    if (serviceCategory !== "cleaning") {
      const auth = await getAuthenticatedUser();
      const access = await getFacilityAccessForUser(auth, { allowedRoles: ["parent"] });
      if (!access.isLoggedIn) {
        return new Response(JSON.stringify({
          error: "Please log in to use this facility",
          reason: access.reason,
        }), { status: 401 });
      }
    } else {
      const auth = await getAuthenticatedUser();
      if (auth?.role === "parent" && auth.id) {
        const client = await Parent.findById(auth.id).select("blockedProviders").lean();
        if (client?.blockedProviders?.length) filter._id = { $nin: client.blockedProviders };
      }
    }

    if (zipCode) {
      const normalizedZipCode = zipCode.replace(/\s+/g, "").trim();

      if (!normalizedZipCode) {
        return new Response(
          JSON.stringify({ error: "Postcode must not be empty" }),
          { status: 400 },
        );
      }

      // Build a case-insensitive regex that ignores spaces in the stored postcode.
      // E.g., searching "E147fu" or "E14 7fu" will match "E14 7fu" or "e14 7fu" in DB.
      const regexStr = normalizedZipCode.split("").map(char => {
        return char.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&') + "\\s*";
      }).join("");

      filter.zipCode = { $regex: new RegExp("^" + regexStr + "$", "i") };
    }

    if (name) {
      filter.fullName = { $regex: name, $options: "i" };
    }

    // Rate applies to the matching service (primary or an added service).
    let rateCond = null;
    if (minRate || maxRate) {
      rateCond = {};
      const min = Number(minRate);
      const max = Number(maxRate);
      if (minRate && !isNaN(min) && min > 0) rateCond.$gte = min;
      if (maxRate && !isNaN(max) && max < 500) rateCond.$lte = max;
      if (!Object.keys(rateCond).length) rateCond = null;
    }
    Object.assign(filter, offersCategoryFilter(serviceCategory, rateCond));

    if (availabilityDays) {
      const days = availabilityDays
        .split(",")
        .map((d) => d.trim())
        .filter(Boolean);
      if (days.length > 0) {
        filter["availability.day"] = { $in: days };
      }
    }

    const skip = (page - 1) * limit;

    const [total, data] = await Promise.all([
      BabySitterRegistration.countDocuments(filter),
      BabySitterRegistration.find(filter)
        .select("fullName companyName profilePhoto zipCode hourlyRate availability location description yearsOfExperience skills comfortableWith verificationDocs serviceCategory isApproved additionalServices")
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 })
        .lean(),
    ]);
    // Show each provider with the details of the service being searched.
    let profileData = data.map((provider) => viewAsCategory(provider, serviceCategory));
    if (serviceCategory === "cleaning" && data.length) {
      const ratings = await Review.aggregate([
        { $match: { sitter: { $in: data.map((provider) => provider._id) }, job: { $ne: null } } },
        { $group: { _id: "$sitter", averageRating: { $avg: "$rating" }, reviewCount: { $sum: 1 } } },
      ]);
      const ratingByProvider = new Map(ratings.map((rating) => [String(rating._id), rating]));
      profileData = profileData.map((provider) => ({
        ...provider,
        ...(ratingByProvider.get(String(provider._id)) || { averageRating: null, reviewCount: 0 }),
      }));
    }

    return new Response(
      JSON.stringify({
        message: "Babysitters fetched",
        total,
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        limit,
        data: profileData,
      }),
      { status: 200 },
    );
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
    });
  }
}

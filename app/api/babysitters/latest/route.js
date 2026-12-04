import { connectDB } from "@/config/db";
import BabySitterRegistration from "@/models/BabySitterRegistrationSchema";
import Parent from "@/models/parentSchema";
import { getAuthenticatedUser } from "@/middleware/auth";
import { offersCategoryFilter, viewAsCategory } from "@/app/lib/providerServices";

export async function GET(req) {
  try {
    await connectDB();

    const { searchParams } = new URL(req.url);
    const rawLimit = Number(searchParams.get("limit")) || 3;
    const limit = Math.min(Math.max(rawLimit, 1), 6);
    const zipCode = searchParams.get("zipCode");
    const serviceCategory = searchParams.get("category") || "babysitting";
    if (!["babysitting", "cleaning", "cooking"].includes(serviceCategory)) {
      return Response.json({ error: "Invalid service category" }, { status: 400 });
    }

    const filter = offersCategoryFilter(serviceCategory);

    if (serviceCategory === "cleaning") {
      const auth = await getAuthenticatedUser();
      if (auth?.role === "parent" && auth.id) {
        const client = await Parent.findById(auth.id).select("blockedProviders").lean();
        if (client?.blockedProviders?.length) filter._id = { $nin: client.blockedProviders };
      }
    }

    if (zipCode) {
      const normalizedZipCode = zipCode.replace(/\s+/g, "").trim();

      if (!normalizedZipCode) {
        return Response.json(
          { error: "Postcode must not be empty" },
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

    const data = await BabySitterRegistration.find(filter)
      .select("fullName companyName profilePhoto zipCode hourlyRate location serviceCategory isApproved additionalServices")
      .limit(limit)
      .sort({ createdAt: -1 })
      .lean()
      .then((rows) => rows.map((row) => viewAsCategory(row, serviceCategory)));

    return Response.json(
      {
        message: "Latest babysitters fetched",
        data,
      },
      { status: 200 },
    );
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}

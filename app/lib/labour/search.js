import mongoose from "mongoose";
import { connectDB } from "@/config/db";
import Labourer from "@/models/labourerSchema";
import { DEFAULT_RADIUS_MILES, findCity, slugify } from "./constants";
import { geocodeUk } from "./geo";
import { toPublicLabourer, toUtcDay } from "./access";

const METERS_PER_MILE = 1609.344;
const PAGE_SIZE = 12;

const num = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

/**
 * Searches public, active, verified labourers.
 * filters: { location (postcode or city), city (slug), radius, skill, minRate, maxRate, date, page }
 */
export async function searchLabourers(filters = {}) {
  await connectDB();

  const page = Math.max(1, Math.floor(num(filters.page) || 1));
  const radius = Math.min(200, Math.max(1, num(filters.radius) || DEFAULT_RADIUS_MILES));
  const and = [{ status: "active" }, { isVerified: true }, { approvalStatus: "approved" }, { profileStatus: { $ne: "deactivated" } }];

  if (filters.trade) and.push({ trade: String(filters.trade) });
  if (filters.skill) and.push({ skills: String(filters.skill) });
  if (filters.hours) and.push({ workingHours: String(filters.hours) });

  const minExp = num(filters.minExp);
  if (minExp != null && minExp > 0) and.push({ experienceYears: { $gte: minExp } });

  // Rate filter applies to the chosen rate type (daily by default).
  const rateField = filters.rateType === "hourly" ? "hourlyRate" : "dayRate";
  const minRate = num(filters.minRate);
  const maxRate = num(filters.maxRate);
  if (minRate != null || maxRate != null) {
    and.push({ [rateField]: { $ne: null, ...(minRate != null && { $gte: minRate }), ...(maxRate != null && { $lte: maxRate }) } });
  }

  if (filters.availableNow === "1" || filters.availableNow === "true") {
    and.push({ availabilityStatus: "available" });
    and.push({ $or: [{ availableFrom: null }, { availableFrom: { $lte: new Date() } }] });
  }

  const date = toUtcDay(filters.date);
  if (date) {
    and.push({ availabilityStatus: "available" });
    and.push({ $or: [{ availableFrom: null }, { availableFrom: { $lte: date } }] });
    and.push({ $or: [{ workDays: { $size: 0 } }, { workDays: date.getUTCDay() }] });
    and.push({ unavailableDates: { $ne: date } });
  }

  const locationText = String(filters.location || "").trim();
  const citySlug = slugify(filters.city || "");
  let geo = null;
  if (locationText) geo = await geocodeUk(locationText);
  else if (citySlug) {
    const city = findCity(citySlug);
    if (city) geo = { lat: city.lat, lng: city.lng, label: city.name };
  }

  let docs = [];
  let total = 0;
  let locationMatched = Boolean(geo);

  if (geo) {
    const pipeline = [
      {
        $geoNear: {
          near: { type: "Point", coordinates: [geo.lng, geo.lat] },
          distanceField: "distanceMeters",
          maxDistance: radius * METERS_PER_MILE,
          spherical: true,
          query: { $and: and },
        },
      },
      { $addFields: { distanceMiles: { $divide: ["$distanceMeters", METERS_PER_MILE] } } },
      // Only labourers willing to travel that far.
      { $match: { $expr: { $lte: ["$distanceMiles", { $ifNull: ["$travelRadiusMiles", 200] }] } } },
      {
        $facet: {
          items: [{ $sort: { distanceMiles: 1 } }, { $skip: (page - 1) * PAGE_SIZE }, { $limit: PAGE_SIZE }],
          count: [{ $count: "n" }],
        },
      },
    ];
    const [result] = await Labourer.aggregate(pipeline);
    docs = result?.items || [];
    total = result?.count?.[0]?.n || 0;
  } else {
    if (citySlug) and.push({ citySlug });
    else if (locationText) {
      locationMatched = false;
      and.push({ $or: [{ citySlug: slugify(locationText) }, { postcode: new RegExp(`^${locationText.replace(/[^A-Za-z0-9 ]/g, "")}`, "i") }] });
    }
    const query = { $and: and };
    [docs, total] = await Promise.all([
      Labourer.find(query).sort({ lastActiveAt: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean(),
      Labourer.countDocuments(query),
    ]);
  }

  return {
    labourers: docs.map((doc) => toPublicLabourer(doc)),
    total,
    page,
    pageSize: PAGE_SIZE,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    location: geo ? { label: geo.label, radius } : null,
    locationMatched,
  };
}

/** City slugs that currently have at least one active labourer (for sitemap). */
export async function activeLabourCities() {
  await connectDB();
  const slugs = await Labourer.distinct("citySlug", { status: "active", isVerified: true, approvalStatus: "approved", profileStatus: { $ne: "deactivated" }, citySlug: { $ne: "" } });
  return slugs.filter(Boolean);
}

export const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(String(id || ""));

import { connectDB } from "@/config/db";
import { getAuthenticatedUser } from "@/middleware/auth";
import Builder from "@/models/builderSchema";
import Labourer from "@/models/labourerSchema";
import parentSchema from "@/models/parentSchema";
import BabySitterRegistration from "@/models/BabySitterRegistrationSchema";
import adminSchema from "@/models/adminSchema";

// Contact details and private fields never leave the server unless allowed.
export const PUBLIC_LABOURER_FIELDS =
  "fullName picture category trade jobTitle bio skills experienceYears dayRate hourlyRate workingHours preferredLocations experience portfolio documents.type documents.status city citySlug travelRadiusMiles availabilityStatus availableFrom workDays unavailableDates cscs createdAt lastActiveAt";

export const PRIVATE_FIELDS = "-password -otp -otpExpires";

/** Builder subscription is off until LABOUR_BUILDER_SUBSCRIPTION_REQUIRED=true. */
export const isBuilderSubscriptionRequired = () =>
  String(process.env.LABOUR_BUILDER_SUBSCRIPTION_REQUIRED || "").toLowerCase() === "true";

export const builderHasActiveSubscription = (builder) => {
  const sub = builder?.subscription;
  if (!sub || sub.status !== "active") return false;
  return !sub.expiresAt || new Date(sub.expiresAt).getTime() > Date.now();
};

export const builderCanContact = (builder) =>
  !isBuilderSubscriptionRequired() || builderHasActiveSubscription(builder);

/** Loads the signed-in builder/labourer document. Returns { user, account } or nulls. */
export async function getLabourSession() {
  const user = await getAuthenticatedUser();
  if (!user?.id || !["builder", "labourer"].includes(user.role)) return { user, account: null };
  await connectDB();
  const Model = user.role === "builder" ? Builder : Labourer;
  const account = await Model.findById(user.id).select(PRIVATE_FIELDS);
  if (!account || account.status === "suspended") return { user, account: null };
  return { user, account };
}

/** True if the email is already used by any account type. */
export async function emailInUse(email) {
  await connectDB();
  const results = await Promise.all([
    parentSchema.exists({ email }),
    BabySitterRegistration.exists({ email }),
    adminSchema.exists({ email }),
    Builder.exists({ email }),
    Labourer.exists({ email }),
  ]);
  return results.some(Boolean);
}

/** "2026-12-10" -> Date at UTC midnight, or null. */
export const toUtcDay = (value) => {
  if (!value) return null;
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return Number.isNaN(date.getTime()) ? null : date;
};

export const toPublicLabourer = (doc, extra = {}) => {
  if (!doc) return null;
  const l = typeof doc.toObject === "function" ? doc.toObject() : doc;
  // Public pages show first name + last initial only (data minimisation).
  const parts = String(l.fullName || "").trim().split(/\s+/);
  const displayName = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0];
  return {
    _id: String(l._id),
    fullName: displayName,
    firstName: parts[0],
    picture: l.picture || "",
    category: l.category || "trades",
    trade: l.trade || "",
    jobTitle: l.jobTitle || "",
    bio: l.bio || "",
    skills: l.skills || [],
    hourlyRate: l.hourlyRate ?? null,
    workingHours: l.workingHours || [],
    preferredLocations: l.preferredLocations || [],
    experience: (l.experience || [])
      .map((e) => ({ _id: String(e._id), company: e.company, jobTitle: e.jobTitle, startDate: e.startDate, endDate: e.endDate, description: e.description }))
      .sort((a, b) => new Date(b.startDate) - new Date(a.startDate)),
    portfolio: (l.portfolio || []).map((p) => ({ _id: String(p._id), url: p.url, caption: p.caption })),
    // Only admin-verified document types are public; files never are.
    verifiedDocuments: Array.from(new Set((l.documents || []).filter((d) => d.status === "verified").map((d) => d.type))),
    experienceYears: l.experienceYears || 0,
    dayRate: l.dayRate,
    city: l.city || "",
    citySlug: l.citySlug || "",
    travelRadiusMiles: l.travelRadiusMiles,
    availabilityStatus: l.availabilityStatus,
    availableFrom: l.availableFrom || null,
    workDays: l.workDays || [],
    unavailableDates: (l.unavailableDates || []).filter((d) => new Date(d).getTime() >= Date.now() - 86400000),
    cscs: {
      hasCard: Boolean(l.cscs?.hasCard),
      cardType: l.cscs?.cardType || "",
      expiryDate: l.cscs?.expiryDate || null,
      verified: false,
    },
    distanceMiles: l.distanceMiles != null ? Math.round(l.distanceMiles * 10) / 10 : undefined,
    createdAt: l.createdAt,
    ...extra,
  };
};

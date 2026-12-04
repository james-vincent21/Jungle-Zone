import { connectDB } from "@/config/db";
import Labourer from "@/models/labourerSchema";
import { SITE_URL } from "@/app/lib/labour/constants";
import { activeLabourCities } from "@/app/lib/labour/search";

export const revalidate = 3600;

const STATIC_PATHS = [
  "/",
  "/babysitters",
  "/cleaning-jobs",
  "/labour",
  "/register",
  "/register-builder",
  "/register-labourer",
  "/pricing",
  "/blogs",
  "/about-us",
  "/contact",
  "/terms-conditions",
  "/privacy-policy",
  "/cookies-policy",
];

export default async function sitemap() {
  const now = new Date();
  const entries = STATIC_PATHS.map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency: path.startsWith("/labour") ? "daily" : "weekly",
    priority: path === "/" ? 1 : path === "/labour" ? 0.9 : 0.6,
  }));

  try {
    // Only cities that actually have labourers (no empty result pages).
    const cities = await activeLabourCities();
    cities.forEach((slug) =>
      entries.push({ url: `${SITE_URL}/labour/${slug}`, lastModified: now, changeFrequency: "daily", priority: 0.8 }),
    );

    await connectDB();
    const labourers = await Labourer.find({ status: "active", isVerified: true, approvalStatus: "approved", profileStatus: { $ne: "deactivated" } }).select("_id updatedAt").limit(45000).lean();
    labourers.forEach((l) =>
      entries.push({ url: `${SITE_URL}/labourers/${l._id}`, lastModified: l.updatedAt || now, changeFrequency: "weekly", priority: 0.6 }),
    );
  } catch (error) {
    console.error("[sitemap] labour entries skipped:", error?.message);
  }

  return entries;
}

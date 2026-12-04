import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import BabySitterRegistration from "@/models/BabySitterRegistrationSchema";
import Builder from "@/models/builderSchema";
import Labourer from "@/models/labourerSchema";
import { getAdminUser } from "../auth";

export const dynamic = "force-dynamic";

// Everything waiting for admin approval, across every service.
const LABOUR_PENDING = { approvalStatus: { $in: ["pending", null] } };
const providerFilter = (category) =>
  category === "babysitting"
    ? { isApproved: false, $or: [{ serviceCategory: "babysitting" }, { serviceCategory: { $exists: false } }, { serviceCategory: null }] }
    : { isApproved: false, serviceCategory: category };

async function counts() {
  const [babysitting, cleaning, cooking, labourer, builder, documents] = await Promise.all([
    BabySitterRegistration.countDocuments(providerFilter("babysitting")),
    BabySitterRegistration.countDocuments(providerFilter("cleaning")),
    BabySitterRegistration.countDocuments(providerFilter("cooking")),
    Labourer.countDocuments(LABOUR_PENDING),
    Builder.countDocuments(LABOUR_PENDING),
    Labourer.aggregate([{ $unwind: "$documents" }, { $match: { "documents.status": "pending" } }, { $count: "n" }]).then((r) => r[0]?.n || 0),
  ]);
  // Services added to existing provider accounts count under their category.
  const added = await BabySitterRegistration.aggregate([
    { $unwind: "$additionalServices" },
    { $match: { "additionalServices.status": "pending" } },
    { $group: { _id: "$additionalServices.category", n: { $sum: 1 } } },
  ]);
  const addedBy = Object.fromEntries(added.map((a) => [a._id, a.n]));
  const byService = {
    babysitting: babysitting + (addedBy.babysitting || 0),
    cleaning: cleaning + (addedBy.cleaning || 0),
    cooking: cooking + (addedBy.cooking || 0),
    labourer,
    builder,
    documents,
  };
  return { byService, total: Object.values(byService).reduce((a, b) => a + b, 0) };
}

// GET /api/admin/pending?countOnly=1  -> { total, byService }
// GET /api/admin/pending?kind=all|babysitting|...  -> { total, byService, items }
export async function GET(req) {
  if (!(await getAdminUser())) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  await connectDB();
  const { searchParams } = new URL(req.url);
  const summary = await counts();
  if (searchParams.get("countOnly")) return NextResponse.json(summary);

  const kind = searchParams.get("kind") || "all";
  const want = (k) => kind === "all" || kind === k;
  const LIMIT = 100;
  const providerFields = "fullName companyName email phoneNumber profilePhoto location zipCode hourlyRate yearsOfExperience serviceCategory skills description isVerified createdAt";
  const labourFields = "fullName companyName email phone picture city postcode trade jobTitle dayRate hourlyRate experienceYears skills bio cscs isVerified createdAt";

  const [providers, labourers, builders, docOwners, addedOwners] = await Promise.all([
    ["babysitting", "cleaning", "cooking"].some(want)
      ? BabySitterRegistration.find(kind === "all" ? { isApproved: false } : providerFilter(kind)).select(providerFields).sort({ createdAt: 1 }).limit(LIMIT).lean()
      : [],
    want("labourer") ? Labourer.find(LABOUR_PENDING).select(labourFields).sort({ createdAt: 1 }).limit(LIMIT).lean() : [],
    want("builder") ? Builder.find(LABOUR_PENDING).select(labourFields).sort({ createdAt: 1 }).limit(LIMIT).lean() : [],
    want("documents")
      ? Labourer.find({ "documents.status": "pending" }).select("fullName email trade documents._id documents.type documents.fileName documents.mimeType documents.status documents.uploadedAt").limit(LIMIT).lean()
      : [],
    ["babysitting", "cleaning", "cooking"].some(want)
      ? BabySitterRegistration.find({
          additionalServices: { $elemMatch: { status: "pending", ...(kind !== "all" && { category: kind }) } },
        }).select("fullName email phoneNumber profilePhoto location zipCode isVerified additionalServices serviceCategory").limit(LIMIT).lean()
      : [],
  ]);

  const items = [
    ...providers.map((p) => ({
      _id: String(p._id),
      kind: p.serviceCategory || "babysitting",
      name: p.fullName,
      company: p.companyName || "",
      email: p.email,
      phone: p.phoneNumber,
      picture: p.profilePhoto,
      location: [p.location, p.zipCode].filter(Boolean).join(" "),
      summary: [p.hourlyRate && `£${p.hourlyRate}/hr`, p.yearsOfExperience && `${p.yearsOfExperience} yrs`, (p.skills || []).slice(0, 4).join(", ")].filter(Boolean).join(" · "),
      about: p.description || "",
      isVerified: p.isVerified,
      createdAt: p.createdAt,
    })),
    ...labourers.map((l) => ({
      _id: String(l._id),
      kind: "labourer",
      name: l.fullName,
      email: l.email,
      phone: l.phone,
      picture: l.picture,
      location: [l.city, l.postcode].filter(Boolean).join(" "),
      summary: [l.trade, l.dayRate != null && `£${l.dayRate}/day`, l.hourlyRate != null && `£${l.hourlyRate}/hr`, `${l.experienceYears || 0} yrs`, (l.skills || []).slice(0, 4).join(", "), l.cscs?.hasCard && `CSCS: ${l.cscs.cardType || "yes"} (self-declared)`].filter(Boolean).join(" · "),
      about: l.bio || "",
      isVerified: l.isVerified,
      createdAt: l.createdAt,
    })),
    ...builders.map((b) => ({
      _id: String(b._id),
      kind: "builder",
      name: b.fullName,
      company: b.companyName || "",
      email: b.email,
      phone: b.phone,
      picture: b.picture,
      location: [b.city, b.postcode].filter(Boolean).join(" "),
      summary: b.trade ? `Trade: ${b.trade}` : "",
      about: "",
      isVerified: b.isVerified,
      createdAt: b.createdAt,
    })),
    ...addedOwners.flatMap((p) =>
      (p.additionalServices || [])
        .filter((s) => s.status === "pending" && (kind === "all" || s.category === kind))
        .map((s) => ({
          _id: `${p._id}-${s._id}`,
          kind: s.category,
          providerId: String(p._id),
          serviceId: String(s._id),
          addedService: true,
          name: p.fullName,
          company: s.companyName || "",
          email: p.email,
          phone: p.phoneNumber,
          picture: p.profilePhoto,
          location: [p.location, p.zipCode].filter(Boolean).join(" "),
          summary: [`Added to existing ${p.serviceCategory || "babysitting"} account`, s.hourlyRate && `£${s.hourlyRate}/hr`, s.yearsOfExperience && `${s.yearsOfExperience} yrs`, (s.skills || []).slice(0, 4).join(", ")].filter(Boolean).join(" · "),
          about: s.description || "",
          isVerified: p.isVerified,
          createdAt: s.appliedAt,
        })),
    ),
    ...docOwners.flatMap((w) =>
      (w.documents || [])
        .filter((d) => d.status === "pending")
        .map((d) => ({
          _id: String(d._id),
          kind: "documents",
          workerId: String(w._id),
          docId: String(d._id),
          name: w.fullName,
          email: w.email,
          summary: `${d.type}${w.trade ? ` · ${w.trade}` : ""}`,
          fileName: d.fileName,
          mimeType: d.mimeType,
          fileUrl: `/api/labour/documents/${w._id}/${d._id}`,
          isVerified: true,
          createdAt: d.uploadedAt,
        })),
    ),
  ].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  return NextResponse.json({ ...summary, items });
}

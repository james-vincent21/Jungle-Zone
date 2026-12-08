import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import CleaningJob from "@/models/cleaningJobSchema";
import Parent from "@/models/parentSchema";
import BabySitterRegistration from "@/models/BabySitterRegistrationSchema";
import { getAuthenticatedUser } from "@/middleware/auth";
import { sendEmail } from "@/app/lib/mailer";
import { CLEANING_SERVICE_TYPES, CLEANING_FREQUENCIES, PROPERTY_TYPES, BEDROOM_OPTIONS, labelFor, values } from "@/app/lib/cleaningOptions";

const serviceTypes = values(CLEANING_SERVICE_TYPES);
const frequencies = values(CLEANING_FREQUENCIES);
const propertyTypes = values(PROPERTY_TYPES);
const bedroomOptions = values(BEDROOM_OPTIONS);
const escapeHtml = (value) => String(value || "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

export async function GET(req) {
  try {
    await connectDB();
    const { searchParams } = new URL(req.url);
    const postcode = searchParams.get("postcode")?.trim();
    const auth = await getAuthenticatedUser();
    const isClient = auth?.role === "parent";
    const filter = isClient
      ? { $or: [{ status: { $in: ["open", "shortlisted"] } }, { status: "closed", client: auth.id }] }
      : { status: { $in: ["open", "shortlisted"] } };
    if (postcode) {
      const normalized = postcode.replace(/\s+/g, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.postcode = { $regex: new RegExp(`^${normalized.split("").join("\\s*")}\\s*$`, "i") };
    }
    const jobs = await CleaningJob.find(filter)
      .populate("responses.provider", "fullName companyName location zipCode hourlyRate profilePhoto")
      .select("client serviceType customServiceType postcode premisesSize propertyType bedrooms frequency startDate budget description status responses createdAt")
      .sort({ createdAt: -1 }).limit(50).lean();
    const data = jobs.map(({ responses = [], client, ...job }) => ({
      ...job,
      responseCount: responses.length,
      responses: isClient && String(client) === String(auth.id) ? responses : undefined,
      isOwner: isClient && String(client) === String(auth.id),
    }));
    return NextResponse.json({ data });
  } catch (error) {
    return NextResponse.json({ error: error.message || "Could not load jobs" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const auth = await getAuthenticatedUser();
    if (!auth?.id) return NextResponse.json({ error: "Log in to post a cleaning job" }, { status: 401 });
    if (auth.role !== "parent") return NextResponse.json({ error: "Only clients can post jobs" }, { status: 403 });

    const body = await req.json();
    const serviceType = String(body.serviceType || "");
    const postcode = String(body.postcode || "").trim();
    const frequency = String(body.frequency || "");
    const description = String(body.description || "").trim();
    const customServiceType = String(body.customServiceType || "").trim();
    if (!serviceTypes.includes(serviceType) || !frequencies.includes(frequency) || !postcode || !description || (serviceType === "other" && !customServiceType)) {
      return NextResponse.json({ error: "Complete the required job details" }, { status: 400 });
    }
    const propertyType = String(body.propertyType || "");
    const bedrooms = String(body.bedrooms || "");
    if (!propertyTypes.includes(propertyType) || !bedroomOptions.includes(bedrooms)) {
      return NextResponse.json({ error: "Choose the property type and number of bedrooms" }, { status: 400 });
    }
    if (!/^[a-zA-Z0-9\s]+$/.test(postcode) || description.length < 20 || description.length > 3000) {
      return NextResponse.json({ error: "Check the postcode and job description (20–3000 characters)" }, { status: 400 });
    }

    const budget = body.budget === "" || body.budget == null ? null : Number(body.budget);
    if (budget !== null && (!Number.isFinite(budget) || budget < 0 || budget > 100000)) {
      return NextResponse.json({ error: "Enter a valid budget" }, { status: 400 });
    }
    const startDate = body.startDate ? new Date(body.startDate) : null;
    if (startDate && Number.isNaN(startDate.getTime())) return NextResponse.json({ error: "Enter a valid start date" }, { status: 400 });

    await connectDB();
    const job = await CleaningJob.create({
      client: auth.id,
      serviceType,
      customServiceType,
      postcode,
      propertyType,
      bedrooms,
      frequency,
      startDate,
      budget,
      description,
    });

    const normalizedPostcode = postcode.replace(/\s+/g, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`^${normalizedPostcode.split("").join("\\s*")}\\s*$`, "i");
    // Match cleaners listing this skill (older profiles used "Regular office cleaning").
    const skillForService = {
      "regular-home": "regular (home|office) cleaning",
      "deep-cleaning": "deep cleaning",
      "end-of-tenancy": "end of tenancy",
      "after-builders": "after-builders cleaning",
      "oven-cleaning": "oven cleaning",
      "carpet-upholstery": "carpet",
      "window-cleaning": "window cleaning",
    }[serviceType];
    // Cleaning as the main service, or as an approved added service.
    const skillCond = skillForService ? { skills: { $regex: new RegExp(skillForService, "i") } } : {};
    const providers = await BabySitterRegistration.find({
      isApproved: true,
      zipCode: { $regex: regex },
      $or: [
        { serviceCategory: "cleaning", ...skillCond },
        { additionalServices: { $elemMatch: { category: "cleaning", status: "approved", ...skillCond } } },
      ],
    }).select("email fullName").lean();
    const serviceLabel = serviceType === "other" ? customServiceType : labelFor(CLEANING_SERVICE_TYPES, serviceType).toLowerCase();
    const propertyLabel = `${labelFor(BEDROOM_OPTIONS, bedrooms)} ${labelFor(PROPERTY_TYPES, propertyType).toLowerCase()}`;
    const safeDescription = escapeHtml(description);
    const notifications = await Promise.allSettled(providers.map((provider) => sendEmail({
      to: provider.email,
      subject: "A home cleaning job near you on JungleZone",
      text: `A ${serviceLabel} job (${propertyLabel}) has been posted near ${postcode}. Sign in to JungleZone to review it and reply.`,
      html: `<p>Hello ${escapeHtml(provider.fullName)},</p><p>A home cleaning job for <strong>${escapeHtml(serviceLabel)}</strong> (${escapeHtml(propertyLabel)}) has been posted near ${escapeHtml(postcode)}.</p><p>${safeDescription}</p><p>Sign in to JungleZone to review and respond. The client and provider will arrange service details and payment directly.</p>`,
    })));
    const notificationsSent = notifications.filter((result) => result.status === "fulfilled").length;
    return NextResponse.json({ message: "Job posted", job: { id: job.id, notificationsSent } }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message || "Could not post job" }, { status: 500 });
  }
}

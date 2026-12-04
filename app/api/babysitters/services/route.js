import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/config/db";
import { getAuthenticatedUser } from "@/middleware/auth";
import BabySitterRegistration from "@/models/BabySitterRegistrationSchema";
import { CATEGORY_LABEL, PROVIDER_CATEGORIES, primaryCategory } from "@/app/lib/providerServices";
import { parseServiceInput } from "@/app/lib/providerServiceInput";
import { notifyAdminsPending } from "@/app/lib/realtime";

export const dynamic = "force-dynamic";

const loadProvider = async () => {
  const user = await getAuthenticatedUser();
  if (!user?.id || user.role !== "babysitter") return null;
  await connectDB();
  return BabySitterRegistration.findById(user.id);
};

const summary = (p) => {
  const primary = primaryCategory(p);
  const extra = (p.additionalServices || []).filter((s) => s.status !== "removed");
  const taken = new Set([primary, ...extra.filter((s) => ["pending", "approved"].includes(s.status)).map((s) => s.category)]);
  return {
    primary: { category: primary, status: p.isApproved ? "approved" : "pending", hourlyRate: p.hourlyRate },
    additional: extra.map((s) => ({ ...s.toObject(), _id: String(s._id) })),
    canAddCategories: p.isApproved ? PROVIDER_CATEGORIES.filter((c) => !taken.has(c)) : [],
    primaryApproved: Boolean(p.isApproved),
  };
};

export async function GET() {
  const provider = await loadProvider();
  if (!provider) return NextResponse.json({ message: "Providers only" }, { status: 401 });
  return NextResponse.json(summary(provider));
}

// Add another service to the same account. It waits for admin approval.
export async function POST(req) {
  const provider = await loadProvider();
  if (!provider) return NextResponse.json({ message: "Log in as a provider to add a service" }, { status: 401 });
  if (!provider.isApproved) {
    return NextResponse.json({ message: "Your main profile must be approved before you add another service" }, { status: 403 });
  }
  const { values, errors } = parseServiceInput(await req.json());
  if (errors.length) return NextResponse.json({ message: errors.join(". ") }, { status: 400 });

  if (values.category === primaryCategory(provider)) return NextResponse.json({ message: "You already offer this service" }, { status: 409 });
  const existing = provider.additionalServices.find((s) => s.category === values.category);
  if (existing && ["pending", "approved"].includes(existing.status)) {
    return NextResponse.json({ message: existing.status === "pending" ? "This service is already waiting for approval" : "You already offer this service" }, { status: 409 });
  }
  // A rejected/removed service can be applied for again.
  if (existing) provider.additionalServices.pull(existing._id);
  provider.additionalServices.push({ ...values, status: "pending", appliedAt: new Date() });
  await provider.save();

  notifyAdminsPending({
    title: `${provider.fullName} added ${CATEGORY_LABEL[values.category]}`,
    message: "New service waiting for approval",
    link: "/dashboard/admin?tab=pending",
  });
  return NextResponse.json({ message: `${CATEGORY_LABEL[values.category]} added. It will appear in search once an admin approves it.`, ...summary(provider) }, { status: 201 });
}

// Edit an added service's details (status is kept).
export async function PATCH(req) {
  const provider = await loadProvider();
  if (!provider) return NextResponse.json({ message: "Providers only" }, { status: 401 });
  const body = await req.json();
  if (!mongoose.Types.ObjectId.isValid(body.serviceId || "")) return NextResponse.json({ message: "Invalid service" }, { status: 400 });
  const service = provider.additionalServices.id(body.serviceId);
  if (!service || service.status === "removed") return NextResponse.json({ message: "Service not found" }, { status: 404 });

  const { values, errors } = parseServiceInput({ ...body, category: service.category }, { requireDeclarations: false });
  if (errors.length) return NextResponse.json({ message: errors.join(". ") }, { status: 400 });
  delete values.category;
  Object.assign(service, values);
  if (service.status === "rejected") {
    service.status = "pending"; // editing a rejected service re-submits it
    service.appliedAt = new Date();
    notifyAdminsPending({ title: `${provider.fullName} resubmitted ${CATEGORY_LABEL[service.category]}`, link: "/dashboard/admin?tab=pending" });
  }
  await provider.save();
  return NextResponse.json({ message: "Service updated", ...summary(provider) });
}

// Stop offering an added service.
export async function DELETE(req) {
  const provider = await loadProvider();
  if (!provider) return NextResponse.json({ message: "Providers only" }, { status: 401 });
  const { serviceId } = await req.json();
  if (!mongoose.Types.ObjectId.isValid(serviceId || "")) return NextResponse.json({ message: "Invalid service" }, { status: 400 });
  const service = provider.additionalServices.id(serviceId);
  if (!service) return NextResponse.json({ message: "Service not found" }, { status: 404 });
  const wasPending = service.status === "pending";
  provider.additionalServices.pull(serviceId);
  await provider.save();
  if (wasPending) notifyAdminsPending();
  return NextResponse.json({ message: "Service removed", ...summary(provider) });
}

import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import CleaningJob from "@/models/cleaningJobSchema";
import { offersCategoryFilter } from "@/app/lib/providerServices";
import Parent from "@/models/parentSchema";
import BabySitterRegistration from "@/models/BabySitterRegistrationSchema";
import { getAuthenticatedUser } from "@/middleware/auth";
import { sendEmail } from "@/app/lib/mailer";

const escapeHtml = (value) => String(value || "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

export async function POST(req, context) {
  try {
    const auth = await getAuthenticatedUser();
    if (!auth?.id) return NextResponse.json({ error: "Log in as a cleaning provider to reply" }, { status: 401 });
    if (auth.role !== "babysitter") return NextResponse.json({ error: "Only providers can reply to jobs" }, { status: 403 });
    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid job" }, { status: 400 });

    const body = await req.json();
    const message = String(body.message || "").trim();
    const quote = body.quote === "" || body.quote == null ? null : Number(body.quote);
    if (message.length < 10 || message.length > 1500 || (quote !== null && (!Number.isFinite(quote) || quote < 0 || quote > 100000))) {
      return NextResponse.json({ error: "Add a message (10–1500 characters) and a valid optional quote" }, { status: 400 });
    }

    await connectDB();
    const [provider, job] = await Promise.all([
      BabySitterRegistration.findOne({ _id: auth.id, ...offersCategoryFilter("cleaning") }).select("fullName location zipCode hourlyRate profilePhoto email"),
      CleaningJob.findOne({ _id: id, status: { $in: ["open", "shortlisted"] } }),
    ]);
    if (!provider) return NextResponse.json({ error: "An approved cleaning provider account is required" }, { status: 403 });
    if (!job) return NextResponse.json({ error: "This job is no longer open" }, { status: 404 });

    const existing = job.responses.find((response) => String(response.provider) === String(provider._id));
    if (existing) {
      existing.message = message;
      existing.quote = quote;
      existing.createdAt = new Date();
    } else {
      job.responses.push({ provider: provider._id, message, quote });
    }
    await job.save();

    const client = await Parent.findById(job.client).select("email fullName").lean();
    let clientNotified = false;
    if (client?.email) {
      try {
        await sendEmail({
          to: client.email,
          subject: "A cleaning provider replied to your JungleZone job",
          text: `${provider.fullName} is interested in your cleaning job near ${job.postcode}.${quote === null ? "" : ` Their quote is £${quote}.`} Log in to your JungleZone account to review their reply and profile.`,
          html: `<p>Hello ${escapeHtml(client.fullName)},</p><p><strong>${escapeHtml(provider.fullName)}</strong> is interested in your cleaning job near ${escapeHtml(job.postcode)}.</p><p>${escapeHtml(message)}</p>${quote === null ? "" : `<p>Indicative quote: £${quote}</p>`}<p>Log in to JungleZone to review the provider profile. You and the provider arrange service details and payment directly.</p>`,
        });
        clientNotified = true;
      } catch {
        clientNotified = false;
      }
    }
    return NextResponse.json({ message: clientNotified ? "Your reply was sent and the client was notified" : "Your reply was saved; we could not email the client", clientNotified }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message || "Could not send reply" }, { status: 500 });
  }
}

export async function PATCH(req, context) {
  try {
    const auth = await getAuthenticatedUser();
    if (!auth?.id || auth.role !== "parent") return NextResponse.json({ error: "Log in as the client who posted this job" }, { status: 401 });
    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid job" }, { status: 400 });
    const body = await req.json();
    if (body.status === "closed") {
      await connectDB();
      const ownedJob = await CleaningJob.findOne({ _id: id, client: auth.id });
      if (!ownedJob) return NextResponse.json({ error: "Job not found" }, { status: 404 });
      if (!ownedJob.responses.some((response) => response.shortlisted)) return NextResponse.json({ error: "Shortlist a provider before marking the job complete" }, { status: 400 });
      ownedJob.status = "closed";
      await ownedJob.save();
      return NextResponse.json({ message: "Job marked as complete and closed" });
    }
    if (!mongoose.Types.ObjectId.isValid(body.responseId || "")) return NextResponse.json({ error: "Invalid provider response" }, { status: 400 });
    await connectDB();
    const job = await CleaningJob.findOne({ _id: id, client: auth.id });
    if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });
    if (job.status === "closed") return NextResponse.json({ error: "This job is already closed" }, { status: 400 });
    const response = job.responses.id(body.responseId);
    if (!response) return NextResponse.json({ error: "Response not found" }, { status: 404 });
    response.shortlisted = Boolean(body.shortlisted);
    if (response.shortlisted) job.status = "shortlisted";
    else if (!job.responses.some((item) => item.shortlisted)) job.status = "open";
    await job.save();
    return NextResponse.json({ message: response.shortlisted ? "Provider shortlisted" : "Provider removed from shortlist" });
  } catch (error) {
    return NextResponse.json({ error: error.message || "Could not update shortlist" }, { status: 500 });
  }
}

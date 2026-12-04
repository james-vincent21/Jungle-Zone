import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import CleaningJob from "@/models/cleaningJobSchema";
import Review from "@/models/reviewSchema";
import { getAuthenticatedUser } from "@/middleware/auth";

export async function POST(req, context) {
  try {
    const auth = await getAuthenticatedUser();
    if (!auth?.id || auth.role !== "parent") return NextResponse.json({ error: "Log in as the client who posted this job" }, { status: 401 });
    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid job" }, { status: 400 });
    const body = await req.json();
    const rating = Number(body.rating);
    const review = String(body.review || "").trim();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5 || review.length < 10 || review.length > 1000 || !mongoose.Types.ObjectId.isValid(body.providerId || "")) {
      return NextResponse.json({ error: "Choose a 1–5 rating and write a review of 10–1000 characters" }, { status: 400 });
    }
    await connectDB();
    const job = await CleaningJob.findOne({ _id: id, client: auth.id, status: "closed" });
    if (!job || !job.responses.some((response) => String(response.provider) === String(body.providerId) && response.shortlisted)) {
      return NextResponse.json({ error: "Only a shortlisted provider on a completed job can be reviewed" }, { status: 403 });
    }
    await Review.findOneAndUpdate(
      { sitter: body.providerId, parent: auth.id, job: job._id },
      { $set: { rating, review } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    );
    return NextResponse.json({ message: "Review saved" }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message || "Could not save review" }, { status: 500 });
  }
}

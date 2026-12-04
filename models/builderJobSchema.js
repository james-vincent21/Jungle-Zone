import mongoose from "mongoose";

// ---------------------------------------------------------------------------
// PHASE 2 — "Hire a Builder". Schemas only; no routes or UI use them yet.
// Customer = existing Parent account. Builder = same Builder login used for
// labour search, so one account handles both job responses and hiring labour.
// ---------------------------------------------------------------------------

const builderJobSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "Parent", required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", maxlength: 5000 },
    category: { type: String, default: "" }, // e.g. extension, loft conversion, repair
    postcode: { type: String, default: "" },
    citySlug: { type: String, default: "", index: true },
    budgetMin: { type: Number, default: null },
    budgetMax: { type: Number, default: null },
    startBy: { type: Date, default: null },
    photos: [{ type: String }],
    status: { type: String, enum: ["open", "builder_chosen", "closed", "removed"], default: "open", index: true },
    chosenBuilder: { type: mongoose.Schema.Types.ObjectId, ref: "Builder", default: null },
    chosenResponse: { type: mongoose.Schema.Types.ObjectId, ref: "BuilderJobResponse", default: null },
  },
  { timestamps: true },
);

const builderJobResponseSchema = new mongoose.Schema(
  {
    job: { type: mongoose.Schema.Types.ObjectId, ref: "BuilderJob", required: true, index: true },
    builder: { type: mongoose.Schema.Types.ObjectId, ref: "Builder", required: true, index: true },
    message: { type: String, default: "", maxlength: 3000 },
    quoteAmount: { type: Number, default: null },
    status: { type: String, enum: ["sent", "shortlisted", "chosen", "declined", "withdrawn"], default: "sent" },
  },
  { timestamps: true },
);
builderJobResponseSchema.index({ job: 1, builder: 1 }, { unique: true });

const builderReviewSchema = new mongoose.Schema(
  {
    builder: { type: mongoose.Schema.Types.ObjectId, ref: "Builder", required: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "Parent", required: true },
    job: { type: mongoose.Schema.Types.ObjectId, ref: "BuilderJob", default: null },
    rating: { type: Number, min: 1, max: 5, required: true },
    comment: { type: String, default: "", maxlength: 2000 },
    builderReply: { type: String, default: "" },
    status: { type: String, enum: ["published", "hidden"], default: "published" },
  },
  { timestamps: true },
);
builderReviewSchema.index({ builder: 1, customer: 1, job: 1 }, { unique: true });

export const BuilderJob = mongoose.models.BuilderJob || mongoose.model("BuilderJob", builderJobSchema);
export const BuilderJobResponse =
  mongoose.models.BuilderJobResponse || mongoose.model("BuilderJobResponse", builderJobResponseSchema);
export const BuilderReview = mongoose.models.BuilderReview || mongoose.model("BuilderReview", builderReviewSchema);

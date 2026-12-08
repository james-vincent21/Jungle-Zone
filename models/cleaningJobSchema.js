import mongoose from "mongoose";

const cleaningJobSchema = new mongoose.Schema(
  {
    client: { type: mongoose.Schema.Types.ObjectId, ref: "Parent", required: true, index: true },
    serviceType: {
      type: String,
      enum: ["regular-home", "deep-cleaning", "end-of-tenancy", "after-builders", "oven-cleaning", "carpet-upholstery", "window-cleaning", "other", "regular-office", "kitchen-restaurant"],
      required: true,
    },
    customServiceType: { type: String, default: "" },
    postcode: { type: String, required: true, trim: true, index: true },
    premisesSize: { type: String, default: "" }, // legacy free-text size
    propertyType: { type: String, enum: ["house", "flat", "bungalow", "maisonette", "studio", "shared-house", null], default: null },
    bedrooms: { type: String, enum: ["studio", "1", "2", "3", "4", "5+", null], default: null },
    frequency: { type: String, enum: ["one-off", "daily", "weekly", "fortnightly", "monthly"], required: true },
    startDate: { type: Date, default: null },
    budget: { type: Number, default: null },
    description: { type: String, required: true, maxlength: 3000 },
    status: { type: String, enum: ["open", "shortlisted", "closed"], default: "open", index: true },
    responses: [{
      provider: { type: mongoose.Schema.Types.ObjectId, ref: "baby-sitter-auth", required: true },
      message: { type: String, default: "", maxlength: 1500 },
      quote: { type: Number, default: null },
      createdAt: { type: Date, default: Date.now },
      shortlisted: { type: Boolean, default: false },
    }],
  },
  { timestamps: true },
);

cleaningJobSchema.index({ status: 1, createdAt: -1 });

export default mongoose.models.CleaningJob || mongoose.model("CleaningJob", cleaningJobSchema);

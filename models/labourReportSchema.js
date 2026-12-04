import mongoose from "mongoose";

// "Report profile" for the labour section. Reporter can be a builder,
// labourer, parent or anonymous (null) — the target can be either side.
const labourReportSchema = new mongoose.Schema(
  {
    targetType: { type: String, enum: ["labourer", "builder"], required: true },
    target: { type: mongoose.Schema.Types.ObjectId, required: true, refPath: "targetModel" },
    targetModel: { type: String, enum: ["Labourer", "Builder"], required: true },
    reporterId: { type: mongoose.Schema.Types.ObjectId, default: null },
    reporterRole: { type: String, default: "" },
    reporterEmail: { type: String, default: "" },
    reason: { type: String, required: true },
    details: { type: String, default: "", maxlength: 2000 },
    status: { type: String, enum: ["open", "reviewed", "actioned"], default: "open", index: true },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export default mongoose.models.LabourReport || mongoose.model("LabourReport", labourReportSchema);

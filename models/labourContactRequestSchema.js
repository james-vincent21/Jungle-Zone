import mongoose from "mongoose";

// A builder asks a labourer to share contact details. Contact details are
// only revealed to the builder once the labourer accepts.
const labourContactRequestSchema = new mongoose.Schema(
  {
    builder: { type: mongoose.Schema.Types.ObjectId, ref: "Builder", required: true, index: true },
    labourer: { type: mongoose.Schema.Types.ObjectId, ref: "Labourer", required: true, index: true },
    message: { type: String, default: "", maxlength: 1000 },
    workDate: { type: Date, default: null },
    sitePostcode: { type: String, default: "" },
    status: {
      type: String,
      enum: ["pending", "accepted", "declined", "cancelled"],
      default: "pending",
      index: true,
    },
    respondedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

labourContactRequestSchema.index({ builder: 1, labourer: 1, status: 1 });

export default mongoose.models.LabourContactRequest ||
  mongoose.model("LabourContactRequest", labourContactRequestSchema);

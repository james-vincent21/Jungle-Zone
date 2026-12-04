import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: "Conversation", required: true, index: true },
    senderKey: { type: String, required: true }, // "role:id"
    kind: { type: String, enum: ["text", "availability", "job_offer"], default: "text" },
    text: { type: String, default: "", maxlength: 2000 },
    // Structured data for "job_offer" / "availability" messages.
    meta: {
      title: { type: String, default: "" },
      date: { type: Date, default: null },
      endDate: { type: Date, default: null },
      rate: { type: Number, default: null },
      rateType: { type: String, default: "" }, // "daily" | "hourly" | "fixed"
      location: { type: String, default: "" },
      offerStatus: { type: String, enum: ["", "open", "accepted", "declined"], default: "" },
    },
  },
  { timestamps: true },
);

messageSchema.index({ conversation: 1, createdAt: -1 });

export default mongoose.models.Message || mongoose.model("Message", messageSchema);

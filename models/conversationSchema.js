import mongoose from "mongoose";

// One shared messaging system for all of JungleZone. Participants are
// identified by role + id, so any account type (parent, babysitter/provider,
// builder, labourer/worker, admin) can take part.
const participantSchema = new mongoose.Schema(
  {
    id: { type: mongoose.Schema.Types.ObjectId, required: true },
    role: { type: String, required: true },
  },
  { _id: false },
);

const conversationSchema = new mongoose.Schema(
  {
    participants: { type: [participantSchema], validate: (v) => v.length === 2 },
    // "role:id" strings, sorted — used for lookups and uniqueness.
    keys: { type: [String], index: true },
    pairKey: { type: String, required: true, unique: true },
    // What the conversation is about (e.g. a worker profile). Extensible.
    context: {
      type: { type: String, default: "" }, // "labourer", "babysitter", "cleaning", …
      id: { type: mongoose.Schema.Types.ObjectId, default: null },
    },
    startedBy: { type: String, default: "" },
    lastMessage: {
      text: { type: String, default: "" },
      senderKey: { type: String, default: "" },
      at: { type: Date, default: null },
    },
    // Unread count per participant key.
    unread: { type: Map, of: Number, default: {} },
    // Participant keys that blocked this conversation.
    blockedBy: [{ type: String }],
  },
  { timestamps: true },
);

conversationSchema.index({ keys: 1, "lastMessage.at": -1 });

export default mongoose.models.Conversation || mongoose.model("Conversation", conversationSchema);

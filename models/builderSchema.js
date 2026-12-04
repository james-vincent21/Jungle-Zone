import mongoose from "mongoose";

// Builder account. Phase 1: searches labourers and sends contact requests.
// Phase 2 (Hire a Builder): the same login gets a public profile, reviews and
// can respond to customer jobs — those fields are planned here already.
const builderSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    companyName: { type: String, default: "", trim: true },
    trade: { type: String, default: "", trim: true },
    city: { type: String, default: "", trim: true },
    citySlug: { type: String, default: "", index: true },
    postcode: { type: String, default: "", trim: true },
    phone: { type: String, default: "", trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, default: "" },
    provider: { type: String, default: "credentials" },
    role: { type: String, default: "builder" },
    picture: { type: String, default: "" },

    // Email verification
    otp: { type: String, default: "" },
    otpExpires: { type: Date, default: null },
    isVerified: { type: Boolean, default: false },

    // Admin approval — new accounts wait as "pending" until an admin approves.
    approvalStatus: { type: String, enum: ["pending", "approved", "rejected"], default: "pending", index: true },
    approvedAt: { type: Date, default: null },
    rejectionReason: { type: String, default: "" },

    // Admin moderation
    status: { type: String, enum: ["active", "suspended"], default: "active", index: true },
    suspendedReason: { type: String, default: "" },

    // Legal
    acceptedDisclaimerAt: { type: Date, default: null },

    // Labour search
    shortlist: [{ type: mongoose.Schema.Types.ObjectId, ref: "Labourer" }],

    // Builder subscription — switched on later via LABOUR_BUILDER_SUBSCRIPTION_REQUIRED.
    subscription: {
      status: { type: String, enum: ["none", "active", "cancelled", "past_due"], default: "none" },
      planId: { type: mongoose.Schema.Types.ObjectId, ref: "SubscriptionPlans", default: null },
      stripeCustomerId: { type: String, default: "" },
      stripeSubscriptionId: { type: String, default: "" },
      startedAt: { type: Date, default: null },
      expiresAt: { type: Date, default: null },
    },

    // ---- Phase 2: public builder profile (not used yet) ----
    slug: { type: String, default: undefined, unique: true, sparse: true },
    publicProfile: {
      enabled: { type: Boolean, default: false },
      bio: { type: String, default: "" },
      services: [{ type: String }],
      serviceAreas: [{ type: String }],
      yearsTrading: { type: Number, default: null },
      website: { type: String, default: "" },
      photos: [{ type: String }],
    },
    ratingAverage: { type: Number, default: 0 },
    reviewCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export default mongoose.models.Builder || mongoose.model("Builder", builderSchema);

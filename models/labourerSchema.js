import mongoose from "mongoose";

const pointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["Point"], required: true },
    coordinates: { type: [Number], required: true }, // [lng, lat]
  },
  { _id: false },
);

const experienceSchema = new mongoose.Schema({
  company: { type: String, required: true, trim: true, maxlength: 120 },
  jobTitle: { type: String, required: true, trim: true, maxlength: 120 },
  startDate: { type: Date, required: true },
  endDate: { type: Date, default: null }, // null = current job
  description: { type: String, default: "", maxlength: 1500 },
});

const portfolioSchema = new mongoose.Schema({
  url: { type: String, required: true },
  caption: { type: String, default: "", maxlength: 200 },
  uploadedAt: { type: Date, default: Date.now },
});

// Uploaded documents are private. They are only shown as "verified" after an
// admin checks them — never automatically.
const documentSchema = new mongoose.Schema({
  type: { type: String, required: true },
  fileName: { type: String, default: "" },
  storage: { type: String, enum: ["cloudinary", "local"], required: true },
  location: { type: String, required: true }, // cloudinary URL or local path — never sent to the public
  mimeType: { type: String, default: "" },
  status: { type: String, enum: ["pending", "verified", "rejected"], default: "pending" },
  adminNote: { type: String, default: "" },
  uploadedAt: { type: Date, default: Date.now },
  reviewedAt: { type: Date, default: null },
});

// Worker profile. "category" makes the model reusable for future categories
// (cleaning, cooking, babysitting…) without a new collection.
const labourerSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, default: "", trim: true },
    password: { type: String, default: "" },
    provider: { type: String, default: "credentials" },
    role: { type: String, default: "labourer" },
    picture: { type: String, default: "" },

    category: { type: String, default: "trades", index: true },
    trade: { type: String, default: "", index: true },
    jobTitle: { type: String, default: "", maxlength: 120 },
    bio: { type: String, default: "", maxlength: 1500 },
    skills: [{ type: String, index: true }],
    hourlyRate: { type: Number, default: null, min: 0 },
    workingHours: [{ type: String, enum: ["full-time", "part-time", "weekends"] }],
    preferredLocations: [{ type: String, trim: true }],
    experience: [experienceSchema],
    portfolio: [portfolioSchema],
    documents: [documentSchema],
    // Worker-controlled: "deactivated" hides the profile without deleting it.
    profileStatus: { type: String, enum: ["active", "deactivated"], default: "active", index: true },
    experienceYears: { type: Number, default: 0, min: 0, max: 60 },
    dayRate: { type: Number, default: null, min: 0, index: true }, // GBP per day (hourly or daily, at least one)

    // Location
    city: { type: String, default: "", trim: true },
    citySlug: { type: String, default: "", index: true },
    postcode: { type: String, default: "", trim: true },
    location: { type: pointSchema, default: undefined },
    travelRadiusMiles: { type: Number, default: 10, min: 1, max: 200 },

    // Availability
    availabilityStatus: { type: String, enum: ["available", "unavailable"], default: "available", index: true },
    availableFrom: { type: Date, default: null },
    workDays: [{ type: Number, min: 0, max: 6 }], // 0 = Sunday; empty = any day
    unavailableDates: [{ type: Date }], // stored as UTC midnight

    // CSCS card — self-declared, never verified by JungleZone
    cscs: {
      hasCard: { type: Boolean, default: false },
      cardType: { type: String, default: "" },
      expiryDate: { type: Date, default: null },
    },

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

    acceptedDisclaimerAt: { type: Date, default: null },
    lastActiveAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

labourerSchema.index({ location: "2dsphere" });

export default mongoose.models.Labourer || mongoose.model("Labourer", labourerSchema);

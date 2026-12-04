import mongoose from "mongoose";
import parentSchema from "@/models/parentSchema";
import BabySitterRegistration from "@/models/BabySitterRegistrationSchema";
import adminSchema from "@/models/adminSchema";
import Builder from "@/models/builderSchema";
import Labourer from "@/models/labourerSchema";

// Role -> how to load a participant's public name/picture. Add a line here to
// bring another account type into messaging.
const DIRECTORY = {
  parent: { model: parentSchema, fields: "fullName picture", label: "Customer" },
  babysitter: { model: BabySitterRegistration, fields: "fullName companyName profilePhoto serviceCategory isApproved", label: "Provider" },
  builder: { model: Builder, fields: "fullName companyName trade picture status approvalStatus", label: "Employer" },
  labourer: { model: Labourer, fields: "fullName trade picture status approvalStatus profileStatus isVerified", label: "Worker" },
  admin: { model: adminSchema, fields: "fullName", label: "JungleZone" },
};

export const MESSAGING_ROLES = Object.keys(DIRECTORY);
export const keyOf = (role, id) => `${role}:${String(id)}`;
export const parseKey = (key = "") => {
  const [role, id] = String(key).split(":");
  return { role, id };
};
export const pairKeyOf = (a, b) => [a, b].sort().join("|");

/**
 * Who may START a conversation with whom. Replies inside an existing
 * conversation are always allowed (unless blocked). Extend per category here.
 */
export function canStartConversation(sender, recipient) {
  if (!sender || !recipient) return false;
  if (keyOf(sender.role, sender.id) === keyOf(recipient.role, recipient.doc?._id)) return false;
  if (sender.role === "admin") return true;
  // Workers can be contacted by employers, contractors and customers.
  if (recipient.role === "labourer") return ["builder", "parent"].includes(sender.role);
  return false;
}

/** True if the recipient account can currently receive new conversations. */
export function isReachable(role, doc) {
  if (!doc) return false;
  if (role === "labourer") return doc.status === "active" && doc.approvalStatus === "approved" && doc.profileStatus !== "deactivated" && doc.isVerified;
  if (role === "builder") return doc.status === "active";
  if (role === "babysitter") return doc.isApproved !== false;
  return true;
}

export async function loadParticipant(role, id) {
  const entry = DIRECTORY[role];
  if (!entry || !mongoose.Types.ObjectId.isValid(String(id))) return null;
  return entry.model.findById(id).select(entry.fields).lean();
}

export function describeParticipant(role, doc) {
  const entry = DIRECTORY[role];
  if (!doc) return { name: "Deleted account", picture: "", subtitle: entry?.label || "" };
  const subtitle =
    role === "labourer" ? doc.trade || "Worker"
      : role === "builder" ? [doc.trade, doc.companyName].filter(Boolean).join(" · ") || "Employer"
        : role === "babysitter" ? ({ cleaning: "Cleaner", cooking: "Cook" })[doc.serviceCategory] || "Babysitter"
          : entry?.label || "";
  return {
    name: role === "builder" && doc.companyName ? `${doc.fullName} (${doc.companyName})` : doc.fullName || "User",
    picture: doc.picture || doc.profilePhoto || "",
    subtitle,
    profileUrl: role === "labourer" ? `/labourers/${doc._id}` : role === "babysitter" ? `/babysitters/${doc._id}` : "",
  };
}

/** Name + email for notification emails. */
export async function loadContact(role, id) {
  const entry = DIRECTORY[role];
  if (!entry) return null;
  return entry.model.findById(id).select("fullName email").lean();
}

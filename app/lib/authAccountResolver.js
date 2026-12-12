import { normalizeRole } from "./roleUtils.js";
import { SUPER_ADMIN_EMAIL } from "./superAdmin.js";

const getConfiguredAdminEmails = () => {
  // Other admins come from the admins collection, so they can be removed.
  const fromEnv = String(process.env.ADMIN_EMAILS || "")
    .split(/[\s,]+/)
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);

  return Array.from(new Set([SUPER_ADMIN_EMAIL, ...fromEnv]));
};

export const isConfiguredAdminEmail = (email) => {
  const normalizedEmail = String(email || "")
    .trim()
    .toLowerCase();
  if (!normalizedEmail) return false;
  return getConfiguredAdminEmails().includes(normalizedEmail);
};

export const resolveAuthAccount = ({ parent, sitter, admin, builder, labourer, email }) => {
  const configuredAdmin = isConfiguredAdminEmail(email);

  if (configuredAdmin) {
    return {
      account: admin || parent || sitter || builder || labourer || null,
      role: "admin",
      source: "configured-admin",
    };
  }

  const candidates = [
    { account: admin, role: "admin" },
    { account: sitter, role: "babysitter" },
    { account: builder, role: "builder" },
    { account: labourer, role: "labourer" },
    { account: parent, role: "parent" },
  ];

  for (const candidate of candidates) {
    if (candidate.account) {
      return {
        account: candidate.account,
        role: normalizeRole(candidate.account?.role || candidate.role),
        source: candidate.role,
      };
    }
  }

  const fallbackAccount = parent || sitter || admin || builder || labourer || null;
  return {
    account: fallbackAccount,
    role: normalizeRole(
      fallbackAccount?.role || (admin ? "admin" : sitter ? "sitter" : "parent"),
    ),
    source: null,
  };
};

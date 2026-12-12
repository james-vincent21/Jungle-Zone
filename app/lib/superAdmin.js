// The one super admin: always an admin, cannot be removed, and the only
// account allowed to add or remove other admins.
export const SUPER_ADMIN_EMAIL = (process.env.SUPER_ADMIN_EMAIL || "jahedmiah69@gmail.com").trim().toLowerCase();

export const isSuperAdminEmail = (email) =>
  String(email || "").trim().toLowerCase() === SUPER_ADMIN_EMAIL;

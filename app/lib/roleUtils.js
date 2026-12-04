export const normalizeRole = (role) => {
  if (role === "sitter" || role === "babySitter") return "babysitter";
  return role;
};

export const dashboardPathForRole = (role) => {
  const r = normalizeRole(role);
  if (r === "admin") return "/dashboard/admin";
  if (r === "babysitter") return "/dashboard/babySitter";
  if (r === "builder") return "/dashboard/builder";
  if (r === "labourer") return "/dashboard/labourer";
  return "/dashboard/parent";
};

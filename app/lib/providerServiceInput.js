import { getProviderCategoryOptions } from "@/app/lib/providerCategoryOptions";
import { PROVIDER_CATEGORIES } from "@/app/lib/providerServices";

const pick = (value, allowed) => Array.from(new Set([].concat(value || []).map(String))).filter((v) => allowed.includes(v));

/** Validates the details of an added service. Returns { values, errors }. */
export function parseServiceInput(body = {}, { requireDeclarations = true } = {}) {
  const errors = [];
  const category = String(body.category || "");
  if (!PROVIDER_CATEGORIES.includes(category)) return { values: null, errors: ["Choose a valid service"] };
  const options = getProviderCategoryOptions(category);

  const values = { category };
  const rate = body.hourlyRate === "" || body.hourlyRate == null ? null : Number(body.hourlyRate);
  if (rate != null && (!Number.isFinite(rate) || rate <= 0 || rate > 500)) errors.push("Hourly rate must be between £1 and £500");
  if (rate == null && category !== "cleaning") errors.push("Hourly rate is required");
  values.hourlyRate = rate;

  const years = body.yearsOfExperience === "" || body.yearsOfExperience == null ? null : Number(body.yearsOfExperience);
  if (years != null && (!Number.isFinite(years) || years < 0 || years > 60)) errors.push("Years of experience");
  values.yearsOfExperience = years;

  values.description = String(body.description || "").trim().slice(0, 2000);
  if (values.description.length < 10) errors.push("Describe this service (at least 10 characters)");

  values.skills = pick(body.skills, options.skills);
  if (!values.skills.length) errors.push("Choose at least one skill");
  values.comfortableWith = pick(body.comfortableWith, options.comfortableWith);
  values.preferences = pick(body.preferences, options.preferences);

  if (requireDeclarations) {
    const labels = options.declarations.map((d) => d.label);
    values.declarations = pick(body.declarations, labels);
    const missing = options.declarations.filter((d) => d.required && !values.declarations.includes(d.label));
    if (missing.length) errors.push("Please confirm all required declarations");
  }

  if (category === "cleaning") {
    values.companyName = String(body.companyName || "").trim().slice(0, 120);
    const team = body.teamSize === "" || body.teamSize == null ? null : Number(body.teamSize);
    if (team != null && (!Number.isInteger(team) || team < 1 || team > 500)) errors.push("Team size must be between 1 and 500");
    values.teamSize = team;
    const radius = body.serviceRadiusMiles === "" || body.serviceRadiusMiles == null ? null : Number(body.serviceRadiusMiles);
    if (radius != null && (!Number.isFinite(radius) || radius < 0 || radius > 200)) errors.push("Service radius must be 0–200 miles");
    values.serviceRadiusMiles = radius;
  }
  return { values, errors };
}

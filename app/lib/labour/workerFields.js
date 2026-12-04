import { CSCS_CARD_TYPES, WORKER_TRADES } from "./constants";

const toDay = (value) => {
  if (!value) return null;
  const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
};
const optNum = (v) => (v === undefined || v === null || v === "" ? null : Number(v));
const cleanList = (v, max, len) =>
  Array.from(new Set([].concat(v ?? []).flatMap((x) => String(x).split(",")).map((x) => x.trim().slice(0, len)).filter(Boolean))).slice(0, max);

/**
 * Validates worker profile fields shared by registration and profile editing.
 * `partial` = only validate keys that are present (PATCH).
 * Returns { values, errors }.
 */
export function parseWorkerFields(input = {}, { partial = false } = {}) {
  const values = {};
  const errors = [];
  const has = (k) => !partial || input[k] !== undefined;

  if (has("trade")) {
    if (!WORKER_TRADES.includes(input.trade)) errors.push("Trade / profession");
    else values.trade = input.trade;
  }
  if (has("jobTitle")) values.jobTitle = String(input.jobTitle || "").trim().slice(0, 120);
  if (has("bio")) values.bio = String(input.bio || "").slice(0, 1500);

  if (has("skills")) {
    const skills = cleanList(input.skills, 30, 40);
    if (!skills.length) errors.push("At least one skill or service");
    values.skills = skills;
  }

  if (has("dayRate") || has("hourlyRate")) {
    const day = optNum(input.dayRate);
    const hour = optNum(input.hourlyRate);
    if (day != null && (!Number.isFinite(day) || day < 50 || day > 2000)) errors.push("Daily rate (£50 to £2000)");
    if (hour != null && (!Number.isFinite(hour) || hour < 5 || hour > 250)) errors.push("Hourly rate (£5 to £250)");
    if (day == null && hour == null) errors.push("An hourly or daily rate");
    if (has("dayRate")) values.dayRate = day;
    if (has("hourlyRate")) values.hourlyRate = hour;
  }

  if (has("experienceYears")) {
    const years = Number(input.experienceYears || 0);
    if (!Number.isFinite(years) || years < 0 || years > 60) errors.push("Years of experience");
    else values.experienceYears = years;
  }
  if (has("travelRadiusMiles")) {
    const r = Number(input.travelRadiusMiles || 10);
    if (!Number.isFinite(r) || r < 1 || r > 200) errors.push("Travel distance");
    else values.travelRadiusMiles = r;
  }
  if (has("workingHours")) {
    values.workingHours = cleanList(input.workingHours, 3, 20).filter((h) => ["full-time", "part-time", "weekends"].includes(h));
  }
  if (has("preferredLocations")) values.preferredLocations = cleanList(input.preferredLocations, 10, 60);
  if (has("availabilityStatus")) values.availabilityStatus = input.availabilityStatus === "unavailable" ? "unavailable" : "available";
  if (has("availableFrom")) values.availableFrom = toDay(input.availableFrom);
  if (has("workDays")) {
    values.workDays = [].concat(input.workDays ?? []).map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
  }
  if (has("unavailableDates")) values.unavailableDates = [].concat(input.unavailableDates ?? []).map(toDay).filter(Boolean).slice(0, 120);

  if (has("cscs") && input.cscs !== undefined) {
    const c = input.cscs || {};
    const hasCard = c.hasCard === true || c.hasCard === "true";
    values.cscs = {
      hasCard,
      cardType: hasCard && CSCS_CARD_TYPES.includes(c.cardType) ? c.cardType : "",
      expiryDate: hasCard ? toDay(c.expiryDate) : null,
    };
  }

  if (input.experience !== undefined) {
    const list = [].concat(input.experience || []).slice(0, 20);
    const parsed = [];
    list.forEach((e, i) => {
      const start = toDay(e?.startDate);
      const end = toDay(e?.endDate);
      const company = String(e?.company || "").trim().slice(0, 120);
      const jobTitle = String(e?.jobTitle || "").trim().slice(0, 120);
      if (!company || !jobTitle || !start) return errors.push(`Work experience #${i + 1}: company, job title and start date`);
      if (end && end < start) return errors.push(`Work experience #${i + 1}: end date is before start date`);
      parsed.push({ ...(e._id && { _id: e._id }), company, jobTitle, startDate: start, endDate: end, description: String(e?.description || "").slice(0, 1500) });
    });
    values.experience = parsed;
  }

  if (input.profileStatus !== undefined) {
    values.profileStatus = input.profileStatus === "deactivated" ? "deactivated" : "active";
  }

  return { values, errors };
}

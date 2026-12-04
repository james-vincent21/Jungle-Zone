// Helpers for providers who offer more than one service from one account.
// Primary service: serviceCategory + isApproved (unchanged, old data works).
// Extra services: additionalServices[] with their own status.

export const PROVIDER_CATEGORIES = ["babysitting", "cleaning", "cooking"];
export const CATEGORY_LABEL = { babysitting: "Babysitting", cleaning: "Cleaning", cooking: "Cooking" };

export const primaryCategory = (doc) => doc?.serviceCategory || "babysitting";

const primaryMatch = (category) =>
  category === "babysitting"
    ? { $or: [{ serviceCategory: "babysitting" }, { serviceCategory: { $exists: false } }, { serviceCategory: null }] }
    : { serviceCategory: category };

/**
 * Mongo condition: account is approved AND offers `category` either as its
 * primary service or as an approved additional service. Optional hourly-rate
 * condition is applied to whichever service matches.
 */
export function offersCategoryFilter(category, rateCond = null) {
  return {
    isApproved: true,
    $or: [
      { ...primaryMatch(category), ...(rateCond && { hourlyRate: rateCond }) },
      { additionalServices: { $elemMatch: { category, status: "approved", ...(rateCond && { hourlyRate: rateCond }) } } },
    ],
  };
}

/** Approved categories this provider offers (primary first). */
export function approvedCategories(doc) {
  if (!doc) return [];
  const list = doc.isApproved ? [primaryCategory(doc)] : [];
  (doc.additionalServices || []).forEach((s) => {
    if (s.status === "approved" && !list.includes(s.category)) list.push(s.category);
  });
  return list;
}

export const offersCategory = (doc, category) => approvedCategories(doc).includes(category);

const SERVICE_FIELDS = ["hourlyRate", "yearsOfExperience", "description", "skills", "comfortableWith", "preferences", "companyName", "teamSize", "serviceRadiusMiles"];

/**
 * Returns the provider as seen for one service: if `category` is an approved
 * additional service, its details replace the primary ones and
 * serviceCategory is set to it, so existing pages render it unchanged.
 */
export function viewAsCategory(doc, category) {
  if (!doc) return doc;
  const plain = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
  const offered = approvedCategories(plain);
  const extra = (plain.additionalServices || []).find((s) => s.category === category && s.status === "approved");
  let view = plain;
  if (extra && category !== primaryCategory(plain)) {
    view = { ...plain, serviceCategory: category };
    // That service's own details replace the primary service's details.
    SERVICE_FIELDS.forEach((f) => {
      if (extra[f] !== undefined) view[f] = extra[f];
    });
  }
  delete view.additionalServices;
  view.offeredServices = offered;
  return view;
}

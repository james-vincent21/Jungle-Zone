// Cleaning on JungleZone is for personal (domestic) property only — no offices or commercial premises.

export const CLEANING_SERVICE_TYPES = [
  ["regular-home", "Regular home cleaning"],
  ["deep-cleaning", "Deep cleaning"],
  ["end-of-tenancy", "End of tenancy / moving cleaning"],
  ["after-builders", "After-builders cleaning"],
  ["oven-cleaning", "Oven cleaning"],
  ["carpet-upholstery", "Carpet and upholstery cleaning"],
  ["window-cleaning", "Window cleaning"],
  ["other", "Other"],
];

export const PROPERTY_TYPES = [
  ["house", "House"],
  ["flat", "Flat / apartment"],
  ["bungalow", "Bungalow"],
  ["maisonette", "Maisonette"],
  ["studio", "Studio"],
  ["shared-house", "Room in a shared house"],
];

export const BEDROOM_OPTIONS = [
  ["studio", "Studio / no separate bedroom"],
  ["1", "1 bedroom"],
  ["2", "2 bedrooms"],
  ["3", "3 bedrooms"],
  ["4", "4 bedrooms"],
  ["5+", "5+ bedrooms"],
];

export const CLEANING_FREQUENCIES = [
  ["one-off", "One-off"],
  ["weekly", "Weekly"],
  ["fortnightly", "Fortnightly"],
  ["monthly", "Monthly"],
];

// Older jobs were posted with commercial types; keep their labels readable.
const LEGACY_LABELS = {
  "regular-office": "Regular cleaning",
  "kitchen-restaurant": "Kitchen cleaning",
  daily: "Daily",
};

export const labelFor = (options, value) =>
  options.find(([v]) => v === value)?.[1] || LEGACY_LABELS[value] || "";

export const values = (options) => options.map(([v]) => v);

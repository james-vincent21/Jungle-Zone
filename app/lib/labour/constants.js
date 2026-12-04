// Shared constants for the Builder & Labour section (Phase 1).

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://junglezone.uk").replace(/\/$/, "");

export const LABOUR_SKILLS = [
  "General labouring",
  "Groundworks",
  "Bricklaying labourer",
  "Plastering labourer",
  "Carpentry labourer",
  "Demolition",
  "Site clearance",
  "Concrete work",
  "Scaffolding labourer",
  "Drylining",
  "Painting and decorating",
  "Roofing labourer",
  "Landscaping",
  "Traffic marshal / banksman",
  "Plant operator",
  "Kerbs and paving",
];

// Worker trade categories (client spec). Kept in a registry keyed by
// category so cleaning, cooking, babysitting etc. can be added later.
export const WORKER_CATEGORIES = {
  trades: {
    label: "Construction & trades",
    trades: [
      "Builder",
      "Bricklayer",
      "General Labourer",
      "Plumber",
      "Electrician",
      "Carpenter",
      "Plasterer",
      "Painter & Decorator",
      "Roofer",
      "Tiler",
      "Groundworker",
      "Handyman",
      "Heating Engineer",
      "Landscaper",
    ],
  },
};
export const WORKER_TRADES = WORKER_CATEGORIES.trades.trades;

export const WORKING_HOURS = [
  ["full-time", "Full-time"],
  ["part-time", "Part-time"],
  ["weekends", "Weekends"],
];

export const TRAVEL_OPTIONS = [5, 10, 20, 30, 50];

export const DOCUMENT_TYPES = [
  "CSCS card",
  "Photo ID",
  "Right to work",
  "Public liability insurance",
  "Trade qualification / certificate",
  "Gas Safe / NICEIC registration",
  "Other",
];

export const BUILDER_TRADES = [
  "General builder",
  "Main contractor",
  "Groundworker",
  "Bricklayer",
  "Carpenter / joiner",
  "Roofer",
  "Plasterer",
  "Electrician",
  "Plumber",
  "Property developer",
  "Other",
];

// CSCS card types — always self-declared and shown as "not verified".
export const CSCS_CARD_TYPES = [
  "Labourer (green)",
  "Apprentice / trainee (red)",
  "Experienced worker (red)",
  "Skilled worker (blue)",
  "Advanced craft (gold)",
  "Supervisor (gold)",
  "Manager (black)",
  "Other",
];

export const WEEK_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const RADIUS_OPTIONS = [5, 10, 15, 25, 50];
export const DEFAULT_RADIUS_MILES = 15;

// Major UK cities: used for /labour/[city] SEO pages and as a geocoding fallback.
export const UK_CITIES = [
  { name: "London", slug: "london", lat: 51.5072, lng: -0.1276 },
  { name: "Manchester", slug: "manchester", lat: 53.4808, lng: -2.2426 },
  { name: "Birmingham", slug: "birmingham", lat: 52.4862, lng: -1.8904 },
  { name: "Bristol", slug: "bristol", lat: 51.4545, lng: -2.5879 },
  { name: "Leeds", slug: "leeds", lat: 53.8008, lng: -1.5491 },
  { name: "Liverpool", slug: "liverpool", lat: 53.4084, lng: -2.9916 },
  { name: "Sheffield", slug: "sheffield", lat: 53.3811, lng: -1.4701 },
  { name: "Newcastle", slug: "newcastle", lat: 54.9783, lng: -1.6178 },
  { name: "Nottingham", slug: "nottingham", lat: 52.9548, lng: -1.1581 },
  { name: "Leicester", slug: "leicester", lat: 52.6369, lng: -1.1398 },
  { name: "Coventry", slug: "coventry", lat: 52.4068, lng: -1.5197 },
  { name: "Bradford", slug: "bradford", lat: 53.796, lng: -1.7594 },
  { name: "Southampton", slug: "southampton", lat: 50.9097, lng: -1.4044 },
  { name: "Portsmouth", slug: "portsmouth", lat: 50.8198, lng: -1.088 },
  { name: "Brighton", slug: "brighton", lat: 50.8225, lng: -0.1372 },
  { name: "Reading", slug: "reading", lat: 51.4543, lng: -0.9781 },
  { name: "Oxford", slug: "oxford", lat: 51.752, lng: -1.2577 },
  { name: "Cambridge", slug: "cambridge", lat: 52.2053, lng: 0.1218 },
  { name: "Milton Keynes", slug: "milton-keynes", lat: 52.0406, lng: -0.7594 },
  { name: "Norwich", slug: "norwich", lat: 52.6309, lng: 1.2974 },
  { name: "Plymouth", slug: "plymouth", lat: 50.3755, lng: -4.1427 },
  { name: "York", slug: "york", lat: 53.96, lng: -1.0873 },
  { name: "Cardiff", slug: "cardiff", lat: 51.4816, lng: -3.1791 },
  { name: "Glasgow", slug: "glasgow", lat: 55.8642, lng: -4.2518 },
  { name: "Edinburgh", slug: "edinburgh", lat: 55.9533, lng: -3.1883 },
  { name: "Aberdeen", slug: "aberdeen", lat: 57.1497, lng: -2.0943 },
  { name: "Belfast", slug: "belfast", lat: 54.5973, lng: -5.9301 },
];

export const slugify = (value = "") =>
  String(value)
    .toLowerCase()
    .trim()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const findCity = (value = "") => {
  const slug = slugify(value);
  return UK_CITIES.find((city) => city.slug === slug) || null;
};

export const cityNameFromSlug = (slug = "") =>
  findCity(slug)?.name ||
  String(slug)
    .split("-")
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");

export const UK_POSTCODE_RE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;
export const UK_OUTCODE_RE = /^[A-Z]{1,2}\d[A-Z\d]?$/i;

export const normalisePostcode = (value = "") => {
  const compact = String(value).toUpperCase().replace(/\s+/g, "");
  if (compact.length > 4 && UK_POSTCODE_RE.test(compact)) {
    return `${compact.slice(0, -3)} ${compact.slice(-3)}`;
  }
  return compact;
};

export const INTRO_DISCLAIMER =
  "JungleZone is an introduction platform only. We put employers and workers in touch with each other. We do not employ workers and are not responsible for any hire or work arranged between users. Documents are only checked when marked \"Verified by JungleZone\"; everything else on a profile is the worker's own statement.";

export const BUILDER_RESPONSIBILITY =
  "As the builder, you are responsible for checking right to work in the UK, insurance, CSCS or other cards, and any qualifications before anyone starts work.";

export const REPORT_REASONS = [
  "Fake or misleading profile",
  "Inappropriate content",
  "Did not turn up / unreliable",
  "Unsafe behaviour",
  "Spam or scam",
  "Other",
];

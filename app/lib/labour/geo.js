import { findCity, normalisePostcode, UK_OUTCODE_RE, UK_POSTCODE_RE } from "./constants";

const POSTCODES_API = "https://api.postcodes.io";

const fetchJson = async (url) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, { signal: controller.signal, next: { revalidate: 86400 } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Turns a UK postcode (full or outward code) or a city name into coordinates.
 * Returns { lat, lng, label } or null. Uses postcodes.io (free, no key) and
 * falls back to the built-in city list.
 */
export async function geocodeUk(query = "") {
  const raw = String(query || "").trim();
  if (!raw) return null;

  const compact = raw.toUpperCase().replace(/\s+/g, "");
  if (UK_POSTCODE_RE.test(compact)) {
    const data = await fetchJson(`${POSTCODES_API}/postcodes/${encodeURIComponent(compact)}`);
    if (data?.result?.latitude != null) {
      return {
        lat: data.result.latitude,
        lng: data.result.longitude,
        label: normalisePostcode(compact),
        district: data.result.admin_district || "",
      };
    }
  } else if (UK_OUTCODE_RE.test(compact)) {
    const data = await fetchJson(`${POSTCODES_API}/outcodes/${encodeURIComponent(compact)}`);
    if (data?.result?.latitude != null) {
      return { lat: data.result.latitude, lng: data.result.longitude, label: compact, district: "" };
    }
  }

  const city = findCity(raw);
  if (city) return { lat: city.lat, lng: city.lng, label: city.name, district: city.name };

  const place = await fetchJson(`${POSTCODES_API}/places?q=${encodeURIComponent(raw)}&limit=1`);
  const hit = place?.result?.[0];
  if (hit?.latitude != null) {
    return { lat: hit.latitude, lng: hit.longitude, label: hit.name_1 || raw, district: hit.county_unitary || "" };
  }
  return null;
}

export const toPoint = (geo) =>
  geo ? { type: "Point", coordinates: [Number(geo.lng), Number(geo.lat)] } : undefined;

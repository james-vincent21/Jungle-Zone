export const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none transition focus:border-brandColor focus:ring-2 focus:ring-brandColor/20";
export const labelClass = "mb-1.5 block text-sm font-medium text-gray-700";
export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-brandColor px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50";
export const btnOutline =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50";
export const cardClass = "rounded-2xl border border-gray-200 bg-white p-5 shadow-sm";

export const pound = (n) => (n == null ? "" : `£${Number(n).toLocaleString("en-GB")}`);
export const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";
export const isoDay = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");
export const todayIso = () => new Date().toISOString().slice(0, 10);

export const STATUS_STYLES = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  accepted: "bg-emerald-50 text-emerald-800 border-emerald-200",
  declined: "bg-gray-100 text-gray-600 border-gray-200",
  cancelled: "bg-gray-100 text-gray-500 border-gray-200",
};

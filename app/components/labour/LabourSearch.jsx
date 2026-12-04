"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Heart, Search, SlidersHorizontal } from "lucide-react";
import LabourerCard from "./LabourerCard";
import useBuilderShortlist from "./useBuilderShortlist";
import MessageWorkerButton from "@/app/components/messages/MessageWorkerButton";
import { DEFAULT_RADIUS_MILES, RADIUS_OPTIONS, WORKER_TRADES, WORKING_HOURS } from "@/app/lib/labour/constants";
import { btnPrimary, inputClass, labelClass, todayIso } from "./ui";

const FIELDS = ["location", "radius", "trade", "minExp", "rateType", "minRate", "maxRate", "hours", "availableNow", "date", "page"];

const readFilters = (params, defaults) => {
  const f = { location: "", radius: String(DEFAULT_RADIUS_MILES), trade: "", minExp: "", rateType: "daily", minRate: "", maxRate: "", hours: "", availableNow: "", date: "", page: "1", ...defaults };
  FIELDS.forEach((k) => {
    const v = params.get(k);
    if (v) f[k] = v;
  });
  return f;
};

/**
 * Labourer search with filters synced to the URL.
 * `defaults` lets city pages pre-fill the location (e.g. { location: "London" }).
 * `initial` is server-rendered results so the first paint has content.
 */
export default function LabourSearch({ defaults = {}, initial = null, syncUrl = true }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [filters, setFilters] = useState(() => readFilters(params, defaults));
  const [result, setResult] = useState(initial);
  const [loading, setLoading] = useState(!initial);
  const [showFilters, setShowFilters] = useState(false);
  const { isBuilder, shortlist, toggle } = useBuilderShortlist();

  const run = useCallback(
    async (f) => {
      setLoading(true);
      const q = new URLSearchParams();
      FIELDS.forEach((k) => f[k] && q.set(k, f[k]));
      try {
        const res = await fetch(`/api/labour/labourers?${q.toString()}`);
        const data = await res.json();
        setResult(res.ok ? data : { labourers: [], total: 0, error: data.message });
      } catch {
        setResult({ labourers: [], total: 0, error: "Search failed. Please try again." });
      } finally {
        setLoading(false);
      }
      if (syncUrl) {
        const urlQ = new URLSearchParams();
        FIELDS.forEach((k) => {
          if (!f[k]) return;
          if (k === "page" && f[k] === "1") return;
          if (k === "radius" && f[k] === String(DEFAULT_RADIUS_MILES)) return;
          if (k === "rateType" && f[k] === "daily") return;
          if (k === "location" && f[k] === defaults.location) return;
          urlQ.set(k, f[k]);
        });
        const qs = urlQ.toString();
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
      }
    },
    [pathname, router, syncUrl, defaults.location],
  );

  useEffect(() => {
    if (!initial) run(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (k, v) => setFilters((p) => ({ ...p, [k]: v }));
  const submit = (e) => {
    e.preventDefault();
    const next = { ...filters, page: "1" };
    setFilters(next);
    setShowFilters(false);
    run(next);
  };
  const goPage = (p) => {
    const next = { ...filters, page: String(p) };
    setFilters(next);
    run(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const labourers = result?.labourers || [];
  const page = Number(result?.page || 1);

  return (
    <div>
      <form onSubmit={submit} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="flex-1">
            <span className="sr-only">Postcode or city</span>
            <input
              className={inputClass}
              placeholder="Site postcode or city, e.g. SW1A 1AA or Leeds"
              value={filters.location}
              onChange={(e) => set("location", e.target.value)}
            />
          </label>
          <select aria-label="Radius" className={`${inputClass} sm:w-36`} value={filters.radius} onChange={(e) => set("radius", e.target.value)}>
            {RADIUS_OPTIONS.map((r) => (
              <option key={r} value={r}>Within {r} mi</option>
            ))}
          </select>
          <button type="button" onClick={() => setShowFilters((s) => !s)} className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 sm:hidden">
            <SlidersHorizontal className="h-4 w-4" /> Filters
          </button>
          <button type="submit" className={btnPrimary}>
            <Search className="h-4 w-4" /> Search
          </button>
        </div>

        <div className={`${showFilters ? "grid" : "hidden"} mt-4 grid-cols-1 gap-3 sm:grid sm:grid-cols-2 lg:grid-cols-3`}>
          <div>
            <label className={labelClass}>Trade / profession</label>
            <select className={inputClass} value={filters.trade} onChange={(e) => set("trade", e.target.value)}>
              <option value="">Any trade</option>
              {WORKER_TRADES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className={labelClass}>Experience</label>
            <select className={inputClass} value={filters.minExp} onChange={(e) => set("minExp", e.target.value)}>
              <option value="">Any</option>
              {[1, 2, 5, 10].map((y) => <option key={y} value={y}>{y}+ years</option>)}
            </select>
          </div>
          <div>
            <label className={labelClass}>Rate (£)</label>
            <div className="flex gap-1.5">
              <select aria-label="Rate type" className={`${inputClass} w-24 px-2`} value={filters.rateType} onChange={(e) => set("rateType", e.target.value)}>
                <option value="daily">Day</option>
                <option value="hourly">Hour</option>
              </select>
              <input aria-label="Minimum rate" placeholder="Min" type="number" min="0" inputMode="numeric" className={inputClass} value={filters.minRate} onChange={(e) => set("minRate", e.target.value)} />
              <input aria-label="Maximum rate" placeholder="Max" type="number" min="0" inputMode="numeric" className={inputClass} value={filters.maxRate} onChange={(e) => set("maxRate", e.target.value)} />
            </div>
          </div>
          <div>
            <label className={labelClass}>Working hours</label>
            <select className={inputClass} value={filters.hours} onChange={(e) => set("hours", e.target.value)}>
              <option value="">Any</option>
              {WORKING_HOURS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </div>
          <div>
            <label className={labelClass}>Available on date</label>
            <input type="date" min={todayIso()} className={inputClass} value={filters.date} onChange={(e) => set("date", e.target.value)} />
          </div>
          <label className="flex items-center gap-2 self-end pb-2.5 text-sm text-gray-700">
            <input type="checkbox" className="h-4 w-4 accent-[#629d2f]" checked={filters.availableNow === "1"} onChange={(e) => set("availableNow", e.target.checked ? "1" : "")} />
            Available now
          </label>
        </div>
      </form>

      <div className="mt-5 flex items-center justify-between text-sm text-gray-600">
        <p aria-live="polite">
          {loading
            ? "Searching…"
            : `${result?.total || 0} labourer${result?.total === 1 ? "" : "s"} found${result?.location ? ` within ${result.location.radius} mi of ${result.location.label}` : ""}`}
        </p>
      </div>
      {result?.error && <p className="mt-2 text-sm text-red-600">{result.error}</p>}
      {!loading && filters.location && result && !result.location && (
        <p className="mt-2 text-xs text-gray-500">We could not find that location, so we matched by city name instead.</p>
      )}

      <div className={`mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 ${loading ? "opacity-60" : ""}`}>
        {labourers.map((l) => (
          <LabourerCard
            key={l._id}
            labourer={l}
            action={
              <>
              <MessageWorkerButton worker={{ _id: l._id, name: l.firstName }} />
              {isBuilder && (
                <button
                  type="button"
                  onClick={() => toggle(l._id)}
                  aria-label={shortlist.has(l._id) ? "Remove from shortlist" : "Add to shortlist"}
                  className={`rounded-lg border px-3 ${shortlist.has(l._id) ? "border-rose-200 bg-rose-50 text-rose-600" : "border-gray-300 text-gray-500 hover:text-rose-600"}`}
                >
                  <Heart className={`h-4 w-4 ${shortlist.has(l._id) ? "fill-current" : ""}`} />
                </button>
              )}
              </>
            }
          />
        ))}
      </div>

      {!loading && labourers.length === 0 && (
        <div className="mt-4 rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center text-gray-600">
          <p className="font-medium">No labourers match these filters yet.</p>
          <p className="mt-1 text-sm">Try a bigger radius, another trade or fewer filters.</p>
        </div>
      )}

      {result?.totalPages > 1 && (
        <nav className="mt-6 flex items-center justify-center gap-2" aria-label="Pagination">
          <button disabled={page <= 1 || loading} onClick={() => goPage(page - 1)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:opacity-40">Previous</button>
          <span className="text-sm text-gray-600">Page {page} of {result.totalPages}</span>
          <button disabled={page >= result.totalPages || loading} onClick={() => goPage(page + 1)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:opacity-40">Next</button>
        </nav>
      )}
    </div>
  );
}

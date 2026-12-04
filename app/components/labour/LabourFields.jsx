"use client";

import { useState } from "react";
import { BUILDER_TRADES, CSCS_CARD_TYPES, LABOUR_SKILLS, TRAVEL_OPTIONS, UK_CITIES, WEEK_DAYS, WORKER_TRADES, WORKING_HOURS } from "@/app/lib/labour/constants";
import { inputClass, labelClass, todayIso } from "./ui";

export function Field({ label, required, children, hint, className = "" }) {
  return (
    <div className={className}>
      <label className={labelClass}>
        {label} {required && <span className="text-rose-600">*</span>}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  );
}

export function LocationFields({ value, onChange }) {
  return (
    <>
      <Field label="City / town" required>
        <input list="uk-cities" className={inputClass} value={value.city} onChange={(e) => onChange("city", e.target.value)} required />
        <datalist id="uk-cities">
          {UK_CITIES.map((c) => <option key={c.slug} value={c.name} />)}
        </datalist>
      </Field>
      <Field label="Postcode" required hint="Used to match you by distance. Never shown in full.">
        <input className={inputClass} value={value.postcode} onChange={(e) => onChange("postcode", e.target.value.toUpperCase())} maxLength={8} required />
      </Field>
    </>
  );
}

export function BuilderFields({ value, onChange }) {
  return (
    <>
      <Field label="Company name" hint="Leave blank if you work as a sole trader">
        <input className={inputClass} value={value.companyName} onChange={(e) => onChange("companyName", e.target.value)} />
      </Field>
      <Field label="Trade" required>
        <select className={inputClass} value={value.trade} onChange={(e) => onChange("trade", e.target.value)} required>
          <option value="">Choose your trade</option>
          {BUILDER_TRADES.map((t) => <option key={t}>{t}</option>)}
        </select>
      </Field>
    </>
  );
}

function TagInput({ value = [], onChange, suggestions = [], placeholder, max = 30 }) {
  const [draft, setDraft] = useState("");
  const add = (raw) => {
    const t = String(raw).trim().slice(0, 40);
    if (!t || value.includes(t) || value.length >= max) return;
    onChange([...value, t]);
    setDraft("");
  };
  return (
    <div>
      <div className="flex gap-2">
        <input className={inputClass} value={draft} placeholder={placeholder} list={suggestions.length ? "tag-suggestions" : undefined}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(draft); } }} />
        <button type="button" onClick={() => add(draft)} className="rounded-lg border border-gray-300 px-4 text-sm font-medium">Add</button>
      </div>
      {suggestions.length > 0 && <datalist id="tag-suggestions">{suggestions.map((s) => <option key={s} value={s} />)}</datalist>}
      <div className="mt-2 flex flex-wrap gap-2">
        {value.map((t) => (
          <span key={t} className="inline-flex items-center gap-1 rounded-full bg-brandColor/10 px-3 py-1 text-xs font-medium text-gray-800">
            {t}
            <button type="button" aria-label={`Remove ${t}`} onClick={() => onChange(value.filter((x) => x !== t))} className="text-gray-500 hover:text-rose-600">×</button>
          </span>
        ))}
      </div>
      {suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {suggestions.filter((s) => !value.includes(s)).slice(0, 10).map((s) => (
            <button type="button" key={s} onClick={() => add(s)} className="rounded-full border border-dashed border-gray-300 px-2.5 py-0.5 text-[11px] text-gray-600 hover:border-brandColor">+ {s}</button>
          ))}
        </div>
      )}
    </div>
  );
}

export function LabourerFields({ value, onChange, showAvailabilityStatus = false }) {
  const toggleIn = (key, item) => {
    const list = value[key] || [];
    onChange(key, list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  };
  const cscs = value.cscs || {};
  const setCscs = (k, v) => onChange("cscs", { ...cscs, [k]: v });

  return (
    <>
      <Field label="Trade / profession" required>
        <select className={inputClass} value={value.trade || ""} onChange={(e) => onChange("trade", e.target.value)} required>
          <option value="">Choose your trade</option>
          {WORKER_TRADES.map((t) => <option key={t}>{t}</option>)}
        </select>
      </Field>
      <Field label="Job title" hint="e.g. Site labourer, Second-fix carpenter">
        <input className={inputClass} maxLength={120} value={value.jobTitle || ""} onChange={(e) => onChange("jobTitle", e.target.value)} />
      </Field>
      <Field label="Skills & services" required className="sm:col-span-2" hint="Add as many as you like">
        <TagInput value={value.skills || []} onChange={(v) => onChange("skills", v)} suggestions={LABOUR_SKILLS} placeholder="Type a skill and press Enter" />
      </Field>
      <Field label="Daily rate (£)" hint="Fill daily, hourly or both">
        <input type="number" min="50" max="2000" inputMode="numeric" className={inputClass} value={value.dayRate ?? ""} onChange={(e) => onChange("dayRate", e.target.value)} />
      </Field>
      <Field label="Hourly rate (£)">
        <input type="number" min="5" max="250" inputMode="numeric" className={inputClass} value={value.hourlyRate ?? ""} onChange={(e) => onChange("hourlyRate", e.target.value)} />
      </Field>
      <Field label="Years of experience" required>
        <input type="number" min="0" max="60" inputMode="numeric" className={inputClass} value={value.experienceYears} onChange={(e) => onChange("experienceYears", e.target.value)} required />
      </Field>
      <Field label="Travel distance" required hint="How far you will travel to a job">
        <select className={inputClass} value={String(value.travelRadiusMiles || 10)} onChange={(e) => onChange("travelRadiusMiles", e.target.value)}>
          {Array.from(new Set([...TRAVEL_OPTIONS, Number(value.travelRadiusMiles) || 10])).sort((a, b) => a - b).map((m) => <option key={m} value={m}>{m} miles</option>)}
        </select>
      </Field>
      <Field label="Preferred working hours" className="sm:col-span-2">
        <div className="flex flex-wrap gap-2">
          {WORKING_HOURS.map(([key, label]) => {
            const on = (value.workingHours || []).includes(key);
            return (
              <button type="button" key={key} onClick={() => toggleIn("workingHours", key)} aria-pressed={on}
                className={`rounded-lg border px-4 py-2 text-sm font-medium ${on ? "border-brandColor bg-brandColor text-white" : "border-gray-300 text-gray-700"}`}>{label}</button>
            );
          })}
        </div>
      </Field>
      <Field label="Preferred working locations" className="sm:col-span-2" hint="Towns, areas or postcodes you'd like to work in (up to 10)">
        <TagInput value={value.preferredLocations || []} onChange={(v) => onChange("preferredLocations", v)} max={10} placeholder="e.g. Croydon, SE1, Watford" />
      </Field>
      <Field label="Available from" hint="Leave blank if available now">
        <input type="date" min={todayIso()} className={inputClass} value={value.availableFrom || ""} onChange={(e) => onChange("availableFrom", e.target.value)} />
      </Field>
      {showAvailabilityStatus && (
        <Field label="Availability">
          <select className={inputClass} value={value.availabilityStatus} onChange={(e) => onChange("availabilityStatus", e.target.value)}>
            <option value="available">Available for work</option>
            <option value="unavailable">Not available (hide from date searches)</option>
          </select>
        </Field>
      )}
      <Field label="Days you can work" hint="Leave all off if any day" className="sm:col-span-2">
        <div className="flex flex-wrap gap-2">
          {WEEK_DAYS.map((d, i) => {
            const on = (value.workDays || []).includes(i);
            return (
              <button type="button" key={d} onClick={() => toggleIn("workDays", i)} aria-pressed={on}
                className={`w-12 rounded-lg border py-2 text-xs font-semibold ${on ? "border-brandColor bg-brandColor text-white" : "border-gray-300 text-gray-700"}`}>
                {d}
              </button>
            );
          })}
        </div>
      </Field>
      <Field label="About me" className="sm:col-span-2" hint="A short introduction for employers">
        <textarea rows={4} maxLength={1500} className={inputClass} placeholder="Sites you've worked on, tools you have, own transport…" value={value.bio} onChange={(e) => onChange("bio", e.target.value)} />
      </Field>

      <fieldset className="rounded-xl border border-gray-200 p-4 sm:col-span-2">
        <legend className="px-1 text-sm font-semibold text-gray-800">CSCS card (self-declared)</legend>
        <p className="mb-3 text-xs text-gray-500">Shown as &ldquo;self-declared, not verified&rdquo; unless you upload the card under Documents and a JungleZone admin verifies it.</p>
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={Boolean(cscs.hasCard)} onChange={(e) => setCscs("hasCard", e.target.checked)} className="h-4 w-4 accent-[#629d2f]" />
          I hold a CSCS card
        </label>
        {cscs.hasCard && (
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Card type">
              <select className={inputClass} value={cscs.cardType || ""} onChange={(e) => setCscs("cardType", e.target.value)}>
                <option value="">Choose</option>
                {CSCS_CARD_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="Expiry date">
              <input type="date" className={inputClass} value={cscs.expiryDate || ""} onChange={(e) => setCscs("expiryDate", e.target.value)} />
            </Field>
          </div>
        )}
      </fieldset>
    </>
  );
}

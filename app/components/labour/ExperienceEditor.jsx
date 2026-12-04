"use client";

import { Plus, Trash2 } from "lucide-react";
import { inputClass, labelClass } from "./ui";

const blank = { company: "", jobTitle: "", startDate: "", endDate: "", description: "" };

export default function ExperienceEditor({ value = [], onChange }) {
  const update = (i, k, v) => onChange(value.map((e, idx) => (idx === i ? { ...e, [k]: v } : e)));
  return (
    <div className="space-y-4">
      {value.map((e, i) => (
        <div key={e._id || i} className="rounded-xl border border-gray-200 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Company / employer *</label>
              <input className={inputClass} maxLength={120} value={e.company} onChange={(ev) => update(i, "company", ev.target.value)} required />
            </div>
            <div>
              <label className={labelClass}>Job title *</label>
              <input className={inputClass} maxLength={120} value={e.jobTitle} onChange={(ev) => update(i, "jobTitle", ev.target.value)} required />
            </div>
            <div>
              <label className={labelClass}>Start date *</label>
              <input type="date" className={inputClass} value={e.startDate} onChange={(ev) => update(i, "startDate", ev.target.value)} required />
            </div>
            <div>
              <label className={labelClass}>End date</label>
              <input type="date" className={inputClass} min={e.startDate || undefined} value={e.endDate} onChange={(ev) => update(i, "endDate", ev.target.value)} />
              <p className="mt-1 text-xs text-gray-500">Leave blank if you still work there</p>
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Responsibilities</label>
              <textarea rows={3} maxLength={1500} className={inputClass} value={e.description} onChange={(ev) => update(i, "description", ev.target.value)} />
            </div>
          </div>
          <button type="button" onClick={() => onChange(value.filter((_, idx) => idx !== i))} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-rose-600">
            <Trash2 className="h-4 w-4" /> Remove
          </button>
        </div>
      ))}
      {value.length < 20 && (
        <button type="button" onClick={() => onChange([...value, { ...blank }])} className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:border-brandColor">
          <Plus className="h-4 w-4" /> Add work experience
        </button>
      )}
    </div>
  );
}

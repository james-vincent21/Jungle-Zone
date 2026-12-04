"use client";

import { useState } from "react";
import { Briefcase, CalendarDays, Send } from "lucide-react";

const input = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-brandColor focus:ring-2 focus:ring-brandColor/20";
const today = () => new Date().toISOString().slice(0, 10);

/**
 * Text box with two structured options: ask about availability, or offer a job.
 * onSend({ kind, text, meta }) must return a promise; resolves true on success.
 */
export default function MessageComposer({ onSend, disabled = false, allowOffers = true, autoFocus = false, initialMode = "text", submitLabel = "" }) {
  const [mode, setMode] = useState(initialMode);
  const [text, setText] = useState("");
  const [meta, setMeta] = useState({ title: "", date: "", endDate: "", rate: "", rateType: "daily", location: "" });
  const [busy, setBusy] = useState(false);

  const setM = (k, v) => setMeta((p) => ({ ...p, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const ok = await onSend({ kind: mode, text, meta });
    setBusy(false);
    if (ok) {
      setText("");
      setMode(initialMode);
      setMeta({ title: "", date: "", endDate: "", rate: "", rateType: "daily", location: "" });
    }
  };

  return (
    <form onSubmit={submit} className="space-y-2">
      {allowOffers && (
        <div className="flex gap-2 overflow-x-auto">
          {[
            ["text", "Message", null],
            ["availability", "Ask availability", CalendarDays],
            ["job_offer", "Offer a job", Briefcase],
          ].map(([key, label, Icon]) => (
            <button key={key} type="button" onClick={() => setMode(key)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold ${mode === key ? "border-brandColor bg-brandColor text-white" : "border-gray-300 text-gray-600"}`}>
              {Icon && <Icon className="h-3.5 w-3.5" />}{label}
            </button>
          ))}
        </div>
      )}

      {mode === "availability" && (
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs text-gray-600">From<input type="date" min={today()} required className={input} value={meta.date} onChange={(e) => setM("date", e.target.value)} /></label>
          <label className="text-xs text-gray-600">To (optional)<input type="date" min={meta.date || today()} className={input} value={meta.endDate} onChange={(e) => setM("endDate", e.target.value)} /></label>
        </div>
      )}

      {mode === "job_offer" && (
        <div className="grid grid-cols-2 gap-2">
          <input required placeholder="Job title, e.g. Kitchen extension labourer" className={`${input} col-span-2`} value={meta.title} onChange={(e) => setM("title", e.target.value)} maxLength={140} />
          <label className="text-xs text-gray-600">Start date<input type="date" min={today()} className={input} value={meta.date} onChange={(e) => setM("date", e.target.value)} /></label>
          <label className="text-xs text-gray-600">End date<input type="date" min={meta.date || today()} className={input} value={meta.endDate} onChange={(e) => setM("endDate", e.target.value)} /></label>
          <div className="flex gap-2">
            <input type="number" min="0" placeholder="Rate £" className={input} value={meta.rate} onChange={(e) => setM("rate", e.target.value)} />
            <select className={input} value={meta.rateType} onChange={(e) => setM("rateType", e.target.value)}>
              <option value="daily">/day</option><option value="hourly">/hour</option><option value="fixed">fixed</option>
            </select>
          </div>
          <input placeholder="Site location / postcode" className={input} value={meta.location} onChange={(e) => setM("location", e.target.value)} maxLength={120} />
        </div>
      )}

      <div className="flex items-end gap-2">
        <textarea
          rows={mode === "text" ? 2 : 2}
          maxLength={2000}
          autoFocus={autoFocus}
          placeholder={mode === "job_offer" ? "Describe the work (optional)" : mode === "availability" ? "Add details (optional)" : "Write a message…"}
          className={`${input} resize-none`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && mode === "text") { e.preventDefault(); submit(e); } }}
          disabled={disabled}
        />
        {submitLabel ? (
          <button disabled={disabled || busy || (mode === "text" && !text.trim())}
            className="inline-flex h-10 flex-shrink-0 items-center gap-2 rounded-full bg-brandColor px-4 text-sm font-semibold text-white disabled:opacity-40">
            <Send className="h-4 w-4" />{busy ? "Sending…" : submitLabel}
          </button>
        ) : (
          <button disabled={disabled || busy || (mode === "text" && !text.trim())} aria-label="Send"
            className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-full bg-brandColor text-white disabled:opacity-40">
            <Send className="h-4 w-4" />
          </button>
        )}
      </div>
    </form>
  );
}

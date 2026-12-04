"use client";

import { Briefcase, CalendarDays } from "lucide-react";

const fmtDay = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "");
const fmtTime = (d) => new Date(d).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

export default function MessageBubble({ m, onRespondOffer }) {
  const base = m.mine ? "ml-auto bg-brandColor text-white" : "mr-auto bg-white text-gray-900 border border-gray-200";
  const muted = m.mine ? "text-white/75" : "text-gray-500";

  return (
    <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm shadow-sm sm:max-w-[70%] ${base}`}>
      {m.kind === "availability" && (
        <p className={`mb-1 flex items-center gap-1.5 text-xs font-semibold ${muted}`}>
          <CalendarDays className="h-3.5 w-3.5" />
          Are you available {fmtDay(m.meta?.date)}{m.meta?.endDate ? ` – ${fmtDay(m.meta.endDate)}` : ""}?
        </p>
      )}
      {m.kind === "job_offer" && (
        <div className={`mb-2 rounded-xl p-3 ${m.mine ? "bg-white/15" : "bg-gray-50"}`}>
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide"><Briefcase className="h-3.5 w-3.5" /> Job offer</p>
          <p className="mt-1 font-semibold">{m.meta?.title}</p>
          <p className={`mt-1 text-xs ${muted}`}>
            {[m.meta?.date && `${fmtDay(m.meta.date)}${m.meta?.endDate ? ` – ${fmtDay(m.meta.endDate)}` : ""}`,
              m.meta?.rate != null && `£${m.meta.rate}${m.meta.rateType === "hourly" ? "/hr" : m.meta.rateType === "daily" ? "/day" : " fixed"}`,
              m.meta?.location].filter(Boolean).join(" · ")}
          </p>
          {m.meta?.offerStatus === "open" && !m.mine && onRespondOffer && (
            <div className="mt-2 flex gap-2">
              <button onClick={() => onRespondOffer(m._id, "accepted")} className="rounded-lg bg-brandColor px-3 py-1.5 text-xs font-semibold text-white">Accept</button>
              <button onClick={() => onRespondOffer(m._id, "declined")} className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700">Decline</button>
            </div>
          )}
          {m.meta?.offerStatus && m.meta.offerStatus !== "open" && (
            <p className="mt-2 text-xs font-semibold capitalize">Offer {m.meta.offerStatus}</p>
          )}
          {m.meta?.offerStatus === "open" && m.mine && <p className={`mt-2 text-xs ${muted}`}>Waiting for a reply</p>}
        </div>
      )}
      {m.text && <p className="whitespace-pre-wrap break-words">{m.text}</p>}
      <p className={`mt-1 text-right text-[10px] ${muted}`}>{fmtTime(m.createdAt)}</p>
    </div>
  );
}

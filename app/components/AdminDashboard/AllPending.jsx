"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useRealtimeEvent } from "@/app/context/RealtimeContext";

const KINDS = [
  ["all", "All"],
  ["babysitting", "Babysitters"],
  ["cleaning", "Cleaners"],
  ["cooking", "Cooks"],
  ["labourer", "Labourers"],
  ["builder", "Builders"],
  ["documents", "Documents"],
];
const KIND_LABEL = Object.fromEntries(KINDS);
const KIND_STYLE = {
  babysitting: "bg-pink-50 text-pink-700",
  cleaning: "bg-sky-50 text-sky-700",
  cooking: "bg-orange-50 text-orange-700",
  labourer: "bg-yellow-50 text-yellow-800",
  builder: "bg-violet-50 text-violet-700",
  documents: "bg-emerald-50 text-emerald-700",
};
const isLabour = (kind) => kind === "labourer" || kind === "builder";

const ago = (d) => {
  const mins = Math.floor((Date.now() - new Date(d).getTime()) / 60000);
  if (mins < 60) return `${Math.max(1, mins)} min ago`;
  if (mins < 1440) return `${Math.floor(mins / 60)} h ago`;
  return `${Math.floor(mins / 1440)} days ago`;
};

export default function AllPending({ counts, onChange }) {
  const [kind, setKind] = useState("all");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/pending?kind=${kind}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      setItems(data.items || []);
    } catch (err) {
      toast.error(err.message || "Could not load pending accounts");
    } finally {
      setLoading(false);
    }
  }, [kind]);

  useEffect(() => { load(); }, [load]);
  useRealtimeEvent("pending:update", load);

  const act = async (item, action) => {
    let reason = "";
    if (item.serviceId) {
      let reason = "";
      if (action === "reject") {
        const answer = window.prompt(`Reject ${item.name}'s ${KIND_LABEL[item.kind]} service? Reason (sent by email):`, "");
        if (answer === null) return;
        reason = answer;
      }
      setBusy(item._id);
      try {
        const res = await fetch("/api/admin/provider-services", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ providerId: item.providerId, serviceId: item.serviceId, action, reason }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message);
        toast.success(data.message);
        setItems((prev) => prev.filter((i) => i._id !== item._id));
        onChange?.();
      } catch (err) {
        toast.error(err.message || "Action failed");
      } finally {
        setBusy("");
      }
      return;
    }
    if (item.kind === "documents") {
      let note = "";
      if (action === "reject") {
        const answer = window.prompt("Why is this document not accepted? (shown to the worker)", "");
        if (answer === null) return;
        note = answer;
      }
      setBusy(item._id);
      try {
        const res = await fetch("/api/admin/labour", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "labourer", id: item.workerId, docId: item.docId, action: action === "approve" ? "verifyDoc" : "rejectDoc", note }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message);
        toast.success(data.message);
        setItems((prev) => prev.filter((i) => i._id !== item._id));
        onChange?.();
      } catch (err) {
        toast.error(err.message || "Action failed");
      } finally {
        setBusy("");
      }
      return;
    }
    if (action === "reject") {
      const msg = isLabour(item.kind)
        ? `Reject ${item.name}? Reason (sent by email):`
        : `Reject ${item.name}? Their application will be deleted. Type a note or press OK:`;
      const answer = window.prompt(msg, "");
      if (answer === null) return;
      reason = answer;
    }
    setBusy(item._id);
    try {
      const res = isLabour(item.kind)
        ? await fetch("/api/admin/labour", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type: item.kind, id: item._id, action, reason }),
          })
        : await fetch("/api/admin/babySitterApproval", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ babysitterId: item._id, action }),
          });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error);
      toast.success(action === "approve" ? `${item.name} approved` : `${item.name} rejected`);
      setItems((prev) => prev.filter((i) => i._id !== item._id));
      onChange?.();
    } catch (err) {
      toast.error(err.message || "Action failed");
    } finally {
      setBusy("");
    }
  };

  const by = counts?.byService || {};

  return (
    <div className="space-y-5">
      <div className="flex gap-2 overflow-x-auto pb-1">
        {KINDS.map(([key, label]) => {
          const n = key === "all" ? counts?.total || 0 : by[key] || 0;
          return (
            <button
              key={key}
              onClick={() => { setLoading(true); setKind(key); }}
              className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold ${kind === key ? "bg-emerald-700 text-white" : "border border-slate-200 bg-white text-slate-600"}`}
            >
              {label}
              <span className={`min-w-[20px] rounded-full px-1.5 text-[11px] leading-5 ${n > 0 ? "bg-red-600 text-white" : kind === key ? "bg-white/20" : "bg-slate-100 text-slate-500"}`}>{n}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <p className="rounded-xl bg-white p-6 text-slate-500">Loading…</p>
      ) : items.length === 0 ? (
        <p className="rounded-xl bg-white p-8 text-center text-slate-500">Nothing waiting for approval{kind !== "all" && ` in ${KIND_LABEL[kind]}`}. 🎉</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <article key={item._id} className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                {item.picture && item.picture !== "/default-avatar.png" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.picture} alt="" className="h-14 w-14 flex-shrink-0 rounded-full object-cover" loading="lazy" />
                ) : (
                  <span className="grid h-14 w-14 flex-shrink-0 place-items-center rounded-full bg-slate-100 font-semibold text-slate-500">{(item.name || "?")[0]}</span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${KIND_STYLE[item.kind] || "bg-slate-100 text-slate-600"}`}>{KIND_LABEL[item.kind] || item.kind}</span>
                    {item.addedService && <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold uppercase text-indigo-700">New service</span>}
                    <span className="text-xs text-slate-400">waiting {ago(item.createdAt)}</span>
                    {!item.isVerified && <span className="text-xs text-amber-600">· email not verified</span>}
                  </div>
                  <h3 className="mt-1 font-semibold text-slate-900">
                    {item.name}
                    {item.company && <span className="font-normal text-slate-500"> · {item.company}</span>}
                  </h3>
                  <p className="text-sm text-slate-600 break-all">{item.email} · {item.phone}</p>
                  {item.location && <p className="text-sm text-slate-600">{item.location}</p>}
                  {item.summary && <p className="mt-1 text-sm text-slate-600">{item.summary}</p>}
                  {item.about && <p className="mt-2 line-clamp-2 text-sm text-slate-500">{item.about}</p>}
                  {item.fileUrl && (
                    <a href={item.fileUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                      Open {item.mimeType === "application/pdf" ? "PDF" : "image"}: {item.fileName || "document"}
                    </a>
                  )}
                </div>
                <div className="flex gap-2 sm:flex-col">
                  <button disabled={busy === item._id} onClick={() => act(item, "approve")} className="flex-1 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{item.kind === "documents" ? "Verify" : "Approve"}</button>
                  <button disabled={busy === item._id} onClick={() => act(item, "reject")} className="flex-1 rounded-lg border border-rose-300 px-4 py-2 text-sm font-semibold text-rose-700 disabled:opacity-50">Reject</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      <p className="text-xs text-slate-400">Rejecting a babysitter, cleaner or cook deletes their application (same as the Approvals tab). Rejected builders and labourers keep their account with a reason.</p>
    </div>
  );
}

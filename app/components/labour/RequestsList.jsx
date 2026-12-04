"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Mail, Phone } from "lucide-react";
import { toast } from "sonner";
import Avatar from "./Avatar";
import { useRealtimeEvent } from "@/app/context/RealtimeContext";
import { cardClass, fmtDate, pound, STATUS_STYLES } from "./ui";

const TABS = ["pending", "accepted", "declined", "all"];

// role = "builder" (sent requests) or "labourer" (received requests)
export default function RequestsList({ role }) {
  const [requests, setRequests] = useState([]);
  const [tab, setTab] = useState(role === "labourer" ? "pending" : "all");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/labour/requests");
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      setRequests(data.requests || []);
    } catch (err) {
      toast.error(err.message || "Could not load requests");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useRealtimeEvent("requests:update", load);

  const act = async (id, action) => {
    setBusy(id);
    try {
      const res = await fetch(`/api/labour/requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      toast.success(data.message);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy("");
    }
  };

  const shown = tab === "all" ? requests : requests.filter((r) => r.status === tab);
  const count = (s) => requests.filter((r) => r.status === s).length;

  return (
    <div className="space-y-4">
      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium capitalize ${tab === t ? "bg-brandColor text-white" : "bg-white text-gray-600 border border-gray-200"}`}>
            {t}{t !== "all" && ` (${count(t)})`}
          </button>
        ))}
      </div>

      {loading ? (
        <p className={`${cardClass} text-gray-500`}>Loading…</p>
      ) : shown.length === 0 ? (
        <div className={`${cardClass} text-center text-gray-600`}>
          <p>No {tab === "all" ? "" : tab} requests.</p>
          {role === "builder" && <Link href="/labour" className="mt-2 inline-block text-sm font-semibold text-brandColor">Search labourers</Link>}
        </div>
      ) : (
        shown.map((r) => {
          const other = role === "builder" ? r.labourer : r.builder;
          const name = role === "builder" ? other?.fullName : other?.companyName || other?.fullName;
          return (
            <article key={r._id} className={cardClass}>
              <div className="flex flex-wrap items-start gap-3">
                {role === "builder" && <Avatar src={other?.picture} name={name} size={48} />}
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-gray-900">
                    {role === "builder" && other?._id ? <Link href={`/labourers/${other._id}`} className="hover:text-brandColor">{name}</Link> : name || "Account removed"}
                  </h3>
                  <p className="text-xs text-gray-500">
                    {role === "builder"
                      ? [other?.city, other?.dayRate && `${pound(other.dayRate)}/day`].filter(Boolean).join(" · ")
                      : [other?.trade, other?.city, other?.companyName && other?.fullName].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${STATUS_STYLES[r.status]}`}>{r.status}</span>
              </div>

              <div className="mt-3 space-y-1 text-sm text-gray-700">
                <p className="text-xs text-gray-500">Sent {fmtDate(r.createdAt)}{r.workDate && ` · Work date ${fmtDate(r.workDate)}`}{r.sitePostcode && ` · Site ${r.sitePostcode}`}</p>
                {r.message && <p className="whitespace-pre-wrap rounded-lg bg-gray-50 p-3">{r.message}</p>}
              </div>

              {r.status === "accepted" && (other?.phone || other?.email) && (
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  {other.phone && <a href={`tel:${other.phone}`} className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-900"><Phone className="h-4 w-4" />{other.phone}</a>}
                  {other.email && <a href={`mailto:${other.email}`} className="flex items-center gap-2 break-all rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-900"><Mail className="h-4 w-4" />{other.email}</a>}
                </div>
              )}

              {r.status === "pending" && role === "labourer" && (
                <div className="mt-4 flex gap-2">
                  <button disabled={busy === r._id} onClick={() => act(r._id, "accept")} className="flex-1 rounded-lg bg-brandColor px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 sm:flex-none">Accept & share contact</button>
                  <button disabled={busy === r._id} onClick={() => act(r._id, "decline")} className="flex-1 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 disabled:opacity-50 sm:flex-none">Decline</button>
                </div>
              )}
              {r.status === "pending" && role === "builder" && (
                <button disabled={busy === r._id} onClick={() => act(r._id, "cancel")} className="mt-3 text-sm font-medium text-gray-500 hover:text-rose-600">Cancel request</button>
              )}
            </article>
          );
        })
      )}
      {role === "labourer" && (
        <p className="text-xs text-gray-500">Accepting shares your phone and email with that builder only. Always agree pay, hours and site details before you start.</p>
      )}
    </div>
  );
}

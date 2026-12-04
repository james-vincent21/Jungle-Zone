"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

const TABS = [
  ["pending", "Pending approval"],
  ["labourers", "Labourers"],
  ["builders", "Builders"],
  ["reports", "Reports"],
];

const fmt = (d) => (d ? new Date(d).toLocaleDateString("en-GB") : "—");

export default function LabourAdmin() {
  const [tab, setTab] = useState("pending");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [data, setData] = useState({ items: [], reports: [], stats: null });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ type: tab });
      if (q.trim()) params.set("q", q.trim());
      if (status) params.set("status", status);
      const res = await fetch(`/api/admin/labour?${params}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setData((prev) => ({ ...prev, ...json }));
    } catch (err) {
      toast.error(err.message || "Could not load");
    } finally {
      setLoading(false);
    }
  }, [tab, q, status]);

  useEffect(() => { load(); }, [tab, status]); // eslint-disable-line react-hooks/exhaustive-deps

  const patch = async (body, confirmText) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(body.id);
    try {
      const res = await fetch("/api/admin/labour", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      toast.success(json.message);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy("");
    }
  };

  const approve = (type, item) => patch({ type, id: item._id, action: "approve" }, `Approve ${item.fullName}?`);
  const reject = (type, item) => {
    const reason = window.prompt(`Reject ${item.fullName}? Reason (sent to them by email):`, "");
    if (reason === null) return;
    patch({ type, id: item._id, action: "reject", reason });
  };
  const approvalBadge = (item) => {
    const st = item.approvalStatus || "pending";
    const cls = st === "approved" ? "bg-emerald-50 text-emerald-700" : st === "rejected" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800";
    return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{st}</span>;
  };

  const suspendToggle = (type, item) => {
    if (item.status === "suspended") return patch({ type, id: item._id, action: "unsuspend" });
    const reason = window.prompt(`Suspend ${item.fullName}? Reason (optional):`, "");
    if (reason === null) return;
    patch({ type, id: item._id, action: "suspend", reason });
  };

  const setSub = (item) => {
    const active = item.subscription?.status === "active";
    if (active) return patch({ type: "builder", id: item._id, action: "setSubscription", status: "none" }, "Remove this builder's subscription?");
    const expiresAt = window.prompt("Subscription end date (YYYY-MM-DD), blank for no end date:", "");
    if (expiresAt === null) return;
    patch({ type: "builder", id: item._id, action: "setSubscription", status: "active", expiresAt });
  };

  const s = data.stats;

  return (
    <div className="space-y-5">
      {s && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
          {[["Pending", s.pending], ["Labourers", s.labourers], ["Builders", s.builders], ["Requests", s.requests], ["Accepted", s.accepted], ["Open reports", s.openReports]].map(([k, v]) => (
            <div key={k} className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{k}</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">{v}</p>
            </div>
          ))}
        </div>
      )}
      {data.subscriptionRequired !== undefined && (
        <p className="text-xs text-slate-500">
          Builder subscription is <strong>{data.subscriptionRequired ? "ON" : "OFF"}</strong> (env LABOUR_BUILDER_SUBSCRIPTION_REQUIRED).
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {TABS.map(([key, label]) => (
          <button key={key} onClick={() => { setTab(key); setStatus(""); }} className={`rounded-lg px-4 py-2 text-sm font-semibold ${tab === key ? "bg-emerald-700 text-white" : "border border-slate-200 bg-white text-slate-600"}`}>{label}</button>
        ))}
        <div className="ml-auto flex w-full gap-2 sm:w-auto">
          {!["reports", "pending"].includes(tab) && (
            <form onSubmit={(e) => { e.preventDefault(); load(); }} className="flex flex-1 gap-2">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, city…" className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            </form>
          )}
          {tab !== "pending" && <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
            <option value="">All</option>
            {tab === "reports" ? (<><option value="open">Open</option><option value="reviewed">Reviewed</option><option value="actioned">Actioned</option></>) : (<><option value="pending">Pending approval</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="active">Active</option><option value="suspended">Suspended</option></>)}
          </select>}
        </div>
      </div>

      {loading ? (
        <p className="rounded-xl bg-white p-6 text-slate-500">Loading…</p>
      ) : tab === "pending" ? (
        (data.items || []).length ? (
          <div className="space-y-3">
            {data.items.map((item) => (
              <article key={item._id} className="rounded-xl border border-amber-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">{item.kind} · waiting since {fmt(item.createdAt)}</p>
                    <h3 className="mt-1 font-semibold text-slate-900">{item.fullName}{item.companyName && <span className="font-normal text-slate-500"> · {item.companyName}</span>}</h3>
                    <p className="text-sm text-slate-600">{item.email} · {item.phone}</p>
                    <p className="text-sm text-slate-600">{item.city} {item.postcode}</p>
                    {item.kind === "builder" ? (
                      <p className="mt-1 text-sm text-slate-600">Trade: {item.trade}</p>
                    ) : (
                      <p className="mt-1 text-sm text-slate-600">{[item.trade, item.dayRate != null && `£${item.dayRate}/day`, item.hourlyRate != null && `£${item.hourlyRate}/hr`].filter(Boolean).join(" · ")} · {item.experienceYears} yrs · {(item.skills || []).join(", ")}{item.cscs?.hasCard && ` · CSCS: ${item.cscs.cardType || "yes"} (self-declared)`}</p>
                    )}
                    {item.bio && <p className="mt-2 line-clamp-3 text-sm text-slate-500">{item.bio}</p>}
                    {!item.isVerified && <p className="mt-1 text-xs text-amber-600">Email not verified yet</p>}
                  </div>
                  <div className="flex gap-2">
                    <button disabled={busy === item._id} onClick={() => approve(item.kind, item)} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Approve</button>
                    <button disabled={busy === item._id} onClick={() => reject(item.kind, item)} className="rounded-lg border border-rose-300 px-4 py-2 text-sm font-semibold text-rose-700 disabled:opacity-50">Reject</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="rounded-xl bg-white p-6 text-slate-500">No accounts waiting for approval.</p>
        )
      ) : tab === "reports" ? (
        (data.reports || []).length ? (
          data.reports.map((r) => (
            <article key={r._id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-slate-900">{r.target?.companyName || r.target?.fullName || "Profile deleted"} <span className="text-xs font-normal text-slate-500">({r.targetType}{r.target?.status === "suspended" ? ", suspended" : ""})</span></h3>
                  <p className="text-sm text-slate-500">{r.reason} · by {r.reporterRole || "user"} {r.reporterEmail} · {fmt(r.createdAt)}</p>
                </div>
                <span className="h-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase text-slate-600">{r.status}</span>
              </div>
              {r.details && <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{r.details}</p>}
              {r.status === "open" && (
                <div className="mt-4 flex gap-2">
                  {r.targetType === "labourer" && r.target?._id && <a href={`/labourers/${r.target._id}`} target="_blank" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">View profile</a>}
                  <button disabled={busy === r._id} onClick={() => patch({ type: "report", id: r._id, action: "reviewed" })} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Mark reviewed</button>
                  <button disabled={busy === r._id} onClick={() => patch({ type: "report", id: r._id, action: "suspend" }, "Suspend this profile?")} className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white">Suspend profile</button>
                </div>
              )}
            </article>
          ))
        ) : (
          <p className="rounded-xl bg-white p-6 text-slate-500">No reports.</p>
        )
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">{tab === "builders" ? "Trade" : "Rate / skills"}</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data.items || []).map((item) => (
                <tr key={item._id} className="align-top">
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {tab === "labourers" ? <a href={`/labourers/${item._id}`} target="_blank" className="hover:underline">{item.fullName}</a> : item.fullName}
                    {item.companyName && <p className="text-xs text-slate-500">{item.companyName}</p>}
                    {!item.isVerified && <p className="text-xs text-amber-600">Email not verified</p>}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{item.email}<p className="text-xs">{item.phone}</p></td>
                  <td className="px-4 py-3 text-slate-600">
                    {tab === "builders" ? item.trade : <>{item.trade || "—"}<p className="text-xs">{[item.dayRate != null && `£${item.dayRate}/day`, item.hourlyRate != null && `£${item.hourlyRate}/hr`].filter(Boolean).join(" · ")}</p><p className="text-xs">{(item.skills || []).slice(0, 3).join(", ")}</p></>}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{item.city}<p className="text-xs">{item.postcode}</p></td>
                  <td className="px-4 py-3 text-slate-600">{fmt(item.createdAt)}</td>
                  <td className="px-4 py-3">
                    <div className="mb-1">{approvalBadge(item)}</div>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${item.status === "suspended" ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>{item.status}</span>
                    {tab === "builders" && <p className="mt-1 text-xs text-slate-500">Sub: {item.subscription?.status || "none"}{item.subscription?.expiresAt && ` → ${fmt(item.subscription.expiresAt)}`}</p>}
                  </td>
                  <td className="space-x-2 whitespace-nowrap px-4 py-3 text-right">
                    {item.approvalStatus !== "approved" && (
                      <button disabled={busy === item._id} onClick={() => approve(tab === "builders" ? "builder" : "labourer", item)} className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white">Approve</button>
                    )}
                    {item.approvalStatus === "pending" && (
                      <button disabled={busy === item._id} onClick={() => reject(tab === "builders" ? "builder" : "labourer", item)} className="rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-semibold text-rose-700">Reject</button>
                    )}
                    {tab === "builders" && (
                      <button disabled={busy === item._id} onClick={() => setSub(item)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700">
                        {item.subscription?.status === "active" ? "Remove sub" : "Give sub"}
                      </button>
                    )}
                    <button disabled={busy === item._id} onClick={() => suspendToggle(tab === "builders" ? "builder" : "labourer", item)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${item.status === "suspended" ? "bg-emerald-700 text-white" : "bg-rose-700 text-white"}`}>
                      {item.status === "suspended" ? "Reactivate" : "Suspend"}
                    </button>
                  </td>
                </tr>
              ))}
              {!data.items?.length && (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">No accounts found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

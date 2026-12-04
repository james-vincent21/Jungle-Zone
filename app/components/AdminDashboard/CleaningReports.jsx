"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

export default function CleaningReports() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState("");

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/provider-reports");
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load reports");
      setReports(result.reports || []);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadReports(); }, [loadReports]);

  const act = async (report, action) => {
    if (action === "remove" && !window.confirm(`Remove ${report.sitter?.companyName || report.sitter?.fullName || "this profile"} from public cleaning listings?`)) return;
    setUpdating(report._id);
    try {
      const response = await fetch("/api/admin/provider-reports", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reportId: report._id, action }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update report");
      toast.success(result.message);
      await loadReports();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setUpdating("");
    }
  };

  return <div className="space-y-4">
    <div><h2 className="text-xl font-semibold text-slate-900">Cleaning profile reports</h2><p className="mt-1 text-sm text-slate-500">Review client reports and remove profiles from public listings when needed.</p></div>
    {loading ? <p className="rounded-xl bg-white p-6 text-slate-500">Loading reports…</p> : reports.length ? reports.map((report) => <article key={report._id} className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap justify-between gap-2"><div><h3 className="font-semibold text-slate-900">{report.sitter?.companyName || report.sitter?.fullName || "Provider profile unavailable"}</h3><p className="text-sm text-slate-500">Reported by {report.parent?.fullName || "Client"} · {new Date(report.createdAt).toLocaleDateString("en-GB")}</p></div><span className="h-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase text-slate-600">{report.status || "open"}</span></div>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{report.report}</p>
      {report.status !== "actioned" && <div className="mt-4 flex flex-wrap gap-2"><button disabled={updating === report._id} onClick={() => act(report, "reviewed")} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">Mark reviewed</button><button disabled={updating === report._id} onClick={() => act(report, "remove")} className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Remove profile</button></div>}
    </article>) : <p className="rounded-xl bg-white p-6 text-slate-500">No profile reports.</p>}
  </div>;
}

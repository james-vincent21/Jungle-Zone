"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { FileText, Trash2, Upload } from "lucide-react";
import { useRealtimeEvent } from "@/app/context/RealtimeContext";
import { DOCUMENT_TYPES } from "@/app/lib/labour/constants";
import { cardClass, fmtDate, inputClass } from "./ui";

const STATUS = {
  pending: ["Waiting for admin check", "bg-amber-50 text-amber-800 border-amber-200"],
  verified: ["Verified by JungleZone", "bg-emerald-50 text-emerald-800 border-emerald-200"],
  rejected: ["Not accepted", "bg-rose-50 text-rose-800 border-rose-200"],
};

export default function DocumentsManager({ workerId }) {
  const [docs, setDocs] = useState([]);
  const [type, setType] = useState(DOCUMENT_TYPES[0]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/labour/me/documents", { cache: "no-store" });
    if (res.ok) setDocs((await res.json()).documents || []);
  }, []);
  useEffect(() => { load(); }, [load]);
  useRealtimeEvent("account:update", load);

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("type", type);
      fd.set("file", file);
      const res = await fetch("/api/labour/me/documents", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      setDocs(data.documents || []);
      toast.success(data.message);
    } catch (err) {
      toast.error(err.message || "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this document?")) return;
    const res = await fetch("/api/labour/me/documents", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    if (res.ok) setDocs((prev) => prev.filter((d) => d._id !== id));
  };

  return (
    <section className={cardClass}>
      <h2 className="font-poppins text-lg font-semibold">Documents & verification</h2>
      <p className="mt-1 text-sm text-gray-500">
        Upload your CSCS card, ID, insurance or certificates. A JungleZone admin checks each one — it shows as verified only after that check.
        Files are private: employers only see which documents are verified, never the file itself.
      </p>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <select className={`${inputClass} sm:w-72`} value={type} onChange={(e) => setType(e.target.value)}>
          {DOCUMENT_TYPES.map((t) => <option key={t}>{t}</option>)}
        </select>
        <label className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-brandColor px-4 py-2.5 text-sm font-semibold text-white ${busy ? "opacity-50" : ""}`}>
          <Upload className="h-4 w-4" />{busy ? "Uploading…" : "Upload file"}
          <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={upload} disabled={busy} />
        </label>
      </div>
      <p className="mt-1 text-xs text-gray-500">JPG, PNG, WEBP or PDF, up to 10 MB.</p>

      <ul className="mt-4 divide-y divide-gray-100 rounded-xl border border-gray-200">
        {docs.length === 0 && <li className="p-4 text-sm text-gray-500">No documents uploaded.</li>}
        {docs.map((d) => {
          const [label, cls] = STATUS[d.status] || STATUS.pending;
          return (
            <li key={d._id} className="flex flex-wrap items-center gap-3 p-3">
              <FileText className="h-5 w-5 text-gray-400" />
              <div className="min-w-0 flex-1">
                <a href={`/api/labour/documents/${workerId}/${d._id}`} target="_blank" rel="noopener noreferrer" className="block truncate text-sm font-medium text-gray-900 hover:text-brandColor">{d.type}</a>
                <p className="truncate text-xs text-gray-500">{d.fileName} · uploaded {fmtDate(d.uploadedAt)}</p>
                {d.status === "rejected" && d.adminNote && <p className="mt-0.5 text-xs text-rose-700">Reason: {d.adminNote}</p>}
              </div>
              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{label}</span>
              <button onClick={() => remove(d._id)} aria-label="Delete document" className="p-1 text-gray-400 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Briefcase, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import LabourerCard from "./LabourerCard";
import MessageWorkerButton from "@/app/components/messages/MessageWorkerButton";
import MessageWorkersModal from "@/app/components/messages/MessageWorkersModal";
import { cardClass } from "./ui";

const MAX_BULK = 20;

export default function BuilderShortlist() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(new Set());
  const [bulkMode, setBulkMode] = useState(null); // "text" | "job_offer" | null

  const load = useCallback(async () => {
    const res = await fetch("/api/labour/shortlist");
    const data = await res.json().catch(() => ({}));
    if (res.ok) setItems(data.labourers || []);
    else toast.error(data.message || "Could not load shortlist");
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const remove = async (labourerId) => {
    const res = await fetch("/api/labour/shortlist", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ labourerId }) });
    if (res.ok) {
      setItems((prev) => prev.filter((l) => l._id !== labourerId));
      setSelected((prev) => { const n = new Set(prev); n.delete(labourerId); return n; });
      toast.success("Removed from shortlist");
    }
  };

  const toggle = (id) =>
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else if (n.size >= MAX_BULK) toast.error(`You can message up to ${MAX_BULK} at once`);
      else n.add(id);
      return n;
    });

  const allSelected = items.length > 0 && items.slice(0, MAX_BULK).every((l) => selected.has(l._id));
  const recipients = items.filter((l) => selected.has(l._id)).map((l) => ({ _id: l._id, name: l.firstName }));

  if (loading) return <p className={`${cardClass} text-gray-500`}>Loading…</p>;
  if (!items.length) {
    return (
      <div className={`${cardClass} text-center text-gray-600`}>
        <p>Your shortlist is empty.</p>
        <Link href="/labour" className="mt-2 inline-block text-sm font-semibold text-brandColor">Search workers</Link>
      </div>
    );
  }

  return (
    <div className="pb-20">
      <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
        <label className="inline-flex items-center gap-2 font-medium text-gray-700">
          <input type="checkbox" className="h-4 w-4 accent-[#629d2f]" checked={allSelected}
            onChange={() => setSelected(allSelected ? new Set() : new Set(items.slice(0, MAX_BULK).map((l) => l._id)))} />
          Select all{items.length > MAX_BULK && ` (first ${MAX_BULK})`}
        </label>
        <span className="text-gray-500">Tick workers to send one job offer or message to all of them.</span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((l) => (
          <div key={l._id} className={`relative rounded-2xl ${selected.has(l._id) ? "ring-2 ring-brandColor" : ""}`}>
            <label className="absolute left-3 top-3 z-10 grid h-7 w-7 cursor-pointer place-items-center rounded-full bg-white shadow">
              <input type="checkbox" className="h-4 w-4 accent-[#629d2f]" checked={selected.has(l._id)} onChange={() => toggle(l._id)} aria-label={`Select ${l.firstName}`} />
            </label>
            {l.requestStatus && (
              <span className="absolute right-3 top-3 z-10 rounded-full bg-gray-900/80 px-2 py-0.5 text-[10px] font-semibold uppercase text-white">{l.requestStatus}</span>
            )}
            <LabourerCard
              labourer={l}
              action={
                <>
                  <MessageWorkerButton worker={{ _id: l._id, name: l.firstName }} />
                  <button onClick={() => remove(l._id)} className="rounded-lg border border-gray-300 px-3 text-xs font-medium text-gray-600 hover:text-rose-600">Remove</button>
                </>
              }
            />
          </div>
        ))}
      </div>

      {selected.size > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white/95 p-3 shadow-2xl backdrop-blur md:left-60">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-gray-800">{selected.size} selected</p>
            <div className="flex gap-2">
              <button onClick={() => setSelected(new Set())} className="rounded-lg px-3 py-2 text-sm text-gray-600">Clear</button>
              <button onClick={() => setBulkMode("text")} className="inline-flex items-center gap-1.5 rounded-lg border border-brandColor px-4 py-2 text-sm font-semibold text-brandColor">
                <MessageSquare className="h-4 w-4" /> Message
              </button>
              <button onClick={() => setBulkMode("job_offer")} className="inline-flex items-center gap-1.5 rounded-lg bg-brandColor px-4 py-2 text-sm font-semibold text-white">
                <Briefcase className="h-4 w-4" /> Send job offer
              </button>
            </div>
          </div>
        </div>
      )}

      {bulkMode && (
        <MessageWorkersModal
          recipients={recipients}
          initialMode={bulkMode}
          onClose={() => setBulkMode(null)}
          onSent={() => setSelected(new Set())}
        />
      )}
    </div>
  );
}

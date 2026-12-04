"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Trash2, Upload } from "lucide-react";
import { compressImageFile } from "@/app/lib/imageUtils";
import { cardClass } from "./ui";

export default function PortfolioManager() {
  const [photos, setPhotos] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/labour/me").then((r) => r.json()).then((d) => setPhotos(d.account?.portfolio || [])).catch(() => {});
  }, []);

  const upload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    setBusy(true);
    try {
      const fd = new FormData();
      for (const f of files.slice(0, 10)) {
        const small = await compressImageFile(f).catch(() => f);
        fd.append("photos", small, f.name);
      }
      const res = await fetch("/api/labour/me/portfolio", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      setPhotos(data.portfolio || []);
      toast.success(data.message);
    } catch (err) {
      toast.error(err.message || "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const call = async (method, body) => {
    const res = await fetch("/api/labour/me/portfolio", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json();
    res.ok ? toast.success(data.message) : toast.error(data.message);
    return res.ok;
  };

  return (
    <section className={cardClass}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-poppins text-lg font-semibold">Work portfolio</h2>
          <p className="text-sm text-gray-500">Photos of projects you&apos;ve worked on ({photos.length}/20).</p>
        </div>
        <label className={`inline-flex cursor-pointer items-center gap-2 rounded-lg bg-brandColor px-4 py-2.5 text-sm font-semibold text-white ${busy ? "opacity-50" : ""}`}>
          <Upload className="h-4 w-4" />{busy ? "Uploading…" : "Add photos"}
          <input type="file" accept="image/*" multiple className="hidden" onChange={upload} disabled={busy || photos.length >= 20} />
        </label>
      </div>
      {photos.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500">No photos yet. Profiles with work photos get more messages.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((p) => (
            <figure key={p._id} className="overflow-hidden rounded-xl border border-gray-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={p.caption || "Work photo"} loading="lazy" className="aspect-square w-full object-cover" />
              <figcaption className="flex items-center gap-1 p-2">
                <input
                  defaultValue={p.caption}
                  placeholder="Caption"
                  maxLength={200}
                  className="min-w-0 flex-1 rounded border border-transparent px-1 py-0.5 text-xs hover:border-gray-200 focus:border-brandColor focus:outline-none"
                  onBlur={(e) => e.target.value !== (p.caption || "") && call("PATCH", { id: p._id, caption: e.target.value })}
                />
                <button aria-label="Delete photo" onClick={async () => { if (window.confirm("Delete this photo?") && (await call("DELETE", { id: p._id }))) setPhotos((prev) => prev.filter((x) => x._id !== p._id)); }} className="p-1 text-gray-400 hover:text-rose-600">
                  <Trash2 className="h-4 w-4" />
                </button>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}

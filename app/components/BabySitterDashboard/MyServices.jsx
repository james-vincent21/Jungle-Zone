"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { getProviderCategoryOptions } from "@/app/lib/providerCategoryOptions";
import { useRealtimeEvent } from "@/app/context/RealtimeContext";
import { useAuth } from "@/app/context/AuthContext";

const LABEL = { babysitting: "Babysitting", cleaning: "Cleaning", cooking: "Cooking" };
const STATUS = {
  approved: ["Live", "bg-emerald-50 text-emerald-700 border-emerald-200"],
  pending: ["Waiting for approval", "bg-amber-50 text-amber-800 border-amber-200"],
  rejected: ["Not approved", "bg-rose-50 text-rose-700 border-rose-200"],
};
const input = "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-brandColor focus:ring-2 focus:ring-brandColor/20";
const blank = (category) => ({ category, hourlyRate: "", yearsOfExperience: "", description: "", skills: [], comfortableWith: [], preferences: [], declarations: [], companyName: "", teamSize: "", serviceRadiusMiles: "" });

function Checks({ title, options, value, onChange }) {
  if (!options?.length) return null;
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-gray-700">{title}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value.includes(o);
          return (
            <button key={o} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${on ? "border-brandColor bg-brandColor text-white" : "border-gray-300 text-gray-700"}`}>{o}</button>
          );
        })}
      </div>
    </fieldset>
  );
}

function ServiceForm({ initial, isNew, onCancel, onSaved }) {
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const options = getProviderCategoryOptions(form.category);
  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/babysitters/services", {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isNew ? form : { ...form, serviceId: form._id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      toast.success(data.message);
      onSaved(data);
    } catch (err) {
      toast.error(err.message || "Could not save");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-gray-200 bg-gray-50 p-4">
      <h3 className="font-semibold text-gray-900">{isNew ? `Add ${LABEL[form.category]}` : `Edit ${LABEL[form.category]}`}</h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="text-sm text-gray-700">Hourly rate (£){form.category !== "cleaning" && " *"}
          <input type="number" min="1" max="500" className={input} value={form.hourlyRate ?? ""} onChange={(e) => set("hourlyRate", e.target.value)} required={form.category !== "cleaning"} />
        </label>
        <label className="text-sm text-gray-700">Years of experience in this service
          <input type="number" min="0" max="60" className={input} value={form.yearsOfExperience ?? ""} onChange={(e) => set("yearsOfExperience", e.target.value)} />
        </label>
        {form.category === "cleaning" && (
          <>
            <label className="text-sm text-gray-700">Company name (optional)<input className={input} value={form.companyName || ""} onChange={(e) => set("companyName", e.target.value)} /></label>
            <label className="text-sm text-gray-700">Team size<input type="number" min="1" max="500" className={input} value={form.teamSize ?? ""} onChange={(e) => set("teamSize", e.target.value)} /></label>
            <label className="text-sm text-gray-700">Service radius (miles)<input type="number" min="0" max="200" className={input} value={form.serviceRadiusMiles ?? ""} onChange={(e) => set("serviceRadiusMiles", e.target.value)} /></label>
          </>
        )}
      </div>
      <label className="block text-sm text-gray-700">About this service *
        <textarea rows={3} maxLength={2000} className={input} value={form.description} onChange={(e) => set("description", e.target.value)} required minLength={10} />
      </label>
      <Checks title="Skills *" options={options.skills} value={form.skills || []} onChange={(v) => set("skills", v)} />
      <Checks title={options.comfortableWithLabel} options={options.comfortableWith} value={form.comfortableWith || []} onChange={(v) => set("comfortableWith", v)} />
      <Checks title="Preferences" options={options.preferences} value={form.preferences || []} onChange={(v) => set("preferences", v)} />
      {isNew && (
        <fieldset className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
          <legend className="px-1 text-sm font-semibold text-amber-900">Declarations</legend>
          {options.declarations.map((d) => (
            <label key={d.label} className="flex items-start gap-2 text-sm text-amber-950">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brandColor" checked={form.declarations.includes(d.label)}
                onChange={(e) => set("declarations", e.target.checked ? [...form.declarations, d.label] : form.declarations.filter((x) => x !== d.label))} />
              <span>{d.label}{d.required && <span className="text-rose-600"> *</span>}</span>
            </label>
          ))}
        </fieldset>
      )}
      <div className="flex gap-2">
        <button disabled={busy} className="rounded-lg bg-brandColor px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Saving…" : isNew ? "Submit for approval" : "Save"}</button>
        <button type="button" onClick={onCancel} className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700">Cancel</button>
      </div>
    </form>
  );
}

export default function MyServices() {
  const { refreshUser } = useAuth();
  const [data, setData] = useState(null);
  const [editing, setEditing] = useState(null); // { initial, isNew }

  const load = useCallback(async () => {
    const res = await fetch("/api/babysitters/services", { cache: "no-store" });
    if (res.ok) setData(await res.json());
  }, []);
  useEffect(() => {
    let alive = true;
    fetch("/api/babysitters/services", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => { if (alive && d) setData(d); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);
  // Admin approvals arrive as notifications; refresh the list when they do.
  useRealtimeEvent("notification", load);

  const remove = async (s) => {
    if (!window.confirm(`Stop offering ${LABEL[s.category]}? Clients will no longer find you for it.`)) return;
    const res = await fetch("/api/babysitters/services", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ serviceId: s._id }) });
    const out = await res.json();
    if (!res.ok) return toast.error(out.message);
    toast.success(out.message);
    setData(out);
    refreshUser?.();
  };

  if (!data) return <div className="p-6 text-gray-500">Loading…</div>;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 px-4 py-6 sm:px-6">
      <header>
        <h1 className="font-poppins text-2xl font-semibold text-gray-900">My services</h1>
        <p className="mt-1 text-sm text-gray-500">Offer more than one service from the same account and login. Each new service is checked by an admin before clients can find you for it.</p>
      </header>

      <ul className="space-y-3">
        <li className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-white p-4">
          <div className="flex-1">
            <p className="font-semibold text-gray-900">{LABEL[data.primary.category]} <span className="text-xs font-normal text-gray-500">(main service, edit in Profile)</span></p>
            {data.primary.hourlyRate && <p className="text-sm text-gray-500">£{data.primary.hourlyRate}/hr</p>}
          </div>
          <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS[data.primary.status][1]}`}>{STATUS[data.primary.status][0]}</span>
        </li>
        {data.additional.map((s) => (
          <li key={s._id} className="rounded-xl border border-gray-200 bg-white p-4">
            {editing?.initial?._id === s._id ? (
              <ServiceForm initial={{ ...s }} isNew={false} onCancel={() => setEditing(null)} onSaved={(d) => { setData(d); setEditing(null); refreshUser?.(); }} />
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-gray-900">{LABEL[s.category]}</p>
                  <p className="truncate text-sm text-gray-500">{[s.hourlyRate && `£${s.hourlyRate}/hr`, (s.skills || []).slice(0, 3).join(", ")].filter(Boolean).join(" · ")}</p>
                  {s.status === "rejected" && s.rejectionReason && <p className="mt-1 text-xs text-rose-700">Reason: {s.rejectionReason}. Edit and save to send it again.</p>}
                </div>
                <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS[s.status]?.[1] || ""}`}>{STATUS[s.status]?.[0] || s.status}</span>
                <button onClick={() => setEditing({ initial: s, isNew: false })} aria-label="Edit" className="p-1.5 text-gray-500 hover:text-brandColor"><Pencil className="h-4 w-4" /></button>
                <button onClick={() => remove(s)} aria-label="Remove" className="p-1.5 text-gray-500 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
              </div>
            )}
          </li>
        ))}
      </ul>

      {editing?.isNew ? (
        <ServiceForm initial={editing.initial} isNew onCancel={() => setEditing(null)} onSaved={(d) => { setData(d); setEditing(null); refreshUser?.(); }} />
      ) : !data.primaryApproved ? (
        <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">You can add more services after your main profile is approved.</p>
      ) : data.canAddCategories.length ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white p-4">
          <p className="mb-3 text-sm font-medium text-gray-700">Add another service</p>
          <div className="flex flex-wrap gap-2">
            {data.canAddCategories.map((c) => (
              <button key={c} onClick={() => setEditing({ initial: blank(c), isNew: true })} className="inline-flex items-center gap-1.5 rounded-lg border border-brandColor px-4 py-2 text-sm font-semibold text-brandColor hover:bg-brandColor/5">
                <Plus className="h-4 w-4" /> {LABEL[c]}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-sm text-gray-500">You offer or have applied for every available service.</p>
      )}
    </div>
  );
}

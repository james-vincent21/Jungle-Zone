"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { X } from "lucide-react";
import { compressImageFile } from "@/app/lib/imageUtils";
import { useAuth } from "@/app/context/AuthContext";
import Avatar from "./Avatar";
import { BuilderFields, Field, LabourerFields, LocationFields } from "./LabourFields";
import ExperienceEditor from "./ExperienceEditor";
import { btnPrimary, cardClass, fmtDate, inputClass, isoDay, todayIso } from "./ui";

const toForm = (a) => ({
  fullName: a.fullName || "",
  phone: a.phone || "",
  city: a.city || "",
  postcode: a.postcode || "",
  companyName: a.companyName || "",
  trade: a.trade || "",
  bio: a.bio || "",
  trade: a.trade || "",
  jobTitle: a.jobTitle || "",
  skills: a.skills || [],
  dayRate: a.dayRate ?? "",
  hourlyRate: a.hourlyRate ?? "",
  workingHours: a.workingHours || [],
  preferredLocations: a.preferredLocations || [],
  experience: (a.experience || []).map((e) => ({ _id: e._id, company: e.company, jobTitle: e.jobTitle, startDate: isoDay(e.startDate), endDate: isoDay(e.endDate), description: e.description || "" })),
  experienceYears: a.experienceYears ?? "",
  travelRadiusMiles: a.travelRadiusMiles ?? 10,
  availabilityStatus: a.availabilityStatus || "available",
  availableFrom: isoDay(a.availableFrom),
  workDays: a.workDays || [],
  unavailableDates: (a.unavailableDates || []).map(isoDay).filter((d) => d >= todayIso()),
  cscs: { hasCard: Boolean(a.cscs?.hasCard), cardType: a.cscs?.cardType || "", expiryDate: isoDay(a.cscs?.expiryDate) },
});

export default function ProfileEditor({ role }) {
  const isBuilder = role === "builder";
  const { refreshUser } = useAuth();
  const [account, setAccount] = useState(null);
  const [form, setForm] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState("");
  const [newDate, setNewDate] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/labour/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.account) {
          setAccount(d.account);
          setForm(toForm(d.account));
        }
      })
      .catch(() => toast.error("Could not load your profile"));
  }, []);

  if (!form) return <p className={`${cardClass} text-gray-500`}>Loading…</p>;

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fields = isBuilder
        ? ["fullName", "phone", "city", "postcode", "companyName", "trade"]
        : ["fullName", "phone", "city", "postcode", "trade", "jobTitle", "bio", "skills", "dayRate", "hourlyRate", "workingHours", "preferredLocations", "experience", "experienceYears", "travelRadiusMiles", "availabilityStatus", "availableFrom", "workDays", "unavailableDates", "cscs"];
      const data = Object.fromEntries(fields.map((k) => [k, form[k]]));
      const fd = new FormData();
      fd.set("data", JSON.stringify(data));
      if (photo) fd.set("photo", photo, photo.name || "photo.jpg");
      const res = await fetch("/api/labour/me", { method: "PATCH", body: fd });
      const out = await res.json();
      if (!res.ok) throw new Error(out.message);
      setAccount(out.account);
      setForm(toForm(out.account));
      setPhoto(null);
      toast.success(out.message);
      refreshUser?.();
    } catch (err) {
      toast.error(err.message || "Could not save");
    } finally {
      setSaving(false);
    }
  };

  const addDate = () => {
    if (!newDate || form.unavailableDates.includes(newDate)) return;
    set("unavailableDates", [...form.unavailableDates, newDate].sort());
    setNewDate("");
  };

  return (
    <form onSubmit={save} className="space-y-5">
      <section className={cardClass}>
        <h2 className="mb-4 font-poppins text-lg font-semibold">{isBuilder ? "Builder details" : "Your details"}</h2>
        {!isBuilder && (
          <div className="mb-4 flex items-center gap-4">
            <Avatar src={preview || account.picture} name={form.fullName} size={72} />
            <label className="cursor-pointer rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
              Change photo
              <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const small = await compressImageFile(f).catch(() => f);
                setPhoto(small);
                setPreview(URL.createObjectURL(small));
              }} />
            </label>
          </div>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Full name" required><input className={inputClass} value={form.fullName} onChange={(e) => set("fullName", e.target.value)} required /></Field>
          <Field label="Phone" required><input type="tel" className={inputClass} value={form.phone} onChange={(e) => set("phone", e.target.value)} required /></Field>
          <Field label="Email" hint="Contact support to change your email"><input className={`${inputClass} bg-gray-50`} value={account.email} disabled /></Field>
          {isBuilder && <BuilderFields value={form} onChange={set} />}
          <LocationFields value={form} onChange={set} />
        </div>
      </section>

      {!isBuilder && (
        <section className={cardClass}>
          <h2 className="mb-4 font-poppins text-lg font-semibold">Work profile & availability</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <LabourerFields value={form} onChange={set} showAvailabilityStatus />
            <Field label="Dates you can't work" hint="Builders searching for these dates won't see you" className="sm:col-span-2">
              <div className="flex gap-2">
                <input type="date" min={todayIso()} className={inputClass} value={newDate} onChange={(e) => setNewDate(e.target.value)} />
                <button type="button" onClick={addDate} className="rounded-lg border border-gray-300 px-4 text-sm font-medium">Add</button>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {form.unavailableDates.map((d) => (
                  <span key={d} className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1 text-xs">
                    {fmtDate(d)}
                    <button type="button" aria-label="Remove date" onClick={() => set("unavailableDates", form.unavailableDates.filter((x) => x !== d))}><X className="h-3 w-3" /></button>
                  </span>
                ))}
              </div>
            </Field>
          </div>
        </section>
      )}

      {!isBuilder && (
        <section className={cardClass}>
          <h2 className="mb-1 font-poppins text-lg font-semibold">Work experience</h2>
          <p className="mb-4 text-sm text-gray-500">Previous employers and jobs. Shown on your public profile.</p>
          <ExperienceEditor value={form.experience} onChange={(v) => set("experience", v)} />
        </section>
      )}

      <div className="sticky bottom-0 -mx-4 border-t border-gray-200 bg-gray-100/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
        <button disabled={saving} className={`${btnPrimary} w-full sm:w-auto`}>{saving ? "Saving…" : "Save changes"}</button>
      </div>
    </form>
  );
}

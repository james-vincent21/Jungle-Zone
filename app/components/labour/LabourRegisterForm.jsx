"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { compressImageFile } from "@/app/lib/imageUtils";
import LabourDisclaimer from "./LabourDisclaimer";
import Avatar from "./Avatar";
import { BuilderFields, Field, LabourerFields, LocationFields } from "./LabourFields";
import { btnPrimary, inputClass } from "./ui";

const initial = {
  fullName: "", email: "", phone: "", password: "", city: "", postcode: "",
  companyName: "", trade: "",
  trade: "", jobTitle: "", skills: [], dayRate: "", hourlyRate: "", experienceYears: "", travelRadiusMiles: "10",
  workingHours: [], preferredLocations: [], availableFrom: "", workDays: [], bio: "",
  cscs: { hasCard: false, cardType: "", expiryDate: "" },
};

export default function LabourRegisterForm({ role }) {
  const isBuilder = role === "builder";
  const [form, setForm] = useState(initial);
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState("");
  const [accept, setAccept] = useState(false);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState("form");
  const [otp, setOtp] = useState("");

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const onPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const small = await compressImageFile(file).catch(() => file);
    setPhoto(small);
    setPreview(URL.createObjectURL(small));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!accept) return toast.error("Please accept the introduction-only terms");
    if (!isBuilder && !form.skills.length) return toast.error("Add at least one skill or service");
    if (!isBuilder && !form.dayRate && !form.hourlyRate) return toast.error("Add an hourly or daily rate");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("role", role);
      fd.set("acceptDisclaimer", "true");
      const keys = isBuilder
        ? ["fullName", "email", "phone", "password", "city", "postcode", "companyName", "trade"]
        : ["fullName", "email", "phone", "password", "city", "postcode", "trade", "jobTitle", "dayRate", "hourlyRate", "experienceYears", "travelRadiusMiles", "availableFrom", "bio"];
      keys.forEach((k) => fd.set(k, form[k] ?? ""));
      if (!isBuilder) {
        form.skills.forEach((s) => fd.append("skills", s));
        form.workDays.forEach((d) => fd.append("workDays", String(d)));
        form.workingHours.forEach((h) => fd.append("workingHours", h));
        form.preferredLocations.forEach((l) => fd.append("preferredLocations", l));
        fd.set("cscsHasCard", String(Boolean(form.cscs.hasCard)));
        fd.set("cscsCardType", form.cscs.cardType || "");
        fd.set("cscsExpiry", form.cscs.expiryDate || "");
        if (photo) fd.set("photo", photo, photo.name || "photo.jpg");
      }
      const res = await fetch("/api/labour/register", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      toast.success(data.message);
      setStep("otp");
    } catch (err) {
      toast.error(err.message || "Registration failed");
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/labour/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.email, otp, role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      toast.success(data.message);
      setStep("done");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    const res = await fetch("/api/labour/resend-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: form.email, role }),
    });
    const data = await res.json();
    res.ok ? toast.success(data.message) : toast.error(data.message);
  };

  if (step === "otp") {
    return (
      <form onSubmit={verify} className="mx-auto max-w-md space-y-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="font-poppins text-xl font-semibold">Check your email</h2>
        <p className="text-sm text-gray-600">We sent a 6-digit code to <strong>{form.email}</strong>.</p>
        <input inputMode="numeric" maxLength={6} className={`${inputClass} text-center text-2xl tracking-[0.5em]`} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} autoFocus />
        <button disabled={busy || otp.length !== 6} className={`${btnPrimary} w-full`}>{busy ? "Checking…" : "Verify email"}</button>
        <button type="button" onClick={resend} className="w-full text-sm font-medium text-brandColor">Send a new code</button>
      </form>
    );
  }

  if (step === "done") {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-sm">
        <h2 className="font-poppins text-xl font-semibold">You&apos;re all set</h2>
        <p className="mt-2 text-sm text-gray-600">
          Your email is verified. An admin will review your account shortly. You can log in now, and{" "}
          {isBuilder ? "you can send contact requests once you are approved." : "your profile will appear in search once you are approved."}
        </p>
        <Link href="/login" className={`${btnPrimary} mt-5 w-full`}>Log in</Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <LabourDisclaimer showBuilderDuty={isBuilder} />

      <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="mb-4 font-poppins text-lg font-semibold">Your details</h2>
        {!isBuilder && (
          <div className="mb-4 flex items-center gap-4">
            <Avatar src={preview} name={form.fullName} size={72} />
            <label className="cursor-pointer rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
              {photo ? "Change photo" : "Add a photo"}
              <input type="file" accept="image/*" className="hidden" onChange={onPhoto} />
            </label>
          </div>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Full name" required>
            <input className={inputClass} value={form.fullName} onChange={(e) => set("fullName", e.target.value)} required autoComplete="name" />
          </Field>
          <Field label="Phone" required hint={isBuilder ? undefined : "Hidden until you accept a request"}>
            <input type="tel" className={inputClass} value={form.phone} onChange={(e) => set("phone", e.target.value)} required autoComplete="tel" />
          </Field>
          <Field label="Email" required hint={isBuilder ? undefined : "Hidden until you accept a request"}>
            <input type="email" className={inputClass} value={form.email} onChange={(e) => set("email", e.target.value)} required autoComplete="email" />
          </Field>
          <Field label="Password" required hint="At least 8 characters">
            <input type="password" minLength={8} className={inputClass} value={form.password} onChange={(e) => set("password", e.target.value)} required autoComplete="new-password" />
          </Field>
          {isBuilder && <BuilderFields value={form} onChange={set} />}
          <LocationFields value={form} onChange={set} />
        </div>
      </section>

      {!isBuilder && (
        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-1 font-poppins text-lg font-semibold">Work profile</h2>
          <p className="mb-4 text-sm text-gray-500">You can add work experience, portfolio photos and documents from your dashboard after signing up.</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <LabourerFields value={form} onChange={set} />
          </div>
        </section>
      )}

      <label className="flex items-start gap-3 rounded-xl bg-gray-50 p-4 text-sm text-gray-700">
        <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#629d2f]" />
        <span>
          I understand JungleZone only introduces builders and labourers and is not responsible for any hire.
          {isBuilder && " I am responsible for right to work, insurance and card checks."} I agree to the{" "}
          <Link href="/terms-conditions" className="font-medium text-brandColor underline">terms</Link> and{" "}
          <Link href="/privacy-policy" className="font-medium text-brandColor underline">privacy policy</Link>.
          {!isBuilder && " Listing is free. JungleZone never charges workers a fee to find work."}
        </span>
      </label>

      <button disabled={busy} className={`${btnPrimary} w-full py-3 text-base`}>{busy ? "Creating account…" : "Create account"}</button>
      <p className="text-center text-sm text-gray-600">Already registered? <Link href="/login" className="font-semibold text-brandColor">Log in</Link></p>
    </form>
  );
}

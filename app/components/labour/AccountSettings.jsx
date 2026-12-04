"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useAuth } from "@/app/context/AuthContext";
import LabourDisclaimer from "./LabourDisclaimer";
import { cardClass, fmtDate, inputClass } from "./ui";

export default function AccountSettings({ role }) {
  const { logout } = useAuth();
  const [account, setAccount] = useState(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/labour/me").then((r) => r.json()).then((d) => setAccount(d.account || null)).catch(() => {});
  }, []);

  const remove = async (e) => {
    e.preventDefault();
    if (!confirm) return toast.error("Please tick the box to confirm");
    setBusy(true);
    try {
      const res = await fetch("/api/labour/me", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      toast.success(data.message);
      await logout();
    } catch (err) {
      toast.error(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {role === "builder" && account && (
        <section className={cardClass}>
          <h2 className="font-poppins text-lg font-semibold">Subscription</h2>
          {account.subscriptionRequired ? (
            account.subscriptionActive ? (
              <p className="mt-2 text-sm text-emerald-700">Active{account.subscription?.expiresAt && ` until ${fmtDate(account.subscription.expiresAt)}`}.</p>
            ) : (
              <p className="mt-2 text-sm text-gray-700">You need a builder subscription to send contact requests. Searching and shortlisting stay free. <Link href="/contact" className="font-semibold text-brandColor">Contact us</Link> to subscribe.</p>
            )
          ) : (
            <p className="mt-2 text-sm text-gray-700">Labour search and contact requests are currently free for builders.</p>
          )}
        </section>
      )}

      <section className={cardClass}>
        <h2 className="mb-3 font-poppins text-lg font-semibold">How JungleZone works</h2>
        <LabourDisclaimer compact showBuilderDuty={role === "builder"} />
        <p className="mt-3 text-xs text-gray-500">
          Read our <Link href="/terms-conditions" className="underline">terms</Link>, <Link href="/privacy-policy" className="underline">privacy policy</Link> and <Link href="/cookies-policy" className="underline">cookie policy</Link>.
        </p>
      </section>

      {role === "labourer" && account && (
        <section className={cardClass}>
          <h2 className="font-poppins text-lg font-semibold">Profile visibility</h2>
          {account.profileStatus === "deactivated" ? (
            <p className="mt-1 text-sm text-gray-600">Your profile is <strong>deactivated</strong>. Employers can&apos;t find or message you. Your data is kept.</p>
          ) : (
            <p className="mt-1 text-sm text-gray-600">Deactivate to hide your profile from search and new messages without deleting anything. You can reactivate any time.</p>
          )}
          <button
            onClick={async () => {
              const next = account.profileStatus === "deactivated" ? "active" : "deactivated";
              const fd = new FormData();
              fd.set("data", JSON.stringify({ profileStatus: next }));
              const res = await fetch("/api/labour/me", { method: "PATCH", body: fd });
              const data = await res.json();
              if (!res.ok) return toast.error(data.message);
              setAccount(data.account);
              toast.success(next === "active" ? "Profile reactivated" : "Profile deactivated");
            }}
            className={`mt-4 rounded-lg px-4 py-2.5 text-sm font-semibold ${account.profileStatus === "deactivated" ? "bg-brandColor text-white" : "border border-gray-300 text-gray-700"}`}
          >
            {account.profileStatus === "deactivated" ? "Reactivate profile" : "Deactivate profile"}
          </button>
        </section>
      )}

      <section className="rounded-2xl border border-rose-200 bg-white p-5 shadow-sm">
        <h2 className="font-poppins text-lg font-semibold text-rose-700">Delete account</h2>
        <p className="mt-1 text-sm text-gray-600">
          This permanently deletes your account, profile{role === "builder" ? ", shortlist" : ""} and contact requests (UK GDPR right to erasure). It cannot be undone.
        </p>
        <form onSubmit={remove} className="mt-4 space-y-3">
          <input type="password" placeholder="Your password" className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} className="h-4 w-4 accent-rose-600" />
            I understand my data will be deleted permanently
          </label>
          <button disabled={busy} className="rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Deleting…" : "Delete my account"}</button>
        </form>
      </section>
    </div>
  );
}

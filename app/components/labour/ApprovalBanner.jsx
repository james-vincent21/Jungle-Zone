"use client";

import { useEffect, useState } from "react";
import { Clock, XCircle } from "lucide-react";
import { useRealtimeEvent } from "@/app/context/RealtimeContext";

// Shows a notice on builder/labourer dashboards until an admin approves the account.
export default function ApprovalBanner() {
  const [account, setAccount] = useState(null);

  const load = () =>
    fetch("/api/labour/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setAccount(d?.account || null))
      .catch(() => {});

  useEffect(() => { load(); }, []);
  useRealtimeEvent("account:update", load);

  if (!account || account.approvalStatus === "approved") return null;
  const isBuilder = account.role === "builder";

  if (account.approvalStatus === "rejected") {
    return (
      <div className="mb-5 flex gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
        <XCircle className="h-5 w-5 flex-shrink-0" />
        <div>
          <p className="font-semibold">Your account was not approved</p>
          {account.rejectionReason && <p className="mt-1">Reason: {account.rejectionReason}</p>}
          <p className="mt-1">Please update your profile or contact JungleZone support.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-5 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <Clock className="h-5 w-5 flex-shrink-0" />
      <div>
        <p className="font-semibold">You&apos;re logged in. Your account is waiting for admin approval.</p>
        <p className="mt-1">
          {isBuilder
            ? "You can search and shortlist labourers now. Sending contact requests unlocks once an admin approves your account."
            : "You can complete your profile now. It will appear in builder searches once an admin approves it."}
        </p>
      </div>
    </div>
  );
}

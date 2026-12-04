"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/app/context/AuthContext";
import { normalizeRole } from "@/app/lib/roleUtils";

// Loads the signed-in builder's shortlist and lets components toggle it.
export default function useBuilderShortlist() {
  const { user } = useAuth();
  const isBuilder = normalizeRole(user?.role) === "builder";
  const [ids, setIds] = useState(new Set());

  useEffect(() => {
    if (!isBuilder) return;
    fetch("/api/labour/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.account && setIds(new Set(d.account.shortlist || [])))
      .catch(() => {});
  }, [isBuilder]);

  const toggle = useCallback(
    async (labourerId) => {
      const has = ids.has(labourerId);
      const res = await fetch("/api/labour/shortlist", {
        method: has ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ labourerId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return toast.error(data.message || "Could not update shortlist");
      setIds((prev) => {
        const next = new Set(prev);
        has ? next.delete(labourerId) : next.add(labourerId);
        return next;
      });
      toast.success(data.message);
    },
    [ids],
  );

  return { isBuilder, shortlist: ids, toggle };
}

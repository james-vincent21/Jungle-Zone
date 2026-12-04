"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageSquare } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { normalizeRole } from "@/app/lib/roleUtils";
import MessageWorkersModal from "./MessageWorkersModal";

/** Small "Message" button for worker cards. Only employers/customers see it. */
export default function MessageWorkerButton({ worker, className = "" }) {
  const { user, isLoggedIn } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const role = normalizeRole(user?.role);
  const cls = `inline-flex items-center justify-center gap-1.5 rounded-lg border border-brandColor px-3 text-sm font-semibold text-brandColor hover:bg-brandColor/5 ${className}`;

  if (!isLoggedIn) {
    return (
      <Link href={`/login?redirect=${encodeURIComponent(pathname || "/labour")}`} className={cls} aria-label={`Log in to message ${worker.name}`}>
        <MessageSquare className="h-4 w-4" />
      </Link>
    );
  }
  if (!["builder", "parent"].includes(role)) return null;

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cls} aria-label={`Message ${worker.name}`}>
        <MessageSquare className="h-4 w-4" />
      </button>
      {open && <MessageWorkersModal recipients={[worker]} onClose={() => setOpen(false)} />}
    </>
  );
}

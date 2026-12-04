"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { useRealtimeEvent } from "@/app/context/RealtimeContext";

/** Envelope link to /messages with a red unread badge. */
export default function MessagesNavLink({ className = "", label = false, onClick }) {
  const { isLoggedIn } = useAuth();
  const [unread, setUnread] = useState(0);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/messages/unread", { cache: "no-store" });
      if (res.ok) setUnread((await res.json()).unread || 0);
    } catch {}
  }, []);

  useEffect(() => {
    if (!isLoggedIn) return undefined;
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, [isLoggedIn, load]);
  useRealtimeEvent("message:new", load);
  useRealtimeEvent("message:read", load);

  if (!isLoggedIn) return null;
  return (
    <Link href="/messages" onClick={onClick} aria-label={`Messages${unread ? `, ${unread} unread` : ""}`} className={`relative inline-flex items-center gap-2 ${className}`}>
      <span className="relative">
        <MessageSquare className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -right-2 -top-2 min-w-[18px] rounded-full bg-red-600 px-1 text-center text-[10px] font-bold leading-[18px] text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </span>
      {label && <span>Messages</span>}
    </Link>
  );
}

"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { toast } from "sonner";
import { useAuth } from "./AuthContext";

const RealtimeContext = createContext({ connected: false });

// Events from the server are re-broadcast as window events ("jz:<name>")
// so any component can react without holding the socket.
const FORWARDED = ["notification", "pending:update", "requests:update", "account:update", "message:new", "message:read"];

export function RealtimeProvider({ children }) {
  const { isLoggedIn, user } = useAuth();
  const [connected, setConnected] = useState(false);
  const socketRef = useRef(null);
  const identity = isLoggedIn ? `${user?.role}:${user?.email || user?.name}` : "";

  useEffect(() => {
    if (!identity) return undefined;
    const socket = io({ path: "/socket.io", withCredentials: true, reconnectionDelayMax: 10000 });
    socketRef.current = socket;

    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));
    socket.on("connect_error", () => setConnected(false));

    FORWARDED.forEach((name) =>
      socket.on(name, (payload) => window.dispatchEvent(new CustomEvent(`jz:${name}`, { detail: payload }))),
    );

    socket.on("notification", (n) => {
      // Don't toast a message for the conversation that is already open.
      if (n?.conversationId && window.__jzActiveConversation === n.conversationId) return;
      const show = n?.type === "success" ? toast.success : n?.type === "error" ? toast.error : toast.info;
      show(n?.title || "Notification", {
        description: n?.message || undefined,
        action: n?.link ? { label: "Open", onClick: () => (window.location.href = n.link) } : undefined,
        duration: 8000,
      });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [identity]);

  return <RealtimeContext.Provider value={{ connected }}>{children}</RealtimeContext.Provider>;
}

export const useRealtime = () => useContext(RealtimeContext);

/** Run `handler` whenever the server sends `name` (e.g. "pending:update"). */
export function useRealtimeEvent(name, handler) {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    const listener = (e) => ref.current?.(e.detail);
    window.addEventListener(`jz:${name}`, listener);
    return () => window.removeEventListener(`jz:${name}`, listener);
  }, [name]);
}

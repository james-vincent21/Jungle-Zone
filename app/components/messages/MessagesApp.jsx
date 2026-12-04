"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Ban, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/app/context/AuthContext";
import { useRealtimeEvent } from "@/app/context/RealtimeContext";
import MessageBubble from "./MessageBubble";
import MessageComposer from "./MessageComposer";

const Avatar = ({ src, name, size = 40 }) =>
  src && src !== "/default-avatar.png" ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" style={{ width: size, height: size }} className="flex-shrink-0 rounded-full object-cover" />
  ) : (
    <span style={{ width: size, height: size }} className="grid flex-shrink-0 place-items-center rounded-full bg-brandColor/15 text-sm font-semibold text-brandColor">
      {(name || "?")[0]}
    </span>
  );

const when = (d) => {
  if (!d) return "";
  const date = new Date(d);
  const today = new Date();
  return date.toDateString() === today.toDateString()
    ? date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
    : date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

/** Shared inbox used on /messages and inside dashboards. */
export default function MessagesApp({ initialConversationId = "", embedded = false }) {
  const { isLoggedIn, isLoading } = useAuth();
  const [list, setList] = useState([]);
  const [listLoaded, setListLoaded] = useState(false);
  const [activeId, setActiveId] = useState(initialConversationId);
  const [thread, setThread] = useState(null);
  const bottomRef = useRef(null);

  const loadList = useCallback(async () => {
    const res = await fetch("/api/messages", { cache: "no-store" });
    if (res.ok) setList((await res.json()).conversations || []);
    setListLoaded(true);
  }, []);

  const loadThread = useCallback(async (id) => {
    if (!id) return setThread(null);
    const res = await fetch(`/api/messages/${id}`, { cache: "no-store" });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.message || "Could not open conversation");
      return setActiveId("");
    }
    setThread(data);
    setList((prev) => prev.map((c) => (c._id === id ? { ...c, unread: 0 } : c)));
    window.dispatchEvent(new CustomEvent("jz:message:read"));
  }, []);

  useEffect(() => { if (isLoggedIn) loadList(); }, [isLoggedIn, loadList]);
  useEffect(() => {
    window.__jzActiveConversation = activeId || null;
    if (activeId) loadThread(activeId);
    if (!embedded && typeof window !== "undefined") {
      const url = activeId ? `/messages?c=${activeId}` : "/messages";
      window.history.replaceState(null, "", url);
    }
    return () => { window.__jzActiveConversation = null; };
  }, [activeId, loadThread, embedded]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ block: "end" }); }, [thread?.messages?.length]);

  useRealtimeEvent("message:new", (payload) => {
    loadList();
    if (payload?.conversationId && payload.conversationId === activeId) loadThread(activeId);
  });

  const send = async (input) => {
    const res = await fetch(`/api/messages/${activeId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.message || "Could not send");
      return false;
    }
    setThread((t) => ({ ...t, messages: [...t.messages, data.message] }));
    loadList();
    return true;
  };

  const patch = async (body) => {
    const res = await fetch(`/api/messages/${activeId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json();
    if (!res.ok) return toast.error(data.message);
    toast.success(data.message);
    loadThread(activeId);
    loadList();
  };

  if (!isLoading && !isLoggedIn) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center">
        <p className="text-gray-700">Please log in to see your messages.</p>
        <Link href="/login?redirect=/messages" className="mt-4 inline-block rounded-lg bg-brandColor px-5 py-2.5 text-sm font-semibold text-white">Log in</Link>
      </div>
    );
  }

  const conv = thread?.conversation;
  const height = embedded ? "h-[calc(100dvh-170px)]" : "h-[calc(100dvh-140px)] lg:h-[calc(100dvh-190px)]";

  return (
    <div className={`flex overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm ${height} min-h-[420px]`}>
      {/* Conversation list */}
      <aside className={`${activeId ? "hidden md:flex" : "flex"} w-full flex-col border-r border-gray-200 md:w-80`}>
        <div className="border-b border-gray-200 px-4 py-3">
          <h2 className="font-poppins text-lg font-semibold text-gray-900">Messages</h2>
        </div>
        <div className="flex-1 overflow-y-auto">
          {!listLoaded ? (
            <p className="p-4 text-sm text-gray-500">Loading…</p>
          ) : list.length === 0 ? (
            <div className="p-6 text-center text-sm text-gray-500">
              <MessageSquare className="mx-auto mb-2 h-8 w-8 text-gray-300" />
              No conversations yet.
              <p className="mt-1">Open a worker&apos;s profile and press &ldquo;Send message&rdquo;.</p>
              <Link href="/labour" className="mt-3 inline-block font-semibold text-brandColor">Find workers</Link>
            </div>
          ) : (
            list.map((c) => (
              <button key={c._id} onClick={() => setActiveId(c._id)}
                className={`flex w-full items-center gap-3 border-b border-gray-100 px-4 py-3 text-left hover:bg-gray-50 ${activeId === c._id ? "bg-brandColor/5" : ""}`}>
                <Avatar src={c.other.picture} name={c.other.name} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className={`truncate text-sm ${c.unread ? "font-bold text-gray-900" : "font-semibold text-gray-800"}`}>{c.other.name}</p>
                    <span className="flex-shrink-0 text-[11px] text-gray-400">{when(c.lastMessage?.at)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <p className={`truncate text-xs ${c.unread ? "text-gray-800" : "text-gray-500"}`}>{c.lastMessage?.text}</p>
                    {c.unread > 0 && <span className="min-w-[18px] rounded-full bg-red-600 px-1.5 text-center text-[10px] font-bold leading-[18px] text-white">{c.unread}</span>}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </aside>

      {/* Thread */}
      <section className={`${activeId ? "flex" : "hidden md:flex"} min-w-0 flex-1 flex-col`}>
        {!activeId || !conv ? (
          <div className="m-auto p-6 text-center text-sm text-gray-500">{activeId ? "Loading…" : "Choose a conversation"}</div>
        ) : (
          <>
            <header className="flex items-center gap-3 border-b border-gray-200 px-3 py-2.5 sm:px-4">
              <button onClick={() => setActiveId("")} className="rounded-lg p-1.5 text-gray-600 md:hidden" aria-label="Back"><ArrowLeft className="h-5 w-5" /></button>
              <Avatar src={conv.other.picture} name={conv.other.name} size={36} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-gray-900">
                  {conv.other.profileUrl ? <Link href={conv.other.profileUrl} className="hover:text-brandColor">{conv.other.name}</Link> : conv.other.name}
                </p>
                <p className="truncate text-xs text-gray-500">{conv.other.subtitle}</p>
              </div>
              <button onClick={() => patch({ action: conv.blockedByMe ? "unblock" : "block" })} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-gray-500 hover:text-rose-600">
                <Ban className="h-3.5 w-3.5" />{conv.blockedByMe ? "Unblock" : "Block"}
              </button>
            </header>

            <div className="flex-1 space-y-2 overflow-y-auto bg-gray-50 px-3 py-4 sm:px-5">
              <p className="mx-auto mb-3 max-w-md rounded-lg bg-amber-50 px-3 py-2 text-center text-[11px] leading-4 text-amber-900">
                JungleZone only introduces users. Check right to work, insurance and qualifications yourself. Never send money in advance.
              </p>
              {thread.messages.map((m) => (
                <MessageBubble key={m._id} m={m} onRespondOffer={(messageId, response) => patch({ action: "respondOffer", messageId, response })} />
              ))}
              <div ref={bottomRef} />
            </div>

            <div className="border-t border-gray-200 p-3">
              {conv.blocked ? (
                <p className="text-center text-sm text-gray-500">{conv.blockedByMe ? "You blocked this conversation." : "You can't reply to this conversation."}</p>
              ) : (
                <MessageComposer onSend={send} allowOffers={conv.other.role === "labourer"} />
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

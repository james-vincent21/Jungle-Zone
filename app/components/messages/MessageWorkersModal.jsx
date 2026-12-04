"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { X } from "lucide-react";
import { toast } from "sonner";
import MessageComposer from "./MessageComposer";

/**
 * Compose a message, availability question or job offer to one worker or
 * several at once. Each worker always gets their own private conversation.
 * recipients: [{ _id, name }]
 */
export default function MessageWorkersModal({ recipients = [], onClose, onSent, initialMode = "text" }) {
  const router = useRouter();
  const many = recipients.length > 1;

  const send = async (input) => {
    const res = many
      ? await fetch("/api/messages/bulk", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ toIds: recipients.map((r) => r._id), ...input }),
        })
      : await fetch("/api/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ toRole: "labourer", toId: recipients[0]._id, ...input }),
        });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.message || "Could not send");
      return false;
    }
    if (many) {
      const failed = (data.results || []).filter((r) => !r.ok);
      toast.success(data.message, {
        description: failed.length ? failed.map((f) => `${recipients.find((r) => r._id === f.toId)?.name || "Worker"}: ${f.message}`).join("\n") : undefined,
        action: { label: "Open inbox", onClick: () => router.push("/messages") },
      });
      onSent?.(data);
      onClose();
    } else {
      toast.success("Message sent");
      onSent?.(data);
      onClose();
      router.push(`/messages?c=${data.conversationId}`);
    }
    return true;
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-end justify-center bg-black/40 sm:items-center sm:p-4" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="w-full max-w-lg rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h3 className="font-poppins text-lg font-semibold">
              {many ? `Message ${recipients.length} workers` : `Message ${recipients[0]?.name || "worker"}`}
            </h3>
            {many && (
              <p className="mt-1 text-xs text-gray-500">
                {recipients.map((r) => r.name).join(", ")}. Each person gets it privately in their own chat and can reply or answer the job offer separately.
              </p>
            )}
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-gray-500"><X className="h-5 w-5" /></button>
        </div>
        <MessageComposer onSend={send} autoFocus initialMode={initialMode} submitLabel={many ? `Send to ${recipients.length}` : "Send"} />
        <p className="mt-3 text-[11px] text-gray-400">Phone numbers and emails stay private. Read our <Link href="/terms-conditions" className="underline">terms</Link>.</p>
      </div>
    </div>
  );
}

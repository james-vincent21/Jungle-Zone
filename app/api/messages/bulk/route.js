import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import { getAuthenticatedUser } from "@/middleware/auth";
import { loadParticipant } from "@/app/lib/messaging";
import { countNewConversationsToday, parseMessageInput, sendToRecipient } from "@/app/lib/messagingService";
import { isValidObjectId } from "@/app/lib/labour/search";

export const dynamic = "force-dynamic";
const MAX_RECIPIENTS = 20;

// Send the same message / job offer to several workers: { toIds: [...], kind, text, meta }
// Each worker gets their own private conversation — nobody sees the other recipients.
export async function POST(req) {
  try {
    const user = await getAuthenticatedUser();
    if (!user?.id) return NextResponse.json({ message: "Please log in" }, { status: 401 });
    if (!["builder", "parent", "admin"].includes(user.role)) {
      return NextResponse.json({ message: "Only employers and customers can message workers" }, { status: 403 });
    }

    const body = await req.json();
    const toIds = Array.from(new Set([].concat(body.toIds || []).map(String))).filter(isValidObjectId);
    if (!toIds.length) return NextResponse.json({ message: "Choose at least one worker" }, { status: 400 });
    if (toIds.length > MAX_RECIPIENTS) return NextResponse.json({ message: `You can send to up to ${MAX_RECIPIENTS} workers at once` }, { status: 400 });

    const input = parseMessageInput(body);
    if (input.error) return NextResponse.json({ message: input.error }, { status: 400 });

    await connectDB();
    const senderDoc = await loadParticipant(user.role, user.id);
    if (!senderDoc || senderDoc.status === "suspended") return NextResponse.json({ message: "Your account cannot send messages" }, { status: 403 });

    const newToday = await countNewConversationsToday(user);
    const results = [];
    for (const toId of toIds) {
      // Each recipient gets a fresh copy so job offers can be answered separately.
      const r = await sendToRecipient({ user, senderDoc, toRole: "labourer", toId, input: { ...input, meta: { ...input.meta } }, newToday });
      results.push({ toId, ...r });
    }
    const sent = results.filter((r) => r.ok).length;
    return NextResponse.json(
      {
        message: sent === toIds.length ? `Sent to ${sent} worker${sent === 1 ? "" : "s"}` : `Sent to ${sent} of ${toIds.length}. Some could not be messaged.`,
        sent,
        results: results.map(({ toId, ok, message, conversationId }) => ({ toId, ok, message, conversationId })),
      },
      { status: sent ? 201 : 400 },
    );
  } catch (error) {
    console.error("[messages/bulk]", error);
    return NextResponse.json({ message: "Could not send the messages" }, { status: 500 });
  }
}

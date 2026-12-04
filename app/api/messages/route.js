import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import { getAuthenticatedUser } from "@/middleware/auth";
import Conversation from "@/models/conversationSchema";
import { loadParticipant, MESSAGING_ROLES } from "@/app/lib/messaging";
import { countNewConversationsToday, parseMessageInput, sendToRecipient, summariseConversation, viewerKeyOf } from "@/app/lib/messagingService";

export const dynamic = "force-dynamic";

// List my conversations.
export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user?.id) return NextResponse.json({ message: "Please log in" }, { status: 401 });
  await connectDB();
  const me = viewerKeyOf(user);
  const conversations = await Conversation.find({ keys: me, "lastMessage.at": { $ne: null } })
    .sort({ "lastMessage.at": -1 })
    .limit(100);
  const items = await Promise.all(conversations.map((c) => summariseConversation(c, me)));
  return NextResponse.json({ conversations: items, me });
}

// Start (or continue) a conversation with someone: { toRole, toId, kind, text, meta }
export async function POST(req) {
  try {
    const user = await getAuthenticatedUser();
    if (!user?.id) return NextResponse.json({ message: "Please log in to send a message" }, { status: 401 });
    const body = await req.json();
    if (!MESSAGING_ROLES.includes(body.toRole)) return NextResponse.json({ message: "Invalid recipient" }, { status: 400 });

    const input = parseMessageInput(body);
    if (input.error) return NextResponse.json({ message: input.error }, { status: 400 });

    await connectDB();
    const senderDoc = await loadParticipant(user.role, user.id);
    if (!senderDoc || senderDoc.status === "suspended") return NextResponse.json({ message: "Your account cannot send messages" }, { status: 403 });

    const result = await sendToRecipient({
      user, senderDoc, toRole: body.toRole, toId: body.toId, input, newToday: await countNewConversationsToday(user),
    });
    if (!result.ok) return NextResponse.json({ message: result.message }, { status: result.status });
    return NextResponse.json({ message: "Message sent", conversationId: result.conversationId }, { status: 201 });
  } catch (error) {
    if (error?.code === 11000) return NextResponse.json({ message: "Please try again" }, { status: 409 });
    console.error("[messages POST]", error);
    return NextResponse.json({ message: "Could not send the message" }, { status: 500 });
  }
}

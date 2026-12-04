import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import { getAuthenticatedUser } from "@/middleware/auth";
import Conversation from "@/models/conversationSchema";
import Message from "@/models/messageSchema";
import { describeParticipant, loadParticipant } from "@/app/lib/messaging";
import { deliverMessage, parseMessageInput, summariseConversation, viewerKeyOf } from "@/app/lib/messagingService";
import { isValidObjectId } from "@/app/lib/labour/search";
import { signalUser } from "@/app/lib/realtime";

export const dynamic = "force-dynamic";

const loadMine = async (id) => {
  const user = await getAuthenticatedUser();
  if (!user?.id) return { error: NextResponse.json({ message: "Please log in" }, { status: 401 }) };
  if (!isValidObjectId(id)) return { error: NextResponse.json({ message: "Not found" }, { status: 404 }) };
  await connectDB();
  const me = viewerKeyOf(user);
  const conversation = await Conversation.findOne({ _id: id, keys: me });
  if (!conversation) return { error: NextResponse.json({ message: "Not found" }, { status: 404 }) };
  return { user, me, conversation };
};

// Messages in a conversation (newest 200). Marks them read for me.
export async function GET(req, { params }) {
  const { id } = await params;
  const { error, me, conversation } = await loadMine(id);
  if (error) return error;
  const before = new URL(req.url).searchParams.get("before");
  const query = { conversation: conversation._id, ...(before && { createdAt: { $lt: new Date(before) } }) };
  const messages = (await Message.find(query).sort({ createdAt: -1 }).limit(200).lean()).reverse();

  if (conversation.unread?.get(me)) {
    conversation.unread.set(me, 0);
    conversation.markModified("unread");
    await conversation.save();
    signalUser(me.split(":")[1], "message:read", { conversationId: id });
  }
  return NextResponse.json({
    conversation: await summariseConversation(conversation, me),
    messages: messages.map((m) => ({ ...m, _id: String(m._id), mine: m.senderKey === me })),
  });
}

// Reply in a conversation.
export async function POST(req, { params }) {
  const { id } = await params;
  const { error, user, me, conversation } = await loadMine(id);
  if (error) return error;
  if (conversation.blockedBy?.length) return NextResponse.json({ message: "This conversation is blocked" }, { status: 403 });

  const recent = await Message.countDocuments({ senderKey: me, createdAt: { $gte: new Date(Date.now() - 60000) } });
  if (recent >= 20) return NextResponse.json({ message: "You're sending messages too quickly" }, { status: 429 });

  const input = parseMessageInput(await req.json());
  if (input.error) return NextResponse.json({ message: input.error }, { status: 400 });

  const senderDoc = await loadParticipant(user.role, user.id);
  if (!senderDoc || senderDoc.status === "suspended") return NextResponse.json({ message: "Your account cannot send messages" }, { status: 403 });
  const message = await deliverMessage({ conversation, senderKey: me, senderName: describeParticipant(user.role, senderDoc).name, input });
  return NextResponse.json({ message: { ...message.toObject(), _id: String(message._id), mine: true } }, { status: 201 });
}

// { action: "block" | "unblock" } or { action: "respondOffer", messageId, response: "accepted" | "declined" }
export async function PATCH(req, { params }) {
  const { id } = await params;
  const { error, me, conversation } = await loadMine(id);
  if (error) return error;
  const body = await req.json();
  const otherId = conversation.keys.find((k) => k !== me).split(":")[1];

  if (body.action === "block" || body.action === "unblock") {
    const set = new Set(conversation.blockedBy || []);
    body.action === "block" ? set.add(me) : set.delete(me);
    conversation.blockedBy = [...set];
    await conversation.save();
    signalUser(otherId, "message:new", { conversationId: id });
    return NextResponse.json({ message: body.action === "block" ? "Conversation blocked" : "Conversation unblocked" });
  }

  if (body.action === "respondOffer" && ["accepted", "declined"].includes(body.response) && isValidObjectId(body.messageId)) {
    // Only the person who received the offer can answer it.
    const result = await Message.updateOne(
      { _id: body.messageId, conversation: conversation._id, kind: "job_offer", senderKey: { $ne: me }, "meta.offerStatus": "open" },
      { $set: { "meta.offerStatus": body.response } },
    );
    if (!result.modifiedCount) return NextResponse.json({ message: "Offer not found or already answered" }, { status: 400 });
    signalUser(otherId, "message:new", { conversationId: id });
    return NextResponse.json({ message: body.response === "accepted" ? "Offer accepted" : "Offer declined" });
  }

  return NextResponse.json({ message: "Invalid action" }, { status: 400 });
}

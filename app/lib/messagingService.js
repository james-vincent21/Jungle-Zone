import Conversation from "@/models/conversationSchema";
import Message from "@/models/messageSchema";
import { sendEmail } from "@/app/lib/mailer";
import { canStartConversation, describeParticipant, isReachable, keyOf, loadContact, loadParticipant, pairKeyOf, parseKey } from "@/app/lib/messaging";
import { notifyUser, signalUser } from "@/app/lib/realtime";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://junglezone.uk").replace(/\/$/, "");
const esc = (v = "") => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const KIND_PREVIEW = { job_offer: "💼 Job offer", availability: "📅 Availability question" };

/** Validates and normalises a message payload from the client. */
export function parseMessageInput(body = {}) {
  const kind = ["text", "availability", "job_offer"].includes(body.kind) ? body.kind : "text";
  const text = String(body.text || "").trim().slice(0, 2000);
  const m = body.meta || {};
  const day = (v) => (v && /^\d{4}-\d{2}-\d{2}/.test(v) ? new Date(`${String(v).slice(0, 10)}T00:00:00Z`) : null);
  const meta = {
    title: String(m.title || "").trim().slice(0, 140),
    date: day(m.date),
    endDate: day(m.endDate),
    rate: m.rate === "" || m.rate == null ? null : Math.max(0, Number(m.rate) || 0),
    rateType: ["daily", "hourly", "fixed"].includes(m.rateType) ? m.rateType : "",
    location: String(m.location || "").trim().slice(0, 120),
    offerStatus: kind === "job_offer" ? "open" : "",
  };
  if (kind === "text" && !text) return { error: "Write a message" };
  if (kind === "job_offer" && !meta.title) return { error: "Give the job a title" };
  if (kind === "availability" && !meta.date) return { error: "Choose a date to ask about" };
  return { kind, text, meta };
}

/** Saves a message, updates the conversation and notifies the other person. */
export async function deliverMessage({ conversation, senderKey, senderName, input }) {
  const message = await Message.create({ conversation: conversation._id, senderKey, ...input });
  const other = conversation.keys.find((k) => k !== senderKey);
  const previousUnread = conversation.unread?.get(other) || 0;

  conversation.lastMessage = { text: input.text || KIND_PREVIEW[input.kind] || "", senderKey, at: message.createdAt };
  conversation.unread.set(other, previousUnread + 1);
  conversation.markModified("unread");
  await conversation.save();

  const { role, id } = parseKey(other);
  const preview = input.kind === "text" ? input.text.slice(0, 120) : `${KIND_PREVIEW[input.kind]}${input.meta.title ? `: ${input.meta.title}` : ""}`;
  notifyUser(id, {
    title: `New message from ${senderName}`,
    message: preview,
    link: `/messages?c=${conversation._id}`,
    conversationId: String(conversation._id),
  });
  signalUser(id, "message:new", { conversationId: String(conversation._id) });
  signalUser(parseKey(senderKey).id, "message:new", { conversationId: String(conversation._id) });

  // Email only when this is the first unread message, so people aren't spammed.
  if (previousUnread === 0) {
    const contact = await loadContact(role, id);
    if (contact?.email) {
      sendEmail({
        to: contact.email,
        subject: `New message from ${senderName} on JungleZone`,
        html: `<div style="font-family:Segoe UI,Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#334155">
          <h2 style="color:#0f172a">You have a new message</h2>
          <p><strong>${esc(senderName)}</strong> sent you a message:</p>
          <p style="background:#f8fafc;border-radius:10px;padding:12px">${esc(preview)}</p>
          <p><a href="${SITE_URL}/messages?c=${conversation._id}" style="background:#629d2f;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:600">Reply on JungleZone</a></p>
          <p style="font-size:12px;color:#94a3b8">For your safety, keep conversations on JungleZone until you have checked who you are dealing with.</p></div>`,
      }).catch((e) => console.error("[messages] email failed:", e?.message));
    }
  }
  return message;
}

/** Shapes a conversation for the list view from the viewer's point of view. */
export async function summariseConversation(conv, viewerKey) {
  const otherKey = conv.keys.find((k) => k !== viewerKey);
  const { role, id } = parseKey(otherKey);
  const doc = await loadParticipant(role, id);
  return {
    _id: String(conv._id),
    other: { key: otherKey, role, id, ...describeParticipant(role, doc) },
    lastMessage: conv.lastMessage,
    unread: (conv.unread instanceof Map ? conv.unread.get(viewerKey) : conv.unread?.[viewerKey]) || 0,
    blocked: (conv.blockedBy || []).length > 0,
    blockedByMe: (conv.blockedBy || []).includes(viewerKey),
    updatedAt: conv.updatedAt,
  };
}

export const viewerKeyOf = (user) => keyOf(user.role, user.id);

const NEW_CONVERSATIONS_PER_DAY = 40;

/**
 * Sends a message from `user` to (toRole, toId), creating the conversation if
 * needed. Shared by single and bulk sending so the same rules always apply.
 * Returns { ok, conversationId } or { ok: false, status, message }.
 */
export async function sendToRecipient({ user, senderDoc, toRole, toId, input, newToday }) {
  const me = viewerKeyOf(user);
  const recipientDoc = await loadParticipant(toRole, toId);
  const them = recipientDoc ? keyOf(toRole, recipientDoc._id) : null;
  if (!recipientDoc || them === me) return { ok: false, status: 404, message: "Recipient not found" };

  let conversation = await Conversation.findOne({ pairKey: pairKeyOf(me, them) });
  if (conversation?.blockedBy?.length) return { ok: false, status: 403, message: "This conversation is blocked" };

  if (!conversation) {
    if (!canStartConversation(user, { role: toRole, doc: recipientDoc }) || !isReachable(toRole, recipientDoc)) {
      return { ok: false, status: 403, message: "You can't message this account" };
    }
    if (newToday.count >= NEW_CONVERSATIONS_PER_DAY) {
      return { ok: false, status: 429, message: "You've started a lot of conversations today. Try again tomorrow." };
    }
    conversation = await Conversation.create({
      participants: [{ id: user.id, role: user.role }, { id: recipientDoc._id, role: toRole }],
      keys: [me, them],
      pairKey: pairKeyOf(me, them),
      context: { type: toRole, id: recipientDoc._id },
      startedBy: me,
      unread: {},
    });
    newToday.count += 1;
  }

  await deliverMessage({ conversation, senderKey: me, senderName: describeParticipant(user.role, senderDoc).name, input });
  return { ok: true, conversationId: String(conversation._id) };
}

export const countNewConversationsToday = async (user) => ({
  count: await Conversation.countDocuments({ startedBy: viewerKeyOf(user), createdAt: { $gte: new Date(Date.now() - 86400000) } }),
});

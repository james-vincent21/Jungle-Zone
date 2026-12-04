import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import { getAuthenticatedUser } from "@/middleware/auth";
import Conversation from "@/models/conversationSchema";
import { keyOf } from "@/app/lib/messaging";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user?.id) return NextResponse.json({ unread: 0 });
  await connectDB();
  const me = keyOf(user.role, user.id);
  const convs = await Conversation.find({ keys: me }).select("unread").lean();
  const unread = convs.reduce((sum, c) => sum + (c.unread?.[me] || 0), 0);
  return NextResponse.json({ unread });
}

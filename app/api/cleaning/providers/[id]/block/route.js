import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import BabySitterRegistration from "@/models/BabySitterRegistrationSchema";
import Parent from "@/models/parentSchema";
import { getAuthenticatedUser } from "@/middleware/auth";

async function getClient(req, context) {
  const auth = await getAuthenticatedUser();
  if (!auth?.id || auth.role !== "parent") return { response: NextResponse.json({ error: "Log in as a client to manage blocked providers" }, { status: 401 }) };
  const { id } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(id)) return { response: NextResponse.json({ error: "Invalid provider" }, { status: 400 }) };
  await connectDB();
  const provider = await BabySitterRegistration.findOne({ _id: id, $or: [{ serviceCategory: "cleaning" }, { additionalServices: { $elemMatch: { category: "cleaning", status: "approved" } } }] }).select("_id");
  if (!provider) return { response: NextResponse.json({ error: "Provider not found" }, { status: 404 }) };
  const client = await Parent.findById(auth.id);
  if (!client) return { response: NextResponse.json({ error: "Client account not found" }, { status: 404 }) };
  return { client, id };
}

export async function POST(req, context) {
  try {
    const result = await getClient(req, context);
    if (result.response) return result.response;
    await Parent.updateOne({ _id: result.client._id }, { $addToSet: { blockedProviders: result.id } });
    return NextResponse.json({ message: "Provider blocked" });
  } catch (error) {
    return NextResponse.json({ error: error.message || "Could not block provider" }, { status: 500 });
  }
}

export async function DELETE(req, context) {
  try {
    const result = await getClient(req, context);
    if (result.response) return result.response;
    await Parent.updateOne({ _id: result.client._id }, { $pull: { blockedProviders: result.id } });
    return NextResponse.json({ message: "Provider unblocked" });
  } catch (error) {
    return NextResponse.json({ error: error.message || "Could not unblock provider" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import Labourer from "@/models/labourerSchema";
import { getLabourSession } from "@/app/lib/labour/access";
import { saveProfilePhoto } from "@/app/lib/imageUpload";
import { isValidObjectId } from "@/app/lib/labour/search";

export const runtime = "nodejs";
const MAX_PHOTOS = 20;
const MAX_BYTES = 5 * 1024 * 1024;

const workerOnly = async () => {
  const { user, account } = await getLabourSession();
  return account && user.role === "labourer" ? account : null;
};

// Upload one or more portfolio photos (field "photos", optional "caption").
export async function POST(req) {
  const account = await workerOnly();
  if (!account) return NextResponse.json({ message: "Workers only" }, { status: 401 });
  const form = await req.formData();
  const files = form.getAll("photos").filter((f) => f && typeof f === "object" && f.size > 0);
  const caption = String(form.get("caption") || "").slice(0, 200);
  if (!files.length) return NextResponse.json({ message: "Choose at least one photo" }, { status: 400 });
  if ((account.portfolio?.length || 0) + files.length > MAX_PHOTOS) {
    return NextResponse.json({ message: `You can have up to ${MAX_PHOTOS} portfolio photos` }, { status: 400 });
  }
  for (const f of files) {
    if (!String(f.type).startsWith("image/") || f.size > MAX_BYTES) {
      return NextResponse.json({ message: "Photos must be images under 5 MB" }, { status: 400 });
    }
  }
  const added = [];
  for (const f of files) {
    const url = await saveProfilePhoto({ buffer: Buffer.from(await f.arrayBuffer()), originalname: f.name || "work.jpg" }, "labour/portfolio");
    if (url && url !== "/default-avatar.png") added.push({ url, caption });
  }
  await Labourer.updateOne({ _id: account._id }, { $push: { portfolio: { $each: added } } });
  const fresh = await Labourer.findById(account._id).select("portfolio").lean();
  return NextResponse.json({ message: `${added.length} photo(s) added`, portfolio: fresh.portfolio });
}

export async function PATCH(req) {
  const account = await workerOnly();
  if (!account) return NextResponse.json({ message: "Workers only" }, { status: 401 });
  const { id, caption } = await req.json();
  if (!isValidObjectId(id)) return NextResponse.json({ message: "Invalid photo" }, { status: 400 });
  await Labourer.updateOne({ _id: account._id, "portfolio._id": id }, { $set: { "portfolio.$.caption": String(caption || "").slice(0, 200) } });
  return NextResponse.json({ message: "Caption saved" });
}

export async function DELETE(req) {
  const account = await workerOnly();
  if (!account) return NextResponse.json({ message: "Workers only" }, { status: 401 });
  const { id } = await req.json();
  if (!isValidObjectId(id)) return NextResponse.json({ message: "Invalid photo" }, { status: 400 });
  await Labourer.updateOne({ _id: account._id }, { $pull: { portfolio: { _id: id } } });
  return NextResponse.json({ message: "Photo removed" });
}

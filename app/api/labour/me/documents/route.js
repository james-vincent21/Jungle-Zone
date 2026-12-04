import { NextResponse } from "next/server";
import Labourer from "@/models/labourerSchema";
import { getLabourSession } from "@/app/lib/labour/access";
import { savePrivateFile } from "@/app/lib/imageUpload";
import { DOCUMENT_TYPES } from "@/app/lib/labour/constants";
import { isValidObjectId } from "@/app/lib/labour/search";
import { notifyAdminsPending } from "@/app/lib/realtime";

export const runtime = "nodejs";
const MAX_DOCS = 10;
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

const workerOnly = async () => {
  const { user, account } = await getLabourSession();
  return account && user.role === "labourer" ? account : null;
};

const publicDocs = (docs = []) =>
  docs.map((d) => ({
    _id: String(d._id),
    type: d.type,
    fileName: d.fileName,
    status: d.status,
    adminNote: d.adminNote,
    uploadedAt: d.uploadedAt,
    reviewedAt: d.reviewedAt,
  }));

export async function GET() {
  const account = await workerOnly();
  if (!account) return NextResponse.json({ message: "Workers only" }, { status: 401 });
  return NextResponse.json({ documents: publicDocs(account.documents) });
}

// Upload a document for admin verification. It always starts as "pending".
export async function POST(req) {
  const account = await workerOnly();
  if (!account) return NextResponse.json({ message: "Workers only" }, { status: 401 });
  const form = await req.formData();
  const file = form.get("file");
  const type = String(form.get("type") || "");
  if (!DOCUMENT_TYPES.includes(type)) return NextResponse.json({ message: "Choose a document type" }, { status: 400 });
  if (!file || typeof file !== "object" || !file.size) return NextResponse.json({ message: "Choose a file" }, { status: 400 });
  if (!ALLOWED.includes(file.type) || file.size > MAX_BYTES) {
    return NextResponse.json({ message: "Upload a JPG, PNG, WEBP or PDF under 10 MB" }, { status: 400 });
  }
  if ((account.documents?.length || 0) >= MAX_DOCS) {
    return NextResponse.json({ message: `You can upload up to ${MAX_DOCS} documents` }, { status: 400 });
  }

  const saved = await savePrivateFile(
    { buffer: Buffer.from(await file.arrayBuffer()), originalname: file.name || "document" },
    `labour-docs/${account._id}`,
  );
  if (!saved) return NextResponse.json({ message: "Upload failed. Please try again." }, { status: 500 });

  await Labourer.updateOne(
    { _id: account._id },
    { $push: { documents: { type, fileName: String(file.name || "").slice(0, 120), mimeType: file.type, status: "pending", ...saved } } },
  );
  notifyAdminsPending({ title: "New document to verify", message: `${account.fullName} · ${type}`, link: "/dashboard/admin?tab=pending" });

  const fresh = await Labourer.findById(account._id).select("documents").lean();
  return NextResponse.json({ message: "Uploaded. An admin will check it — it is not shown as verified until then.", documents: publicDocs(fresh.documents) });
}

export async function DELETE(req) {
  const account = await workerOnly();
  if (!account) return NextResponse.json({ message: "Workers only" }, { status: 401 });
  const { id } = await req.json();
  if (!isValidObjectId(id)) return NextResponse.json({ message: "Invalid document" }, { status: 400 });
  await Labourer.updateOne({ _id: account._id }, { $pull: { documents: { _id: id } } });
  notifyAdminsPending();
  return NextResponse.json({ message: "Document removed" });
}

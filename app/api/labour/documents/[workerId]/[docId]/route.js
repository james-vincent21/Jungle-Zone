import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import Labourer from "@/models/labourerSchema";
import { getAuthenticatedUser } from "@/middleware/auth";
import { readPrivateFile } from "@/app/lib/imageUpload";
import { isValidObjectId } from "@/app/lib/labour/search";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Streams a private document to its owner or an admin only.
export async function GET(_req, { params }) {
  const { workerId, docId } = await params;
  if (!isValidObjectId(workerId) || !isValidObjectId(docId)) return new NextResponse("Not found", { status: 404 });
  const user = await getAuthenticatedUser();
  const allowed = user && (user.role === "admin" || (user.role === "labourer" && String(user.id) === workerId));
  if (!allowed) return new NextResponse("Forbidden", { status: 403 });

  await connectDB();
  const worker = await Labourer.findById(workerId).select("documents").lean();
  const doc = worker?.documents?.find((d) => String(d._id) === docId);
  if (!doc) return new NextResponse("Not found", { status: 404 });

  const buffer = await readPrivateFile(doc);
  if (!buffer) return new NextResponse("File unavailable", { status: 404 });
  return new NextResponse(buffer, {
    headers: {
      "Content-Type": doc.mimeType || "application/octet-stream",
      "Content-Disposition": `inline; filename="${(doc.fileName || "document").replace(/[^\w.\- ]/g, "_")}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

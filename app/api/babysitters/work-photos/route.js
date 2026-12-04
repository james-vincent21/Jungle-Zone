import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import { getAuthenticatedUser } from "@/middleware/auth";
import { runMiddleware } from "@/middleware/multerMiddleware";
import { upload } from "@/app/lib/multer";
import { saveProfilePhoto } from "@/app/lib/imageUpload";
import BabySitterRegistration from "@/models/BabySitterRegistrationSchema";

export const runtime = "nodejs";

export async function POST(req) {
  try {
    const user = await getAuthenticatedUser();
    if (!user || !user.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const contentType = req.headers.get("content-type") || "";
    const buffer = Buffer.from(await req.arrayBuffer());

    const mockReq = Object.assign(
      new (require("stream").Readable)(),
      {
        headers: { "content-type": contentType, "content-length": buffer.length, "upload-type": "sitter" },
        method: "POST",
      }
    );
    mockReq.push(buffer);
    mockReq.push(null);

    const mockRes = {};
    await runMiddleware(mockReq, mockRes, upload.single("photo"));

    if (!mockReq.file) {
      return NextResponse.json({ message: "No file uploaded" }, { status: 400 });
    }

    await connectDB();

    const photoUrl = await saveProfilePhoto(mockReq.file, "babySitterWebsite/workPhotos");

    const updated = await BabySitterRegistration.findByIdAndUpdate(
      user.id,
      { $push: { workPhotos: photoUrl } },
      { new: true }
    ).select("workPhotos");

    return NextResponse.json({
      success: true,
      message: "Work photo uploaded successfully",
      photoUrl,
      workPhotos: updated.workPhotos,
    });
  } catch (err) {
    console.error("[work-photos POST error]:", err);
    return NextResponse.json({ message: err.message || "Failed to upload photo" }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    const user = await getAuthenticatedUser();
    if (!user || !user.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { photoUrl } = await req.json();
    if (!photoUrl) {
      return NextResponse.json({ message: "photoUrl is required" }, { status: 400 });
    }

    await connectDB();

    const updated = await BabySitterRegistration.findByIdAndUpdate(
      user.id,
      { $pull: { workPhotos: photoUrl } },
      { new: true }
    ).select("workPhotos");

    return NextResponse.json({
      success: true,
      message: "Work photo removed",
      workPhotos: updated.workPhotos,
    });
  } catch (err) {
    console.error("[work-photos DELETE error]:", err);
    return NextResponse.json({ message: err.message || "Failed to delete photo" }, { status: 500 });
  }
}

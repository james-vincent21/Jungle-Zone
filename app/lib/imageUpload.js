import { v2 as cloudinary } from "cloudinary";
import { Readable } from "stream";
import fs from "fs";
import path from "path";
import { v4 as uuidv4 } from "uuid";

// Reads CLOUDINARY_URL from the environment automatically.
cloudinary.config();

export const isCloudinaryConfigured = () => Boolean(process.env.CLOUDINARY_URL);

/**
 * Saves an uploaded profile photo and returns a URL/path safe to store.
 * - If CLOUDINARY_URL is set: uploads to Cloudinary and returns a secure URL
 *   (persists across serverless invocations — required on Netlify).
 * - Otherwise: falls back to writing the file to the local disk (works in dev
 *   where the filesystem is writable; on a read-only FS it degrades to a
 *   default avatar so the record is still created).
 */
export async function saveProfilePhoto(file, folder) {
  if (!file || !file.buffer) return "/default-avatar.png";

  if (isCloudinaryConfigured()) {
    try {
      const result = await new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          { folder: `junglezone/${folder}`, resource_type: "image" },
          (error, res) => (error ? reject(error) : resolve(res))
        );
        Readable.from(file.buffer).pipe(uploadStream);
      });
      return result.secure_url;
    } catch (err) {
      console.error("[imageUpload] Cloudinary upload failed:", err.message);
    }
  }

  // Local-disk fallback (dev / writable filesystem).
  try {
    const ext = path.extname(file.originalname || ".jpg");
    const filename = `${uuidv4()}${ext}`;
    const dir = path.join(process.cwd(), "profilePicture", folder);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, filename), file.buffer);
    return `/api/profilePicture/${folder}/${filename}`;
  } catch (err) {
    console.error("[imageUpload] Local image save failed:", err.message);
    return "/default-avatar.png";
  }
}

/**
 * Stores a private document (image or PDF). Returns { storage, location } or
 * null. The location is never served publicly — documents are streamed only
 * to the owner or an admin through an authenticated API route.
 */
export async function savePrivateFile(file, folder) {
  if (!file || !file.buffer) return null;

  if (isCloudinaryConfigured()) {
    try {
      const result = await new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          { folder: `junglezone/private/${folder}`, resource_type: "auto", use_filename: false },
          (error, res) => (error ? reject(error) : resolve(res))
        );
        Readable.from(file.buffer).pipe(uploadStream);
      });
      return { storage: "cloudinary", location: result.secure_url };
    } catch (err) {
      console.error("[imageUpload] Cloudinary private upload failed:", err.message);
    }
  }

  try {
    const ext = path.extname(file.originalname || "").toLowerCase().replace(/[^.a-z0-9]/g, "") || ".bin";
    const relative = path.join(folder, `${uuidv4()}${ext}`);
    const dir = path.join(process.cwd(), "privateUploads", folder);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(process.cwd(), "privateUploads", relative), file.buffer);
    return { storage: "local", location: relative };
  } catch (err) {
    console.error("[imageUpload] Local private save failed:", err.message);
    return null;
  }
}

/** Reads a private document back as a Buffer (for the authenticated download route). */
export async function readPrivateFile({ storage, location }) {
  if (storage === "cloudinary") {
    const res = await fetch(location);
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  }
  const base = path.join(process.cwd(), "privateUploads");
  const full = path.normalize(path.join(base, location));
  if (!full.startsWith(base + path.sep) || !fs.existsSync(full)) return null;
  return fs.readFileSync(full);
}

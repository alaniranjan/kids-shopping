import { randomBytes } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { isAdmin, json } from "@/lib/server/auth";
import { DATA_DIR } from "@/lib/server/db";

export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");

// Detect the real image type from the file's first bytes, not from its name.
function imageType(b: Buffer) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") return "webp";
  return null;
}

// Upload a product photo (JPG, PNG or WebP, up to 5 MB). Returns its address to save on the product.
export async function POST(req: Request) {
  if (!(await isAdmin())) return json({ error: "Admin login required." }, 401);
  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) return json({ error: "Choose an image file." }, 400);
  if (file.size > 5 * 1024 * 1024) return json({ error: "Image is too large (max 5 MB)." }, 400);
  const buf = Buffer.from(await file.arrayBuffer());
  const ext = imageType(buf);
  if (!ext) return json({ error: "Only JPG, PNG or WebP images are allowed." }, 400);
  const name = `${Date.now().toString(36)}-${randomBytes(6).toString("hex")}.${ext}`;
  // On Vercel, photos go to Vercel Blob storage (the server's disk is not kept).
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import("@vercel/blob");
    const blob = await put(`products/${name}`, buf, { access: "public", contentType: ext === "jpg" ? "image/jpeg" : `image/${ext}`, addRandomSuffix: false });
    return json({ url: blob.url }, 201);
  }
  if (process.env.VERCEL) return json({ error: "Photo uploads need Vercel Blob storage: add a Blob store to this project in Vercel → Storage." }, 500);
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.writeFile(path.join(UPLOAD_DIR, name), buf);
  return json({ url: `/uploads/${name}` }, 201);
}

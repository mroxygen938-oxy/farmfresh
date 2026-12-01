import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

export type StorageProviderType = "local" | "cloudinary" | "s3";

export interface UploadResult {
  url: string;
  provider: StorageProviderType;
  mimeType: string;
  size: number;
  filename: string;
}

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
]);

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export function getStorageProvider(): StorageProviderType {
  const configured = process.env.STORAGE_PROVIDER?.toLowerCase();
  if (configured === "cloudinary" && process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY) {
    return "cloudinary";
  }
  if (configured === "s3" && process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID) {
    return "s3";
  }
  return "local";
}

export function validateUploadFile(file: { type: string; size: number; name: string }) {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error("Unsupported file format. Allowed: JPG, PNG, WEBP, GIF, PDF.");
  }
  if (file.size <= 0 || file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error("File size must be between 1 byte and 10 MB.");
  }
}

export async function uploadAsset(
  file: File,
  folder: "products" | "farms" | "documents" | "avatars" | "delivery-proof" | "banners"
): Promise<UploadResult> {
  validateUploadFile({ type: file.type, size: file.size, name: file.name });

  const provider = getStorageProvider();
  const ext = path.extname(file.name) || (file.type === "application/pdf" ? ".pdf" : ".jpg");
  const safeName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  if (provider === "cloudinary") {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME!;
    const apiKey = process.env.CLOUDINARY_API_KEY!;
    const apiSecret = process.env.CLOUDINARY_API_SECRET!;
    const timestamp = Math.floor(Date.now() / 1000);
    const uploadFolder = `farmfresh/${folder}`;
    const signatureString = `folder=${uploadFolder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash("sha1").update(signatureString).digest("hex");

    const form = new FormData();
    form.append("file", new Blob([buffer], { type: file.type }), safeName);
    form.append("api_key", apiKey);
    form.append("timestamp", String(timestamp));
    form.append("folder", uploadFolder);
    form.append("signature", signature);

    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`, {
      method: "POST",
      body: form,
    });
    if (!res.ok) {
      throw new Error("Cloudinary upload failed");
    }
    const data = (await res.json()) as { secure_url: string };
    return {
      url: data.secure_url,
      provider: "cloudinary",
      mimeType: file.type,
      size: file.size,
      filename: safeName,
    };
  }

  // Default: Local filesystem storage under public/uploads/<folder>/
  const baseDir = path.join(/*turbopackIgnore: true*/ process.cwd(), process.env.LOCAL_UPLOAD_DIR || "public/uploads", folder);
  await fs.mkdir(baseDir, { recursive: true });
  const targetPath = path.join(baseDir, safeName);
  await fs.writeFile(targetPath, buffer);

  return {
    url: `/uploads/${folder}/${safeName}`,
    provider: provider === "s3" ? "s3" : "local",
    mimeType: file.type,
    size: file.size,
    filename: safeName,
  };
}

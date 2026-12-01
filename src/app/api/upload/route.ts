import { NextRequest, NextResponse } from "next/server";
import { uploadAsset } from "@/lib/storage/provider";
import { getSessionUser } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    const formData = await req.formData();
    const file = formData.get("file");
    const folder = (formData.get("folder") as string) || "products";

    // Allow onboarding document uploads during registration or require auth for other folders
    const allowedFolders = ["products", "farms", "documents", "avatars", "delivery-proof", "banners"] as const;
    const safeFolder = allowedFolders.includes(folder as (typeof allowedFolders)[number])
      ? (folder as (typeof allowedFolders)[number])
      : "products";

    if (!user && safeFolder !== "documents" && safeFolder !== "farms") {
      return NextResponse.json({ error: "Authentication required to upload files" }, { status: 401 });
    }

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const uploaded = await uploadAsset(file, safeFolder);
    return NextResponse.json(uploaded, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

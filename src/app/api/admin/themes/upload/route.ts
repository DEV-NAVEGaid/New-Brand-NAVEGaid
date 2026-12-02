import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { recordAudit, requireAdmin } from "@/lib/utils/adminSession";
import { putPrivate } from "@/lib/firebase/storage";
import { cleanupUploadedImages } from "@/lib/themes/store";
import { THEME_IMAGE_ROUTE, THEME_IMAGE_TYPES, themeImageStoragePath } from "@/lib/themes/images";
import { createLogger } from "@/lib/monitoring/logger";

export const dynamic = "force-dynamic";

const logger = createLogger({ module: "admin-theme-upload" });

// Vercel caps request bodies at 4.5 MB, so uploads go just under it.
const MAX_BYTES = 4 * 1024 * 1024;

// The browser measures the image before uploading; the theme schema needs both sides.
const dimension = z.coerce.number().int().positive().max(20_000);

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const width = dimension.safeParse(form?.get("width"));
  const height = dimension.safeParse(form?.get("height"));

  if (!(file instanceof File) || !width.success || !height.success) {
    return NextResponse.json({ error: "Choose an image to upload" }, { status: 400 });
  }
  const extension = THEME_IMAGE_TYPES[file.type as keyof typeof THEME_IMAGE_TYPES];
  if (!extension) {
    return NextResponse.json({ error: "Use a JPG, PNG or WebP image" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Image is over 4 MB. Export it smaller or as WebP." },
      { status: 400 },
    );
  }

  const name = `${randomUUID()}.${extension}`;
  try {
    await putPrivate(themeImageStoragePath(name), Buffer.from(await file.arrayBuffer()), file.type, false);
    const src = `${THEME_IMAGE_ROUTE}${name}`;
    await recordAudit("theme_image_upload", { sid: auth.session.sid, src, bytes: file.size });
    return NextResponse.json({ src, width: width.data, height: height.data });
  } catch (error) {
    logger.error("Theme image upload failed", error);
    return NextResponse.json({ error: "Upload failed. Try again." }, { status: 502 });
  }
}

const cleanupSchema = z.object({ srcs: z.array(z.string().startsWith(THEME_IMAGE_ROUTE)).min(1).max(200) });

/** Removes uploads the form no longer needs (cancelled or replaced), unless a saved theme uses them. */
export async function DELETE(request: NextRequest) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;

  const parsed = cleanupSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Nothing to clean up" }, { status: 400 });

  await cleanupUploadedImages(parsed.data.srcs);
  return NextResponse.json({ success: true });
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { recordAudit, requireAdmin } from "@/lib/utils/adminSession";
import { deletePrivatePrefix, putPrivate } from "@/lib/firebase/storage";
import { createLogger } from "@/lib/monitoring/logger";
import {
  THEME_DOWNLOAD_ID,
  THEME_DOWNLOAD_MAX_PARTS,
  THEME_DOWNLOAD_PART_BYTES,
  themeDownloadPrefix,
  themeDownloadStoragePath,
} from "@/lib/themes/downloads";

export const dynamic = "force-dynamic";

const logger = createLogger({ module: "admin-themes" });

const idSchema = z.string().regex(THEME_DOWNLOAD_ID);

/**
 * One part of a theme ZIP. The browser sends the whole file in 3 MB pieces, all with the same
 * id, so a real theme fits under Vercel's 4.5 MB request body cap.
 */
export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const id = idSchema.safeParse(form?.get("id"));
  const part = Number(form?.get("part"));
  const parts = Number(form?.get("parts"));

  if (!id.success || !(file instanceof File) || file.size === 0 || file.size > THEME_DOWNLOAD_PART_BYTES) {
    return NextResponse.json({ error: "That part couldn't be read" }, { status: 400 });
  }
  if (!Number.isInteger(part) || !Number.isInteger(parts) || part < 0 || part >= parts || parts > THEME_DOWNLOAD_MAX_PARTS) {
    return NextResponse.json({ error: "That part is out of range" }, { status: 400 });
  }

  try {
    await putPrivate(themeDownloadStoragePath(id.data, part), Buffer.from(await file.arrayBuffer()), "application/zip", true);
    // One audit entry per upload, not per part.
    if (part === 0) await recordAudit("theme_zip_upload", { sid: auth.session.sid, id: id.data, parts });
    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error("Theme ZIP upload failed", error);
    return NextResponse.json({ error: "Couldn't save the ZIP" }, { status: 500 });
  }
}

/** Removes the parts of a ZIP upload that never made it into a theme. */
export async function DELETE(request: NextRequest) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;

  const parsed = z.object({ ids: z.array(idSchema).max(20) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Nothing to remove" }, { status: 400 });

  try {
    for (const id of parsed.data.ids) await deletePrivatePrefix(themeDownloadPrefix(id));
    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error("Theme ZIP cleanup failed", error);
    return NextResponse.json({ error: "Couldn't remove the ZIP" }, { status: 500 });
  }
}

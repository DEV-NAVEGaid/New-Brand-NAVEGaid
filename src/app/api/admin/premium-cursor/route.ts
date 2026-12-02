import { NextRequest, NextResponse } from "next/server";
import { recordAudit, requireAdmin } from "@/lib/utils/adminSession";
import { CURSOR_MAX_SIZE, cursorHotspotSchema } from "@/lib/schemas/premiumCursor";
import { readCursor, removeCursor, saveCursor, updateCursorHotspot } from "@/lib/themes/cursor";
import { createLogger } from "@/lib/monitoring/logger";

export const dynamic = "force-dynamic";

const logger = createLogger({ module: "admin-premium-cursor" });

// A 64×64 PNG is a few KB; anything near this is not a cursor.
const MAX_BYTES = 256 * 1024;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Width and height from the PNG header, so the stored size never depends on what the browser claims. */
function pngSize(bytes: Buffer): { width: number; height: number } | null {
  if (bytes.length < 24 || !bytes.subarray(0, 8).equals(PNG_SIGNATURE)) return null;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    return NextResponse.json({ cursor: await readCursor() });
  } catch (error) {
    logger.error("Failed to read the premium cursor", error);
    return NextResponse.json({ error: "Couldn't load the cursor" }, { status: 500 });
  }
}

/** Uploads a new cursor (PNG, at most 64×64, resized in the browser first). */
export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const hotspot = cursorHotspotSchema.safeParse({ hotspotX: form?.get("hotspotX"), hotspotY: form?.get("hotspotY") });
  if (!(file instanceof File) || !hotspot.success) {
    return NextResponse.json({ error: "Choose an image to upload" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Cursor image is too large" }, { status: 400 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const size = pngSize(bytes);
  if (!size || size.width > CURSOR_MAX_SIZE || size.height > CURSOR_MAX_SIZE || !size.width || !size.height) {
    return NextResponse.json({ error: `Use a PNG of at most ${CURSOR_MAX_SIZE}×${CURSOR_MAX_SIZE}px` }, { status: 400 });
  }

  try {
    const cursor = await saveCursor(bytes, { ...size, ...hotspot.data }, auth.session.email ?? "admin");
    await recordAudit("premium_cursor_upload", { sid: auth.session.sid, bytes: bytes.length });
    return NextResponse.json({ cursor });
  } catch (error) {
    logger.error("Premium cursor upload failed", error);
    return NextResponse.json({ error: "Upload failed. Try again." }, { status: 502 });
  }
}

/** Moves the click point of the current cursor. */
export async function PUT(request: NextRequest) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;

  const hotspot = cursorHotspotSchema.safeParse(await request.json().catch(() => null));
  if (!hotspot.success) return NextResponse.json({ error: "Enter a click point inside the image" }, { status: 400 });

  try {
    const cursor = await updateCursorHotspot(hotspot.data, auth.session.email ?? "admin");
    if (!cursor) return NextResponse.json({ error: "Upload a cursor first" }, { status: 404 });
    await recordAudit("premium_cursor_hotspot", { sid: auth.session.sid, ...hotspot.data });
    return NextResponse.json({ cursor });
  } catch (error) {
    logger.error("Premium cursor update failed", error);
    return NextResponse.json({ error: "Couldn't save. Try again." }, { status: 502 });
  }
}

/** Removes the cursor; demo stores go back to their normal cursor. */
export async function DELETE(request: NextRequest) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;

  try {
    await removeCursor();
    await recordAudit("premium_cursor_remove", { sid: auth.session.sid });
    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error("Premium cursor removal failed", error);
    return NextResponse.json({ error: "Couldn't remove the cursor" }, { status: 502 });
  }
}

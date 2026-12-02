import "server-only";

import { randomUUID } from "node:crypto";
import { revalidateTag, unstable_cache } from "next/cache";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { deletePrivate, getPrivate, putPrivate } from "@/lib/firebase/storage";
import { premiumCursorSchema, type PremiumCursor } from "@/lib/schemas/premiumCursor";

// The premium cursor: one PNG at a fixed storage path, its settings in one Firestore document.

const CURSOR_PATH = "site-settings/premium-cursor.png";
const CURSOR_TAG = "premium-cursor";
const settingsDoc = () => initFirebaseAdmin().collection("site_settings").doc("premium_cursor");

export async function readCursor(): Promise<PremiumCursor | null> {
  const snapshot = await settingsDoc().get();
  if (!snapshot.exists) return null;
  const parsed = premiumCursorSchema.safeParse(snapshot.data());
  return parsed.success ? parsed.data : null;
}

/** Public reads, cached until the admin changes the cursor. */
export const getCursor = unstable_cache(readCursor, ["premium-cursor", "v1"], { tags: [CURSOR_TAG], revalidate: 3600 });

export async function getCursorImage(): Promise<Buffer | null> {
  return getPrivate(CURSOR_PATH);
}

export async function saveCursor(
  image: Buffer,
  settings: Pick<PremiumCursor, "width" | "height" | "hotspotX" | "hotspotY">,
  editor: string,
): Promise<PremiumCursor> {
  await putPrivate(CURSOR_PATH, image, "image/png");
  const cursor: PremiumCursor = { ...settings, version: randomUUID().slice(0, 8), updatedAt: new Date().toISOString(), updatedBy: editor };
  await settingsDoc().set(cursor);
  revalidateTag(CURSOR_TAG, "max");
  return cursor;
}

/** Moves the click point without re-uploading; false when no cursor is set. */
export async function updateCursorHotspot(hotspot: Pick<PremiumCursor, "hotspotX" | "hotspotY">, editor: string): Promise<PremiumCursor | null> {
  const current = await readCursor();
  if (!current) return null;
  const cursor = { ...current, ...hotspot, updatedAt: new Date().toISOString(), updatedBy: editor };
  await settingsDoc().set(cursor);
  revalidateTag(CURSOR_TAG, "max");
  return cursor;
}

export async function removeCursor(): Promise<void> {
  await settingsDoc().delete();
  await deletePrivate(CURSOR_PATH);
  revalidateTag(CURSOR_TAG, "max");
}

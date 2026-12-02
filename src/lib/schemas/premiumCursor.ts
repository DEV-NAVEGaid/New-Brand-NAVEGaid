import { z } from "zod";

// One custom cursor for every theme demo store. The admin uploads it; the demo stores load
// /api/premium-cursor/css and get it over every section marked as premium (see cursorCss).

/** Browsers ignore cursor images bigger than 128px; 64px stays sharp and is what the admin resizes to. */
export const CURSOR_MAX_SIZE = 64;

/** The attribute a theme puts on a premium section to get the cursor. */
export const PREMIUM_ATTRIBUTE = "data-navegaid-premium";

/** Where the cursor's click point sits, in pixels from the image's top-left corner. */
export const cursorHotspotSchema = z.object({
  hotspotX: z.coerce.number().int().min(0).max(CURSOR_MAX_SIZE - 1),
  hotspotY: z.coerce.number().int().min(0).max(CURSOR_MAX_SIZE - 1),
});

export const premiumCursorSchema = cursorHotspotSchema.extend({
  width: z.number().int().min(1).max(CURSOR_MAX_SIZE),
  height: z.number().int().min(1).max(CURSOR_MAX_SIZE),
  /** Changes on every upload, so the CSS can point at a fresh image URL. */
  version: z.string(),
  updatedAt: z.iso.datetime(),
  updatedBy: z.string(),
});

export type PremiumCursor = z.infer<typeof premiumCursorSchema>;

/**
 * The stylesheet a demo store loads. Without a cursor it's a comment only, so stores keep their
 * normal cursor. Links and buttons inside premium sections get it too (with `auto` as fallback).
 */
export function cursorCss(cursor: PremiumCursor | null, imageUrl: string): string {
  if (!cursor) return "/* No premium cursor set. Upload one in the NAVEGaid admin. */\n";
  const hotspotX = Math.min(cursor.hotspotX, cursor.width - 1);
  const hotspotY = Math.min(cursor.hotspotY, cursor.height - 1);
  const url = `${imageUrl}?v=${encodeURIComponent(cursor.version)}`;
  return `[${PREMIUM_ATTRIBUTE}],\n[${PREMIUM_ATTRIBUTE}] * {\n  cursor: url("${url}") ${hotspotX} ${hotspotY}, auto !important;\n}\n`;
}

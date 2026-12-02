// Uploaded theme screenshots live in Firestore private storage (src/lib/firebase/storage.ts),
// like the optimizer and store-audit files, so they stay on the free Spark plan.
// They are served publicly from /api/theme-images/{file} with an immutable cache header.

export const THEME_IMAGE_ROUTE = "/api/theme-images/";

export const THEME_IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

/** `{uuid}.{ext}`: a new upload never reuses a name, so cached copies never go stale. */
export const THEME_IMAGE_FILE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;

export const themeImageStoragePath = (file: string) => `shopify-themes/${file}`;

/** The storage path behind a theme image src, or null for files in /public. */
export function storagePathFromSrc(src: string): string | null {
  if (!src.startsWith(THEME_IMAGE_ROUTE)) return null;
  const file = src.slice(THEME_IMAGE_ROUTE.length);
  return THEME_IMAGE_FILE.test(file) ? themeImageStoragePath(file) : null;
}

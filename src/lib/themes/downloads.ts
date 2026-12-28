/**
 * Theme ZIPs live in Firestore storage (src/lib/firebase/storage.ts) and are served from
 * /api/theme-download/{id}. They are uploaded in parts because Vercel caps a request body
 * at 4.5 MB and real theme ZIPs are bigger.
 */

/** Bytes per upload request; comfortably below Vercel's 4.5 MB body cap. */
export const THEME_DOWNLOAD_PART_BYTES = 3 * 1024 * 1024;

export const THEME_DOWNLOAD_MAX_PARTS = 100;

export const THEME_DOWNLOAD_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const themeDownloadStoragePath = (id: string, part: number) => `shopify-theme-downloads/${id}/${part}`;

export const themeDownloadPrefix = (id: string) => `shopify-theme-downloads/${id}/`;

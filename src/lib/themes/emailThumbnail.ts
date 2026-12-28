import { THEME_IMAGE_FILE, THEME_IMAGE_ROUTE } from "@/lib/themes/images";

/** Rendered at 2x the 520px the email shows it at. */
export const THEME_EMAIL_THUMBNAIL = { width: 1040, height: 650 } as const;

/**
 * An absolute, email-safe URL for a theme screenshot: uploaded screenshots go through the JPEG
 * render route; files under /public are linked as they are.
 */
export function themeEmailThumbnailUrl(src: string, siteUrl: string): string {
  const site = siteUrl.replace(/\/$/, "");
  if (src.startsWith(THEME_IMAGE_ROUTE)) {
    const file = src.slice(THEME_IMAGE_ROUTE.length);
    if (THEME_IMAGE_FILE.test(file)) return `${site}${THEME_IMAGE_ROUTE}email/${file}.jpg`;
  }
  return `${site}${src}`;
}

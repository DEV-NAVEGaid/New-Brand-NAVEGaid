/**
 * Whether our own Shopify themes are on sale. While false, the catalog, the sitemap and the theme
 * redirects in next.config.ts all treat the site as having no themes, even if one is marked
 * "published" in the admin. Set to true on launch day.
 */
export const THEMES_LAUNCHED: boolean = false;

/** The themes visitors may see: none before the launch. */
export function catalogThemes<T>(published: T[]): T[] {
  return THEMES_LAUNCHED ? published : [];
}

/**
 * Whether our own Shopify themes are on sale. While false, every /our-shopify-themes page redirects
 * to the homepage (next.config.ts) and the menu, footer and sitemap leave the section out, even if
 * a theme is marked "published" in the admin. Set to true on launch day, and add the themes page
 * back to public/llms.txt.
 */
export const THEMES_LAUNCHED: boolean = false;

/** The themes visitors may see: none before the launch. */
export function catalogThemes<T>(published: T[]): T[] {
  return THEMES_LAUNCHED ? published : [];
}

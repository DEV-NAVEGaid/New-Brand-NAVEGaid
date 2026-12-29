import { blogPosts } from "@/lib/data/blog";
import { caseStudies } from "@/lib/data/caseStudies";
import { SERVICES } from "@/lib/data/services";
import { catalogThemes, THEMES_LAUNCHED } from "@/lib/themes/launch";
import { getPublishedThemes, getThemeCategories } from "@/lib/themes/store";

const BASE_URL = "https://www.navegaid.com";
const locales = ["en", "de"];

const routes = [
  "",
  "/testimonials",
  "/projects",
  "/case-studies",
  "/about",
  "/contact",
  "/blog",
  "/pricing",
  ...(THEMES_LAUNCHED ? ["/our-shopify-themes"] : []),
  "/seo-package",
  ...SERVICES.map(({ slug }) => `/services/${slug}`),
  "/case-studies/diagnostic-tools-store-seo",
  "/case-studies/fashion-boutique-seo",
  "/booking",
  "/apps",
  "/apps/product-optimizer",
  "/apps/shopify-qa-scanner",

  // Our own legal pages. The apps' privacy policies are for the Shopify App Store: they stay
  // online but out of here, so Google spends its few visits on pages that bring customers.
  "/privacy",
  "/terms",
  "/legal",
];

// Campaign pages live outside the [locale] segment. /plugins/metaflow is served
// with robots noindex, so only the indexable one belongs here.
const campaignRoutes = ["/plugins/productspin-ai", "/de/plugins/productspin-ai"];


function escapeXml(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function GET() {
  // Theme pages come from the CMS, so they join the static list at request time.
  const [published, themeCategories] = await Promise.all([getPublishedThemes(), getThemeCategories()]);
  const publishedThemes = catalogThemes(published);
  const themePaths = [
    ...caseStudies.map((study) => `/case-studies/${study.slug}`),
    ...publishedThemes.map((theme) => `/our-shopify-themes/${theme.slug}`),
    // Category pages only once they have something to show; empty ones say "coming soon".
    ...themeCategories
      .filter((c) => c.visible && publishedThemes.some((theme) => theme.category === c.slug))
      .map((c) => `/our-shopify-themes/category/${c.slug}`),
  ];
  const entries = [
    ...[...routes, ...themePaths].flatMap((path) =>
      locales.map((locale) => ({ loc: `${BASE_URL}/${locale}${path}`, lastmod: undefined })),
    ),
    // Blog posts come from the same data the routes render from, so a new post is in the
    // sitemap the moment it is published, in the languages it exists in. Only posts carry
    // a trustworthy date; a guessed lastmod on static pages would teach crawlers to ignore it.
    ...blogPosts.flatMap((post) =>
      (post.locales ?? locales).map((locale) => ({
        loc: `${BASE_URL}/${locale}/blog/${post.slug}`,
        lastmod: post.updatedAt ?? post.publishedAt,
      })),
    ),
    ...campaignRoutes.map((path) => ({ loc: `${BASE_URL}${path}`, lastmod: undefined })),
  ];

  const urls = entries.map(
    ({ loc, lastmod }) => `  <url>
    <loc>${escapeXml(loc)}</loc>${lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ""}
  </url>`,
  );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml",
      // The CDN copy refreshes within an hour of a theme change; a stale copy is still served while it does.
      "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}

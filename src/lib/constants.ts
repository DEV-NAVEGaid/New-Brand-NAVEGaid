// Shared social preview image; pages that set their own `openGraph` replace the root one, so they
// must pass this explicitly.
export const DEFAULT_OG_IMAGE = {
  url: "/navegaid-shopify-plus-team-og.jpg",
  width: 1200,
  height: 630,
  alt: "NAVEGaid - Shopify Partner & AI Automation Agency",
};

/** The shared image with a German alt on /de, for og:image:alt and twitter:image:alt. */
export const ogImage = (locale: string) =>
  locale === "de"
    ? { ...DEFAULT_OG_IMAGE, alt: "NAVEGaid – Shopify-Partner & Agentur für KI-Automatisierung" }
    : DEFAULT_OG_IMAGE;

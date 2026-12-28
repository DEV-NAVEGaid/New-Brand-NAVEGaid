import { ADDON_OPTIONS, CALCULATOR_CONFIG } from "./pricing-wizard";

/** The pages under /services. `key` is the page's copy in messages/{en,de}.json (ServicePages). */
export const SERVICES = [
  {
    slug: "shopify-migration",
    key: "migration",
    guides: ["woocommerce-to-shopify-migration-seo", "shopify-website-cost-usa-2026", "best-platform-online-store-development"],
  },
  {
    slug: "hire-shopify-developers",
    key: "developers",
    guides: ["shopify-website-cost-usa-2026", "shopify-plus-partner-small-business-sales", "why-is-my-shopify-store-slow"],
  },
  {
    slug: "ai-readiness-check",
    key: "aiReadiness",
    guides: [
      "generative-engine-optimization-geo-ecommerce-ai-search",
      "ecommerce-website-not-generating-sales",
      "seo-retainer-what-it-includes-and-costs",
    ],
  },
] as const;

export type Service = (typeof SERVICES)[number];

const { basePrice, additionalPagePrice, pluginPrice, productImportTiers } = CALCULATOR_CONFIG.shopify;
const addon = (id: string) => ADDON_OPTIONS.find((option) => option.id === id)!.price;

/** Shopify prices in US dollars, as the calculator charges them: one figure, or the lowest and highest. */
export const SHOPIFY_PRICES = {
  build: [basePrice],
  page: [additionalPagePrice],
  import: [productImportTiers[0].price, productImportTiers[productImportTiers.length - 1].price],
  app: [pluginPrice],
  integrations: [addon("integrations")],
  speed: [addon("speed")],
  analytics: [addon("analytics")],
  seo: [addon("seo")],
} satisfies Record<string, [number] | [number, number]>;

/** Which service (or free tool) the box under a blog post points to. */
export const NEXT_STEP: Record<string, { step: "audit" | "migration" | "developers" | "ai" | "seo"; href: string }> = (() => {
  const audit = { step: "audit", href: "/apps/shopify-qa-scanner" } as const;
  const migration = { step: "migration", href: "/services/shopify-migration" } as const;
  const developers = { step: "developers", href: "/services/hire-shopify-developers" } as const;
  return {
    "shopify-broken-links": audit,
    "shopify-404-errors": audit,
    "why-is-my-shopify-store-slow": audit,
    "ecommerce-conversion-optimization": audit,
    "ecommerce-website-not-generating-sales": audit,
    "woocommerce-to-shopify-migration-seo": migration,
    "best-platform-online-store-development": migration,
    "shopify-plus-partner-small-business-sales": developers,
    "is-shopify-worth-it-small-business-usa-2026": developers,
    "shopify-website-cost-usa-2026": developers,
    "generative-engine-optimization-geo-ecommerce-ai-search": { step: "ai", href: "/services/ai-readiness-check" },
    "seo-retainer-what-it-includes-and-costs": { step: "seo", href: "/seo-package" },
  };
})();

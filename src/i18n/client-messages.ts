/**
 * Message namespaces that only their own routes need in the browser, with the route folders
 * (under `src/app/[locale]`) that render them. Together they are most of a messages file (the
 * blog posts alone are ~90 KB), so the site-wide provider leaves them out and each of these
 * routes adds its own back through `routeMessages` in its layout.
 *
 * client-messages.test.ts fails if one of these namespaces is used outside its routes.
 */
export const ROUTE_ONLY_NAMESPACES: Record<string, string[]> = {
  BlogPage: ["blog"],
  BlogPost: ["blog"],
  PrivacyPage: ["privacy"],
  TermsPage: ["terms"],
  LegalPage: ["legal"],
  MetaflowPolicy: ["metaflow"],
  TablePrivacyPolicy: ["metaflow"],
  ProdspinPolicy: ["productspin-ai"],
  AdBridgePolicy: ["adbridge"],
  AboutPage: ["about"],
  ContactPage: ["contact"],
  BookingPage: ["booking"],
  // The admin theme editor previews the public theme card.
  OurShopifyThemes: ["our-shopify-themes", "admin"],
  SeoPackagePage: ["seo-package"],
  SeoAuditModal: ["seo-package"],
  PricingHero: ["pricing"],
  PricingWizard: ["pricing"],
  PricingFAQ: ["pricing"],
  PricingLeadForm: ["pricing"],
  PlatformSelection: ["pricing"],
  // The stories FAQ block is shared by these pages.
  TestimonialsPage: ["testimonials", "contact", "seo-package", "services"],
};

/**
 * Namespaces only server components read (`getTranslations`), or nothing reads at the moment,
 * so no browser needs them at all.
 * client-messages.test.ts fails if a client component starts reading one.
 */
export const SERVER_ONLY_NAMESPACES = [
  "Metadata",
  "HomeFAQ",
  "PricingFactors",
  "CaseStudiesPage",
  "CaseStudyPage",
  "FashionCaseStudyPage",
  "ServicePages",
  "AiShopping",
  "ThemesShowcase",
];

function pick<T extends Record<string, unknown>>(messages: T, keep: (routes: string[]) => boolean): Partial<T> {
  return Object.fromEntries(
    Object.entries(messages).filter(([namespace]) => {
      if (SERVER_ONLY_NAMESPACES.includes(namespace)) return false;
      return !Object.hasOwn(ROUTE_ONLY_NAMESPACES, namespace) || keep(ROUTE_ONLY_NAMESPACES[namespace]);
    }),
  ) as Partial<T>;
}

/** The messages every page sends to the browser: everything except the two lists above. */
export const sharedClientMessages = <T extends Record<string, unknown>>(messages: T) => pick(messages, () => false);

/** The shared messages plus the ones only `route` reads. */
export const routeClientMessages = <T extends Record<string, unknown>>(messages: T, route: string) =>
  pick(messages, (routes) => routes.includes(route));

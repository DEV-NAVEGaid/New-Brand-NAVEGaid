import type { Metadata } from "next";
import { ogImage } from "@/lib/constants";
import { getTranslations } from "next-intl/server";
import PricingHero from "./_components/PricingHero";
import { PricingWizard } from "./_components/PricingWizard";
import PricingFactors from "./_components/PricingFactors";
import { PricingFAQ } from "./_components/PricingFAQ";
import {
  CALCULATOR_CONFIG,
  WIX_TIERS,
} from "@/lib/data/pricing-wizard";
import { RelatedGuides } from "@/components/shared/RelatedGuides";
import { faqPageJsonLd } from "@/components/shared/FAQSection";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata.pricing" });

  return {
    title: t("title"),
    description: t("description"),
    // Keyword map 2026-11-19 (docs/seo/reports/keyword-recheck-2026-11-19.md): Semrush KD
    // under 15 and a page 1 held by small sites. One list per market.
    keywords:
      locale === "de"
        ? [
            "webdesign preise",
            "homepage erstellen lassen kosten",
            "was kostet eine webseite",
            "was kostet eine website erstellen lassen",
            "shopify shop erstellen lassen kosten",
            "onlineshop erstellen lassen kosten",
            "website kosten rechner",
            "webdesign pakete",
          ]
        : [
            "website packages for small business",
            "web design calculator",
            "website design estimate",
            "web design packages pricing",
            "custom website cost",
            "website building cost calculator",
          ],
    openGraph: {
      url: `/${locale}/pricing`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: `${t("title")} - NAVEGaid`,
      description: t("description"),
      type: "website",
      images: [ogImage(locale)],
    },
    alternates: {
      canonical: `/${locale}/pricing`,
      languages: {
        en: "/en/pricing",
        de: "/de/pricing",
        "x-default": "/en/pricing",
      },
    },
  };
}

export default async function PricingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "PricingFAQ" });
  const faqs = t.raw("items") as Array<{ question: string; answer: string }>;
  const de = locale === "de";
  const buildOffer = (name: string, from: number) => ({
    "@type": "Offer",
    itemOffered: { "@type": "Service", name },
    priceSpecification: {
      "@type": "PriceSpecification",
      minPrice: from,
      priceCurrency: "EUR",
    },
  });
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: locale === "de" ? "Startseite" : "Home", item: `https://www.navegaid.com/${locale}` },
          { "@type": "ListItem", position: 2, name: locale === "de" ? "Preise" : "Pricing", item: `https://www.navegaid.com/${locale}/pricing` },
        ],
      },
      {
        "@type": "Service",
        name: de ? "Webentwicklung und E-Commerce" : "Website and ecommerce development",
        provider: { "@type": "Organization", name: "NAVEGaid", url: "https://www.navegaid.com" },
        hasOfferCatalog: {
          "@type": "OfferCatalog",
          name: de ? "Preise nach Plattform" : "Pricing by platform",
          itemListElement: [
            buildOffer(de ? "Shopify-Shop" : "Shopify store build", CALCULATOR_CONFIG.shopify.basePrice),
            buildOffer(de ? "WordPress-/WooCommerce-Shop" : "WordPress / WooCommerce store build", CALCULATOR_CONFIG.wordpress.basePrice),
            ...WIX_TIERS.map((tier) => ({
              "@type": "Offer",
              itemOffered: { "@type": "Service", name: `Wix ${tier.name}` },
              price: tier.price,
              priceCurrency: "EUR",
            })),
          ],
        },
      },
      faqPageJsonLd(faqs),
    ],
  };

  return (
    <main className="screen-sections bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      {/* The page rendered no h1 at all until this hero was wired back in; it was
          already written but imported by nothing. Its h1 also gives the wizard's
          step headings a level to descend from. */}
      <PricingHero />
      <PricingWizard />
      <PricingFactors />
      <PricingFAQ />
      <RelatedGuides
        compact
        slugs={[
          "shopify-website-cost-usa-2026",
          "is-shopify-worth-it-small-business-usa-2026",
          "best-platform-online-store-development",
        ]}
      />
    </main>
  );
}

import type { Metadata } from "next";
import { ogImage } from "@/lib/constants";
import { getTranslations } from "next-intl/server";
import { SeoHero } from "./_components/SeoHero";
import { SeoPricingCards } from "./_components/SeoPricingCards";
import { SeoCaseStudy } from "./_components/SeoCaseStudy";
import { SeoComparison } from "./_components/SeoComparison";
import { SeoFAQ } from "./_components/SeoFAQ";
import StoriesSlider from "../testimonials/_components/stories/StoriesSlider";
import StoriesMoments from "../testimonials/_components/stories/StoriesMoments";
import CTA from "@/components/layout/CTA";
import { RelatedGuides } from "@/components/shared/RelatedGuides";
import { SEO_PLANS } from "@/lib/data/seoPackages";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata.seoPackage" });

  return {
    title: t("title"),
    description: t("description"),
    // Keyword map 2026-11-12 (docs/seo/keyword-map-2026-11-12.md), one list per market.
    keywords:
      locale === "de"
        ? [
            "seo pakete",
            "seo betreuung",
            "geo optimierung",
            "seo kosten",
            "seo für onlineshops",
            "seo für kleine unternehmen",
          ]
        : [
            "small business seo packages",
            "monthly seo packages",
            "aeo services",
            "llm seo agency",
            "seo plans and pricing",
            "seo retainer",
            "geo for ecommerce",
          ],
    openGraph: {
      url: `/${locale}/seo-package`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: `${t("title")} - NAVEGaid`,
      description: t("description"),
      type: "website",
      images: [ogImage(locale)],
    },
    alternates: {
      canonical: `/${locale}/seo-package`,
      languages: {
        en: "/en/seo-package",
        de: "/de/seo-package",
        "x-default": "/en/seo-package",
      },
    },
  };
}

export default async function SeoPackagePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "SeoPackagePage" });
  const url = `https://www.navegaid.com/${locale}/seo-package`;

  const faqItems = (
    t.raw("faq.items") as Array<{ question: string; answer: string }>
  )
    .filter((item) => item.answer.trim())
    .map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        // Answers may hold [text](url) links for the page; the schema gets the plain text.
        text: item.answer.replace(/\[(.+?)\]\(.+?\)/g, "$1"),
      },
    }));

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: locale === "de" ? "Startseite" : "Home",
            item: `https://www.navegaid.com/${locale}`,
          },
          { "@type": "ListItem", position: 2, name: locale === "de" ? "SEO-Pakete" : "SEO packages", item: url },
        ],
      },
      {
        "@type": "Service",
        name: t("hero.title"),
        description: t("hero.subtitle"),
        serviceType: "Search Engine Optimization",
        provider: { "@type": "Organization", name: "NAVEGaid" },
        url,
        hasOfferCatalog: {
          "@type": "OfferCatalog",
          name: "SEO Packages",
          itemListElement: SEO_PLANS.map((plan) => ({
            "@type": "Offer",
            name: t(`plans.${plan.id}.name`),
            description: t(`plans.${plan.id}.subtitle`),
            url,
            availability: "https://schema.org/InStock",
            price: plan.price.replace("€", ""),
            priceCurrency: "EUR",
            priceSpecification: {
              "@type": "UnitPriceSpecification",
              price: plan.price.replace("€", ""),
              priceCurrency: "EUR",
              unitCode: "MON",
            },
          })),
        },
      },
      {
        "@type": "FAQPage",
        mainEntity: faqItems,
      },
    ],
  };

  return (
    // data-no-cascade: CascadeLinks would otherwise rewrite these buttons before the page hydrates.
    <main data-no-cascade className="screen-sections bg-white overflow-x-clip">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Dark hero, then the three tier cards on a warm wash */}
      <SeoHero />
      <SeoPricingCards />

      {/* Proof: one client's Search Console numbers, before vs after */}
      <SeoCaseStudy />

      {/* Full feature matrix — table on desktop, tabs + accordion on mobile */}
      <SeoComparison />

      {/* Social proof — the testimonials page's sections, minus its hero */}
      <StoriesSlider />
      <StoriesMoments />

      <SeoFAQ />
      <RelatedGuides
        compact
        slugs={[
          "seo-retainer-what-it-includes-and-costs",
          "generative-engine-optimization-geo-ecommerce-ai-search",
          "ecommerce-conversion-optimization",
          "shopify-broken-links",
          "shopify-404-errors",
          "why-is-my-shopify-store-slow",
        ]}
      />
      <CTA />
    </main>
  );
}

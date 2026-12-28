import type { Metadata } from "next";
import { ogImage } from "@/lib/constants";
import { optimizerCopy } from "./copy";
import { ProductOptimizer } from "./_components/ProductOptimizer";
import { faqPageJsonLd } from "@/components/shared/FAQSection";
import { appsBreadcrumb } from "../breadcrumb";

/** One description for the meta tag and the app schema. */
const describe = (de: boolean) =>
  de
    ? "Kostenloses Tool für Shopify-Produktexporte: Lieferantentexte verbessern, fehlende SEO-Titel und Meta-Beschreibungen ergänzen, unsaubere Varianten markieren. Erste 100 Produkte gratis."
    : "Free tool for Shopify product exports: rewrite supplier copy, fill in missing SEO titles and meta descriptions, and flag messy variants. First 100 products free.";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const de = locale === "de";
  const title = de ? "Kostenloser Shopify-CSV-Optimierer & SEO-Bereiniger" : "Free Shopify product CSV optimizer & SEO cleaner";
  const description = describe(de);
  return {
    title,
    description,
    openGraph: {
      url: `/${locale}/apps/product-optimizer`,
      locale: de ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title,
      description,
      type: "website",
      images: [ogImage(locale)],
    },
    alternates: {
      canonical: `/${locale}/apps/product-optimizer`,
      languages: { en: "/en/apps/product-optimizer", de: "/de/apps/product-optimizer", "x-default": "/en/apps/product-optimizer" },
    },
  };
}

export default async function ProductOptimizerPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = rawLocale === "de" ? "de" : "en";
  const copy = optimizerCopy[locale];
  // No `offers`: only the first 100 products are free.
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      appsBreadcrumb(locale, { name: "Product Optimizer", path: "product-optimizer" }),
      faqPageJsonLd(copy.faq.items),
      {
        "@type": "SoftwareApplication",
        name: "NAVEGaid Product Optimizer",
        description: describe(locale === "de"),
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        url: `https://www.navegaid.com/${locale}/apps/product-optimizer`,
        publisher: { "@id": "https://www.navegaid.com/#organization" },
        inLanguage: locale,
      },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <ProductOptimizer locale={locale} copy={copy} />
    </>
  );
}

import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE } from "@/lib/constants";
import { optimizerCopy } from "./copy";
import { ProductOptimizer } from "./_components/ProductOptimizer";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const de = locale === "de";
  const title = de ? "Kostenloser Shopify-CSV-Optimierer & SEO-Bereiniger" : "Free Shopify Product CSV Optimizer & SEO Cleaner";
  const description = de ? "Kostenloses Tool für Shopify-Exporte: Lieferantentexte und fehlende SEO-Titel verbessern, unsaubere Varianten erkennen. Erste 100 Produkte gratis." : "Free tool for Shopify product exports: rewrite supplier copy and missing SEO titles and meta descriptions, and flag messy variants. First 100 products free.";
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
      images: [DEFAULT_OG_IMAGE],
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
  return <ProductOptimizer locale={locale} copy={optimizerCopy[locale]} />;
}

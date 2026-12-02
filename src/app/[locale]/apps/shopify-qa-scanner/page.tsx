import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE } from "@/lib/constants";
import { auditCopy } from "./copy";
import { landingCopy } from "./landing-copy";
import { StoreAudit } from "./_components/StoreAudit";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const title = locale === "de" ? "Kostenloser Shopify-Shop-Audit: QA Scanner (SQA)" : "Free Shopify Store Audit: QA Scanner (SQA)";
  const description = locale === "de"
    ? "Kostenlose Shopify-Shop-Prüfung: Domain eingeben, Health-Score und belegbare Befunde zu Links, SEO, strukturierten Daten und Konsolenfehlern erhalten."
    : "Free Shopify store audit: enter a domain and get a health score plus verifiable findings on links, SEO, structured data, console errors, and mobile basics.";
  return {
    title,
    description,
    openGraph: { title, description, url: `/${locale}/apps/shopify-qa-scanner`, images: [DEFAULT_OG_IMAGE] },
    alternates: {
      canonical: `/${locale}/apps/shopify-qa-scanner`,
      languages: {
        en: "/en/apps/shopify-qa-scanner",
        de: "/de/apps/shopify-qa-scanner",
        "x-default": "/en/apps/shopify-qa-scanner",
      },
    },
  };
}

export default async function ShopifyQaScannerPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: rawLocale } = await params;
  const locale = rawLocale === "de" ? "de" : "en";
  return <StoreAudit locale={locale} copy={auditCopy[locale]} landing={landingCopy[locale]} />;
}

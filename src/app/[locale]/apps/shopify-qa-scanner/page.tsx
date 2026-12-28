import type { Metadata } from "next";
import { ogImage } from "@/lib/constants";
import { auditCopy } from "./copy";
import { landingCopy } from "./landing-copy";
import { StoreAudit } from "./_components/StoreAudit";
import { faqPageJsonLd } from "@/components/shared/FAQSection";
import { appsBreadcrumb } from "../breadcrumb";

/** One description for the meta tag and the app schema. */
const describe = (de: boolean) =>
  de
    ? "Kostenlose Shopify-Shop-Prüfung: Domain eingeben, Health-Score und belegbare Befunde zu Links, SEO, strukturierten Daten, Konsolenfehlern und mobilen Grundlagen erhalten."
    : "Free Shopify store audit: enter a domain and get a health score plus verifiable findings on links, SEO, structured data, console errors, and mobile basics.";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const title = locale === "de" ? "Kostenloser Shopify-Shop-Audit: Shopify QA Scanner" : "Free Shopify store audit: Shopify QA Scanner";
  const description = describe(locale === "de");
  return {
    title,
    description,
    openGraph: { title, description, url: `/${locale}/apps/shopify-qa-scanner`, images: [ogImage(locale)] },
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
  const landing = landingCopy[locale];
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      appsBreadcrumb(locale, { name: "Shopify QA Scanner", path: "shopify-qa-scanner" }),
      faqPageJsonLd(landing.faq.items),
      {
        "@type": "SoftwareApplication",
        name: "Shopify QA Scanner",
        description: describe(locale === "de"),
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        url: `https://www.navegaid.com/${locale}/apps/shopify-qa-scanner`,
        offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
        publisher: { "@id": "https://www.navegaid.com/#organization" },
        inLanguage: locale,
      },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <StoreAudit locale={locale} copy={auditCopy[locale]} landing={landing} />
    </>
  );
}

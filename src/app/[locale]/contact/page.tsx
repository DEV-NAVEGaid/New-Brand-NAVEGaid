import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE } from "@/lib/constants";
import { getTranslations } from "next-intl/server";
import ContactHero from "./_components/ContactHero";
import ContactFormSection from "./_components/ContactFormSection";
import ContactExpert from "./_components/ContactExpert";
import ContactFAQ from "./_components/ContactFAQ";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata.contact" });

  return {
    title: t("title"),
    description: t("description"),
    keywords: [
      "contact navegaid",
      "web development inquiry",
      "shopify partner contact",
      "e-commerce consultation",
      "navegaid contact form",
    ],
    openGraph: {
      url: `/${locale}/contact`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: t("title"),
      description: t("description"),
      type: "website",
      images: [DEFAULT_OG_IMAGE],
    },
    alternates: {
      canonical: `/${locale}/contact`,
      languages: {
        en: "/en/contact",
        de: "/de/contact",
        "x-default": "/en/contact",
      },
    },
  };
}

export default async function ContactPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "ContactPage.faq" });

  const faqItems = Array.from({ length: 9 }, (_, i) => ({
    "@type": "Question" as const,
    name: t(`items.${i}.question`),
    acceptedAnswer: {
      "@type": "Answer" as const,
      text: t(`items.${i}.answer`),
    },
  }));

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: locale === "de" ? "Startseite" : "Home", item: `https://www.navegaid.com/${locale}` },
          { "@type": "ListItem", position: 2, name: locale === "de" ? "Kontakt" : "Contact", item: `https://www.navegaid.com/${locale}/contact` },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: faqItems,
      },
    ],
  };

  return (
    <main className="screen-sections bg-white overflow-hidden">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      {/* Split hero: dark proof panel left, form right (stacks on mobile) */}
      <section className="grid lg:min-h-screen lg:grid-cols-2">
        <ContactHero />
        <ContactFormSection />
      </section>
      <ContactExpert />
      <ContactFAQ />
    </main>
  );
}

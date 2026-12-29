import type { Metadata } from "next";
import { ogImage } from "@/lib/constants";
import { getTranslations } from "next-intl/server";
import TermsHero from "./_components/TermsHero";
import LegalSections from "@/components/shared/LegalSections";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata.terms" });

  return {
    title: t("title"),
    description: t("description"),
    openGraph: {
      url: `/${locale}/terms`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: t("title"),
      description: t("description"),
      type: "website",
      images: [ogImage(locale)],
    },
    alternates: {
      canonical: `/${locale}/terms`,
      languages: {
        en: "/en/terms",
        de: "/de/terms",
        "x-default": "/en/terms",
      },
    },
  };
}

export default function TermsPage() {
  return (
    <main className="bg-white">
      <TermsHero />
      <LegalSections namespace="TermsPage.content" />
    </main>
  );
}

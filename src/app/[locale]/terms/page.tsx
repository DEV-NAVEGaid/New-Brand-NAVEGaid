import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE } from "@/lib/constants";
import { getTranslations } from "next-intl/server";
import TermsHero from "./_components/TermsHero";
import TermsContent from "./_components/TermsContent";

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
      images: [DEFAULT_OG_IMAGE],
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
      <TermsContent />
    </main>
  );
}

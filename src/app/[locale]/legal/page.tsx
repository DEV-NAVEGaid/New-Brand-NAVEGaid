import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE } from "@/lib/constants";
import { getTranslations } from "next-intl/server";
import LegalHero from "./_components/LegalHero";
import LegalContent from "./_components/LegalContent";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata.legal" });

  return {
    title: t("title"),
    description: t("description"),
    openGraph: {
      url: `/${locale}/legal`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: t("title"),
      description: t("description"),
      type: "website",
      images: [DEFAULT_OG_IMAGE],
    },
    alternates: {
      canonical: `/${locale}/legal`,
      languages: {
        en: "/en/legal",
        de: "/de/legal",
        "x-default": "/en/legal",
      },
    },
  };
}

export default function LegalPage() {
  return (
    <main className="bg-white">
      <LegalHero />
      <LegalContent />
    </main>
  );
}

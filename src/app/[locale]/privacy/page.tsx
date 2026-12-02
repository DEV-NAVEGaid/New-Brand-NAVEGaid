import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE } from "@/lib/constants";
import { getTranslations } from "next-intl/server";
import PrivacyHero from "./_components/PrivacyHero";
import PrivacyContent from "./_components/PrivacyContent";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata.privacy" });

  return {
    title: t("title"),
    description: t("description"),
    openGraph: {
      url: `/${locale}/privacy`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: t("title"),
      description: t("description"),
      type: "website",
      images: [DEFAULT_OG_IMAGE],
    },
    alternates: {
      canonical: `/${locale}/privacy`,
      languages: {
        en: "/en/privacy",
        de: "/de/privacy",
        "x-default": "/en/privacy",
      },
    },
  };
}

export default function PrivacyPage() {
  return (
    <main className="bg-white">
      <PrivacyHero />
      <PrivacyContent />
    </main>
  );
}

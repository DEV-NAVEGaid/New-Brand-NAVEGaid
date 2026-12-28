import type { Metadata } from "next";
import { ogImage } from "@/lib/constants";
import { getTranslations } from "next-intl/server";
import AdBridgePolicyHero from "./_components/AdBridgePolicyHero";
import AdBridgePolicyContent from "./_components/AdBridgePolicy";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "Metadata.adBridgePrivacyPolicy",
  });

  return {
    title: t("title"),
    description: t("description"),
    openGraph: {
      url: `/${locale}/adbridge/privacy-policy`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: t("title"),
      description: t("description"),
      type: "website",
      images: [ogImage(locale)],
    },
    alternates: {
      canonical: `/${locale}/adbridge/privacy-policy`,
      languages: {
        en: "/en/adbridge/privacy-policy",
        de: "/de/adbridge/privacy-policy",
        "x-default": "/en/adbridge/privacy-policy",
      },
    },
  };
}

export default function AdBridgePrivacyPolicyPage() {
  return (
    <main>
      <AdBridgePolicyHero />
      <AdBridgePolicyContent />
    </main>
  );
}

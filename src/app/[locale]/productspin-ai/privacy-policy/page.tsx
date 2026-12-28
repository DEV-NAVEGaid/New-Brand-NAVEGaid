import type { Metadata } from "next";
import { ogImage } from "@/lib/constants";
import { getTranslations } from "next-intl/server";
import ProdspinPolicyHero from "./_components/ProdspinPolicyHero";
import ProdspinPolicyContent from "./_components/ProdspinPolicy";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "Metadata.prodspinPrivacyPolicy",
  });

  return {
    title: t("title"),
    description: t("description"),
    openGraph: {
      url: `/${locale}/productspin-ai/privacy-policy`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: t("title"),
      description: t("description"),
      type: "website",
      images: [ogImage(locale)],
    },
    alternates: {
      canonical: `/${locale}/productspin-ai/privacy-policy`,
      languages: {
        en: "/en/productspin-ai/privacy-policy",
        de: "/de/productspin-ai/privacy-policy",
        "x-default": "/en/productspin-ai/privacy-policy",
      },
    },
  };
}

export default function ProdspinPrivacyPolicyPage() {
  return (
    <main>
      <ProdspinPolicyHero />
      <ProdspinPolicyContent />
    </main>
  );
}

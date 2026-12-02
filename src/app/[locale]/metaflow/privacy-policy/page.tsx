import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE } from "@/lib/constants";
import { getTranslations } from "next-intl/server";
import MetaflowPolicyHero from "./_components/MetaflowPolicyHero";
import MetaflowPolicyContent from "./_components/MetaflowPolicy";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "Metadata.metaflowPrivacyPolicy",
  });

  return {
    title: t("title"),
    description: t("description"),
    openGraph: {
      url: `/${locale}/metaflow/privacy-policy`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: t("title"),
      description: t("description"),
      type: "website",
      images: [DEFAULT_OG_IMAGE],
    },
    alternates: {
      canonical: `/${locale}/metaflow/privacy-policy`,
      languages: {
        en: "/en/metaflow/privacy-policy",
        de: "/de/metaflow/privacy-policy",
        "x-default": "/en/metaflow/privacy-policy",
      },
    },
  };
}

export default function MetaflowPolicy() {
  return (
    <main className="bg-white">
      <MetaflowPolicyHero />
      <MetaflowPolicyContent />
    </main>
  );
}

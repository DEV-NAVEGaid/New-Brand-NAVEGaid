import type { Metadata } from "next";
import { ogImage } from "@/lib/constants";
import { getTranslations } from "next-intl/server";
import AboutIntro from "./_components/AboutIntro";
import WhyWeExist from "./_components/WhyWeExist";
import SplitStatement from "./_components/SplitStatement";
import StoryTimeline from "./_components/StoryTimeline";
import Philosophy from "./_components/Philosophy";
import ProcessGrid from "@/app/_components/ProcessGrid";
import Audience from "./_components/Audience";
import CTA from "@/components/layout/CTA";
import CompanyFacts from "./_components/CompanyFacts";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata.about" });

  return {
    title: t("title"),
    description: t("description"),
    keywords: [
      "about NAVEGaid",
      "Shopify Partner and AI automation team",
      "e-commerce development team",
      "web development agency",
      "Shopify experts",
    ],
    openGraph: {
      url: `/${locale}/about`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: t("title"),
      description: t("description"),
      type: "website",
      images: [ogImage(locale)],
    },
    alternates: {
      canonical: `/${locale}/about`,
      languages: {
        en: "/en/about",
        de: "/de/about",
        "x-default": "/en/about",
      },
    },
  };
}

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: locale === "de" ? "Startseite" : "Home", item: `https://www.navegaid.com/${locale}` },
      { "@type": "ListItem", position: 2, name: locale === "de" ? "Über uns" : "About", item: `https://www.navegaid.com/${locale}/about` },
    ],
  };

  return (
    // overflow-x-clip, not overflow-hidden: a hidden overflow would break the sticky story title.
    // data-no-cascade: CascadeLinks would otherwise rewrite these links before the page hydrates.
    <main data-no-cascade className="screen-sections overflow-x-clip bg-white text-[#242424]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <AboutIntro />
      <WhyWeExist />
      <SplitStatement />
      <StoryTimeline />
      <Philosophy />
      <ProcessGrid namespace="AboutPage.method" ctaHref="/contact" showEyebrow={false} />
      <Audience />
      <CompanyFacts />
      <CTA />
    </main>
  );
}

import type { Metadata } from "next";
import { ogImage } from "@/lib/constants";
import { getTranslations } from "next-intl/server";
import ThemesHero from "./_components/ThemesHero";
import ThemeDirectory from "./_components/ThemeDirectory";
import ThemeUpdatesSignup from "./_components/ThemeUpdatesSignup";
import WhyOurThemes from "./_components/WhyOurThemes";
import { catalogThemes } from "@/lib/themes/launch";
import { getPublishedThemes, getThemeCategories } from "@/lib/themes/store";

// Rendered per request: a build-time render would keep an empty catalog if Firestore failed.
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata.ourShopifyThemes" });

  return {
    title: t("title"),
    description: t("description"),
    keywords: [
      "premium Shopify themes",
      "Shopify 2.0 themes",
      "Shopify theme for beauty brands",
      "Shopify streetwear theme",
      "NAVEGaid Shopify themes",
    ],
    openGraph: {
      url: `/${locale}/our-shopify-themes`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: `${t("title")} - NAVEGaid`,
      description: t("description"),
      type: "website",
      images: [ogImage(locale)],
    },
    alternates: {
      canonical: `/${locale}/our-shopify-themes`,
      languages: {
        en: "/en/our-shopify-themes",
        de: "/de/our-shopify-themes",
        "x-default": "/en/our-shopify-themes",
      },
    },
  };
}

export default async function OurShopifyThemesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const [published, categories] = await Promise.all([getPublishedThemes(), getThemeCategories()]);
  const themes = catalogThemes(published);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: locale === "de" ? "Startseite" : "Home",
            item: `https://www.navegaid.com/${locale}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: locale === "de" ? "Shopify-Themes" : "Shopify themes",
            item: `https://www.navegaid.com/${locale}/our-shopify-themes`,
          },
        ],
      },
    ],
  };

  return (
    <main className="screen-sections overflow-x-hidden bg-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ThemesHero themes={themes} />
      {/* No filters or empty list until the first theme is launched. */}
      {themes.length > 0 && <ThemeDirectory themes={themes} categories={categories} />}
      <ThemeUpdatesSignup />
      {/* Feature claims need a theme behind them, so they wait for the launch too. */}
      {themes.length > 0 && <WhyOurThemes />}
    </main>
  );
}

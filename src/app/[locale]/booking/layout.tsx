import type { Metadata } from "next";
import { ogImage } from "@/lib/constants";
import { getTranslations } from "next-intl/server";
import { routeMessages } from "@/components/providers/RouteMessages";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata.booking" });

  return {
    title: t("title"),
    description: t("description"),
    keywords: [
      "free e-commerce consultation",
      "Shopify development consultation",
      "book web development meeting",
      "NAVEGaid consultation",
    ],
    openGraph: {
      url: `/${locale}/booking`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: `${t("title")} - NAVEGaid`,
      description: t("description"),
      type: "website",
      images: [ogImage(locale)],
    },
    alternates: {
      canonical: `/${locale}/booking`,
      languages: {
        en: "/en/booking",
        de: "/de/booking",
        "x-default": "/en/booking",
      },
    },
  };
}

// This route reads a route-only message namespace: see src/i18n/client-messages.ts.
export default routeMessages("booking");

import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE } from "@/lib/constants";
import { getTranslations } from "next-intl/server";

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
      images: [DEFAULT_OG_IMAGE],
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

export default function BookingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

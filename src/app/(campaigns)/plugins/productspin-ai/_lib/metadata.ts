import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE } from "@/lib/constants";
import type { ProductSpinLocale } from "./locale";

const PATHS = { en: "/plugins/productspin-ai", de: "/de/plugins/productspin-ai" };

const TEXT = {
  en: {
    title: "ProductSpin AI: 360° Product Spins for Shopify",
    description:
      "Turn product photos into AI product images and interactive 360° spin views that convert more visitors into buyers. Install free on Shopify.",
    ogTitle: "ProductSpin AI: AI product images & 360° spins for Shopify",
    ogDescription:
      "Turn product photos into AI product images and interactive 360° spin views that convert more visitors into buyers.",
    ogLocale: "en_US",
  },
  de: {
    title: "ProductSpin AI: 360°-Ansichten für Shopify",
    description:
      "Machen Sie aus Produktfotos KI-Produktbilder und interaktive 360°-Ansichten, die mehr Besucher zu Käufern machen. Kostenlos bei Shopify installieren.",
    ogTitle: "ProductSpin AI: KI-Produktbilder & 360°-Ansichten für Shopify",
    ogDescription:
      "Machen Sie aus Produktfotos KI-Produktbilder und interaktive 360°-Ansichten, die mehr Besucher zu Käufern machen.",
    ogLocale: "de_DE",
  },
};

export function productSpinMetadata(locale: ProductSpinLocale): Metadata {
  const text = TEXT[locale];
  return {
    title: text.title,
    description: text.description,
    alternates: {
      canonical: PATHS[locale],
      languages: { ...PATHS, "x-default": PATHS.en },
    },
    openGraph: {
      url: PATHS[locale],
      locale: text.ogLocale,
      siteName: "NAVEGaid",
      title: text.ogTitle,
      description: text.ogDescription,
      type: "website",
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE } from "@/lib/constants";
import SmoothScroll from "@/components/layout/SmoothScroll";

export const metadata: Metadata = {
  title: "ProductSpin AI: 360° Product Spins for Shopify",
  description:
    "Turn product photos into stunning AI images and interactive 360° spin views that convert more visitors into buyers. Install free on Shopify.",
  alternates: {
    canonical: "/plugins/productspin-ai",
  },
  openGraph: {
    url: "/plugins/productspin-ai",
    locale: "en_US",
    siteName: "NAVEGaid",
    title: "ProductSpin AI — AI Product Images & 360° Spins for Shopify",
    description:
      "Turn product photos into stunning AI images and interactive 360° spin views that convert more visitors into buyers.",
    type: "website",
    images: [DEFAULT_OG_IMAGE],
  },
};

export default function ProductSpinLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="font-geist antialiased">
      <SmoothScroll>{children}</SmoothScroll>
    </div>
  );
}

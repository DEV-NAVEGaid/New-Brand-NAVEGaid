import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE } from "@/lib/constants";
import SmoothScroll from "@/components/layout/SmoothScroll";

export const metadata: Metadata = {
  title: "Metaflow: custom Shopify forms to metafields",
  description:
    "Create custom Shopify forms with unlimited submissions and save customer input to metafields. Conditional logic, file uploads, OS 2.0 ready. Install free.",
  robots: {
    index: false,
    follow: false,
  },
  alternates: {
    canonical: "/plugins/metaflow",
  },
  openGraph: {
    url: "/plugins/metaflow",
    locale: "en_US",
    siteName: "NAVEGaid",
    title: "Metaflow: custom forms for Shopify",
    description:
      "Create custom forms with unlimited submissions and store customer input in Shopify metafields.",
    type: "website",
    images: [DEFAULT_OG_IMAGE],
  },
};

export default function CampaignLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="font-outfit antialiased">
      <SmoothScroll>{children}</SmoothScroll>
    </div>
  );
}

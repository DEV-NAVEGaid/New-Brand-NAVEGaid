import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE } from "@/lib/constants";
import SmoothScroll from "@/components/layout/SmoothScroll";

export const metadata: Metadata = {
  title: "Metaflow: Custom Shopify Forms to Metafields",
  description:
    "Create unlimited custom Shopify forms and save customer input to metafields. Conditional logic, file uploads, OS 2.0 ready. Install free.",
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
    title: "Metaflow – Custom Form for Shopify",
    description:
      "Create unlimited custom forms and store customer input in Shopify metafields for smarter workflows.",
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

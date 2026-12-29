import type { Metadata } from "next";
import { ogImage } from "@/lib/constants";
import { getTranslations } from "next-intl/server";
import StoriesHero from "./_components/stories/StoriesHero";
import StoriesSlider from "./_components/stories/StoriesSlider";
import StoriesMoments from "./_components/stories/StoriesMoments";
import StoriesFaq from "./_components/stories/StoriesFaq";
import CTA from "@/components/layout/CTA";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata.testimonials" });

  return {
    title: t("title"),
    description: t("description"),
    keywords: [
      "NAVEGaid client testimonials",
      "Shopify development reviews",
      "e-commerce success stories",
      "Shopify Plus client results",
    ],
    openGraph: {
      url: `/${locale}/testimonials`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: `${t("title")} - NAVEGaid`,
      description: t("description"),
      type: "website",
      images: [ogImage(locale)],
    },
    alternates: {
      canonical: `/${locale}/testimonials`,
      languages: {
        en: "/en/testimonials",
        de: "/de/testimonials",
        "x-default": "/en/testimonials",
      },
    },
  };
}

export default async function TestimonialsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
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
            name: locale === "de" ? "Kundenstimmen" : "Client Testimonials",
            item: `https://www.navegaid.com/${locale}/testimonials`,
          },
        ],
      },
    ],
  };

  return (
    // data-no-cascade: CascadeLinks would otherwise rewrite these buttons before the page hydrates.
    <main data-no-cascade className="screen-sections overflow-x-hidden bg-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* White hero: centred title that drifts up on scroll, avatar row */}
      <StoriesHero />

      {/* Sectional testimonial slider (replaces the reference's video carousel) */}
      <StoriesSlider />

      {/* Two-column written testimonials: the quotes the slider does not show */}
      <StoriesMoments />

      {/* FAQ accordion */}
      <StoriesFaq />

      {/* CTA - Book a Consultation */}
      <CTA />
    </main>
  );
}

import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE } from "@/lib/constants";
import { getTranslations } from "next-intl/server";
import dynamic from 'next/dynamic';
import Hero from "@/app/_components/Hero";
import Services from "@/app/_components/Services";
import TrustedBy from "@/app/_components/TrustedBy";
import ThemesBanner from "@/app/_components/ThemesBanner";
import ProblemPosition from "@/app/_components/ProblemPosition";
import CTA from "@/components/layout/CTA";
import SectionReveal from "@/components/ui/SectionReveal";
import { workGalleryProjects } from "@/lib/data/projects";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata.home" });

  return {
    title: t("title"),
    description: t("description"),
    keywords: [
      "Shopify Plus Partner",
      "e-commerce development agency",
      "Shopify website design",
      "online store development",
      "e-commerce conversion optimization",
      "custom Shopify theme",
      "web development agency",
    ],
    openGraph: {
      url: `/${locale}`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: `NAVEGaid - ${t("title")}`,
      description: t("description"),
      type: "website",
      images: [DEFAULT_OG_IMAGE],
    },
    alternates: {
      canonical: `/${locale}`,
      languages: {
        en: "/en",
        de: "/de",
        "x-default": "/en",
      },
    },
  };
}

// Lazy load heavy below-fold components
const Expertise = dynamic(() => import("@/app/_components/Expertise"), {
  loading: () => <div className="min-h-[600px] bg-white" />,
});

const WorkGallery = dynamic(() => import("@/app/_components/WorkGallery"), {
  loading: () => <div className="min-h-[500px] bg-bgDark" />,
});

const WhoWeAre = dynamic(() => import("@/app/_components/WhoWeAre"), {
  loading: () => <div className="min-h-[900px] bg-white" />,
});

const ProcessGrid = dynamic(() => import("@/app/_components/ProcessGrid"), {
  loading: () => <div className="min-h-[400px] bg-white" />,
});

// Four fashion and lifestyle stores for the 2x2 grid; the full list lives on About.
const FEATURED_WORK_IDS = ["2", "9", "8", "7"];
const featuredWork = FEATURED_WORK_IDS.flatMap((id) =>
  workGalleryProjects.filter((project) => project.id === id),
);

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata.home" });
  const tHero = await getTranslations({ locale, namespace: "Hero" });
  // Matches the h1 as served and as crawled.
  const headline = ["line1", "line2"].map((k) => tHero(`h1.${k}`)).join(" ");

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        // Same @id as the home entry in the layout's WebSite.hasPart, so both describe one page.
        "@id": `https://www.navegaid.com/${locale}#webpage`,
        url: `https://www.navegaid.com/${locale}`,
        name: t("title"),
        headline,
        description: t("description"),
        inLanguage: locale,
        isPartOf: { "@id": "https://www.navegaid.com/#website" },
        about: { "@id": "https://www.navegaid.com/#organization" },
        primaryImageOfPage: {
          "@type": "ImageObject",
          url: "https://www.navegaid.com/navegaid-shopify-plus-team-meeting.jpg",
        },
      },
    ],
  };

  return (
    <main className="screen-sections bg-white">
      {/* White base: sections mist in from white (SectionReveal) */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* Hero Section: no SectionReveal, it has its own entrance and must paint straight away */}
      <Hero />

      {/* The problem turning into our position: one pinned, scroll-scrubbed scene. No
          SectionReveal: it runs its own entrance, and the reveal's wrapper would fight the pin. */}
      <ProblemPosition />

      {/* Who we are: team introduction + liquid lens photo carousel */}
      <SectionReveal>
        <WhoWeAre />
      </SectionReveal>

      <SectionReveal>
        <Expertise />
      </SectionReveal>

      <SectionReveal>
        <TrustedBy />
      </SectionReveal>

      <SectionReveal>
        <Services />
      </SectionReveal>

      {/* Work Gallery - "Websites Built For Success" */}
      <SectionReveal>
        <WorkGallery works={featuredWork} />
      </SectionReveal>

      {/* Theme catalog banner */}
      <SectionReveal>
        <ThemesBanner />
      </SectionReveal>

      {/* How It Works - Process Steps */}
      <SectionReveal>
        <ProcessGrid />
      </SectionReveal>

      {/* CTA - Book a Consultation */}
      <SectionReveal>
        <CTA />
      </SectionReveal>
    </main>
  );
}

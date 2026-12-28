import type { Metadata } from "next";
import { ogImage } from "@/lib/constants";
import { getTranslations } from "next-intl/server";
import Expertise from "@/app/_components/Expertise";
import Hero from "@/app/_components/Hero";
import TrustedBy from "@/app/_components/TrustedBy";
// import ThemesBanner from "@/app/_components/ThemesBanner"; // hidden for now
import {
  CTA,
  ProblemPosition,
  ProcessGrid,
  SectionReveal,
  Services,
  WhoWeAre,
  WorkGallery,
} from "@/app/_components/HomeLate";
import {
  coverSrc,
  projectCases,
  projectCategories,
  shotSrc,
  type ProjectCase,
} from "@/lib/data/projectCases";
import { builtDe } from "@/lib/data/projectCasesDe";
import type { WorkCase } from "@/app/_components/WorkGallery";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata.home" });

  return {
    // Written out: the "%s | NAVEGaid" template sits in [locale]/layout, and Next applies a
    // template only to segments below the layout that defines it, not to this page.
    title: { absolute: `${t("title")} | NAVEGaid` },
    description: t("description"),
    // Keyword map 2026-11-19 (docs/seo/reports/keyword-recheck-2026-11-19.md): Semrush KD
    // under 15, no shopify.com/shopify.dev in the top 5, no directory or marketplace in the
    // top 3. "onlineshop erstellen lassen" sits at KD 15 and stays because the DE title uses it.
    keywords:
      locale === "de"
        ? [
            "onlineshop erstellen lassen",
            "webshop erstellen lassen",
            "online shop erstellen lassen",
            "shopify shop erstellen lassen",
            "shop erstellen lassen",
          ]
        : ["shopify development agency", "custom shopify plus development", "shopify store audit"],
    openGraph: {
      url: `/${locale}`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: `NAVEGaid - ${t("title")}`,
      description: t("description"),
      type: "website",
      images: [ogImage(locale)],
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





// "Our work": the stores with the fullest "What we built" lists lead; each industry tab
// lists every documented store in it. The full catalogue lives on /projects.
const FEATURED_WORK_SLUGS = [
  "atelier-of-faith",
  "kuvings-ch",
  "infinite-frames",
  "house-of-g-eve",
  "the-mala-market",
  "about-alexa",
  "monac-attar",
  "viennina",
];
// Tabs need at least three stores to be worth a click, which also keeps them to one row;
// "other" says nothing to a visitor.
const MIN_PER_TAB = 3;

function buildWork(locale: string) {
  const toCase = (p: ProjectCase): WorkCase => {
    const built = (locale === "de" && builtDe[p.slug]) || p.built;
    const mobile = p.shots.find((s) => s.kind === "home" && s.device === "mobile");
    return {
      slug: p.slug,
      client: p.client,
      category: p.category,
      image: mobile ? shotSrc(p.slug, mobile) : coverSrc(p.slug),
      lead: built[0],
      points: built.slice(1, 4),
    };
  };
  const documented = projectCases.filter((p) => p.cover && p.built.length > 0);
  const featured = FEATURED_WORK_SLUGS.flatMap((slug) => documented.filter((p) => p.slug === slug)).map(toCase);
  const byCategory = projectCategories
    .filter((c) => c !== "other")
    .map((category) => ({
      category,
      cases: documented
        .filter((p) => p.category === category)
        .sort((a, b) => b.built.length - a.built.length)
        .map(toCase),
    }))
    .filter((c) => c.cases.length >= MIN_PER_TAB);
  return { featured, byCategory };
}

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

      {/* Our work: industry tabs over a scrolling row of project cards */}
      <SectionReveal>
        <WorkGallery {...buildWork(locale)} />
      </SectionReveal>

      {/* Theme catalog banner: hidden for now; restore the import and this block to show it again.
      <SectionReveal>
        <ThemesBanner />
      </SectionReveal>
      */}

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

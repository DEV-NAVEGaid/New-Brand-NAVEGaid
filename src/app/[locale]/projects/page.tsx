import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { DEFAULT_OG_IMAGE } from "@/lib/constants";
import { projectCases } from "@/lib/data/projectCases";
import ProjectsGallery from "./_components/ProjectsGallery";
import CTA from "@/components/layout/CTA";
import { Link } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata.projects" });

  return {
    title: t("title"),
    description: t("description"),
    openGraph: {
      url: `/${locale}/projects`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: `${t("title")} - NAVEGaid`,
      description: t("description"),
      type: "website",
      images: [DEFAULT_OG_IMAGE],
    },
    alternates: {
      canonical: `/${locale}/projects`,
      languages: {
        en: "/en/projects",
        de: "/de/projects",
        "x-default": "/en/projects",
      },
    },
  };
}

export default async function ProjectsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "ProjectsPage" });

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: locale === "de" ? "Startseite" : "Home", item: `https://www.navegaid.com/${locale}` },
      { "@type": "ListItem", position: 2, name: t("eyebrow"), item: `https://www.navegaid.com/${locale}/projects` },
    ],
  };

  return (
    // data-no-cascade: CascadeLinks would otherwise rewrite these links before the page hydrates.
    <main data-no-cascade className="screen-sections min-h-svh bg-white text-[#111]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Hero: eyebrow, big statement, intro on the left and a CTA on the right */}
      <section data-screen="auto" className="px-page-6 sm:px-page-8 pt-36 pb-14 md:pt-44 md:pb-20">
        <p className="font-geist-mono text-xs uppercase tracking-[0.14em] text-neutral-500">{t("eyebrow")}</p>
        <h1 className="mt-3 max-w-[16ch] font-outfit text-[clamp(2.5rem,6vw,5.5rem)] font-medium leading-[1.02] tracking-[-0.035em]">
          {t("title")}
        </h1>
        <div className="mt-10 flex flex-col gap-8 md:mt-16 md:flex-row md:items-end md:justify-between">
          <p className="section-desc max-w-[44ch] font-geist text-neutral-600">{t("intro")}</p>
          <Link
            href="/contact"
            className="group inline-flex w-fit items-center gap-4 rounded-xs border border-neutral-300 py-2 pl-5 pr-2 font-geist text-sm text-[#111] transition-colors hover:border-[#111]"
          >
            <span>{t("contactCta")}</span>
            <span className="grid size-8 place-items-center rounded-xs bg-neutral-100 transition-colors group-hover:bg-[#111] group-hover:text-white">
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </span>
          </Link>
        </div>
      </section>

      {/* Filters, project grid and the quick-view modal */}
      <section className="px-page-6 sm:px-page-8 pb-24 md:pb-32">
        <ProjectsGallery projects={projectCases} />
      </section>

      {/* Closing CTA */}
      <CTA />
    </main>
  );
}

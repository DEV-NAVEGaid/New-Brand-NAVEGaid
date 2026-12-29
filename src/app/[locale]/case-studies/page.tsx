import type { Metadata } from "next";
import Image from "next/image";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { DEFAULT_OG_IMAGE } from "@/lib/constants";
import { caseStudies } from "@/lib/data/caseStudies";
import { testimonials } from "@/lib/data/testimonials";
import CTA from "@/components/layout/CTA";
import { Link } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata.caseStudies" });

  return {
    title: t("title"),
    description: t("description"),
    openGraph: {
      url: `/${locale}/case-studies`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: `${t("title")} - NAVEGaid`,
      description: t("description"),
      type: "website",
      images: [DEFAULT_OG_IMAGE],
    },
    alternates: {
      canonical: `/${locale}/case-studies`,
      languages: {
        en: "/en/case-studies",
        de: "/de/case-studies",
        "x-default": "/en/case-studies",
      },
    },
  };
}

// Outlined button with the arrow in its own small tile, as on the reference layout.
const boxButton =
  "group/btn inline-flex w-fit items-center gap-4 rounded-xs border border-black/15 bg-white py-1.5 pl-4 pr-1.5 font-geist text-sm text-[#111312] transition-colors hover:border-black/40";
const boxButtonIcon =
  "grid size-7 place-items-center rounded-xs bg-black/[0.06] transition-colors group-hover/btn:bg-[#111312] group-hover/btn:text-white";

// The three quotes shown under the case studies (ids from lib/data/testimonials).
const QUOTE_IDS = [5, 3, 6];

export default async function CaseStudiesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "CaseStudiesPage" });
  const tQuotes = await getTranslations({ locale, namespace: "TestimonialsPage.quotes" });
  const quotes = QUOTE_IDS.flatMap((id) => testimonials.filter((q) => q.id === id));
  const featuredStudies = caseStudies.slice(0, 3);
  const moreStudies = caseStudies.slice(3);
  const tAuto = await getTranslations({ locale, namespace: "CaseStudy" });
  const tFashion = await getTranslations({ locale, namespace: "FashionCaseStudyPage" });
  const seoStudies = [
    {
      href: "/case-studies/diagnostic-tools-store-seo",
      image: "/case-studies/car-workshop-diagnostic-bay.webp",
      eyebrow: tAuto("eyebrow"),
      title: tAuto("title"),
      stat: locale === "de" ? "3,4×" : "3.4×",
      statLabel: t("seoStatClicks"),
    },
    {
      href: "/case-studies/fashion-boutique-seo",
      image: "/case-studies/fashion-boutique-interior.webp",
      eyebrow: tFashion("eyebrow"),
      title: tFashion("title"),
      stat: locale === "de" ? "+60 %" : "+60%",
      statLabel: t("seoStatClicks"),
    },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: locale === "de" ? "Startseite" : "Home", item: `https://www.navegaid.com/${locale}` },
      { "@type": "ListItem", position: 2, name: t("eyebrow"), item: `https://www.navegaid.com/${locale}/case-studies` },
    ],
  };

  return (
    // data-no-cascade: CascadeLinks would otherwise rewrite these links before the page hydrates.
    <main data-no-cascade className="screen-sections min-h-svh bg-white text-[#111312]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Hero: eyebrow, statement, intro on the left and "All projects" on the right */}
      <section data-screen="auto" className="border-b border-black/10 px-page-6 sm:px-page-8 pt-32 pb-12 sm:pt-40 md:pb-16">
        <p className="font-geist-mono text-xs uppercase tracking-[0.14em] text-black/55">{t("eyebrow")}</p>
        <h1 className="mt-3 max-w-[18ch] font-outfit text-[clamp(2.5rem,5.5vw,5rem)] font-normal leading-[1.04] tracking-[-0.035em]">
          {t("title")}
        </h1>
        <div className="mt-10 flex flex-col gap-8 md:mt-16 md:flex-row md:items-end md:justify-between">
          <p className="section-desc max-w-[44ch] font-geist text-black/70">{t("intro")}</p>
          <Link href="/projects" className={boxButton}>
            <span>{t("allProjects")}</span>
            <span className={boxButtonIcon}>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </span>
          </Link>
        </div>
      </section>

      {/* Case studies: the top three as large rows (image and text swap sides), the rest as a
          two-column grid of cards with the study's lead stat. */}
      <section className="px-page-6 sm:px-page-8 py-20 md:py-28">
        <ul className="flex flex-col gap-24 md:gap-36">
          {featuredStudies.map((study, i) => {
            const flip = i % 2 === 1;
            return (
              <li key={study.slug} className="grid items-center gap-8 md:grid-cols-12 md:gap-10">
                <Link
                  href={`/case-studies/${study.slug}`}
                  aria-label={`${study.client}: ${t("readMore")}`}
                  className={`group relative block aspect-4/3 overflow-hidden rounded-xs bg-[#111312] md:col-span-6 ${
                    flip ? "md:order-2 md:col-start-7" : ""
                  }`}
                >
                  <Image
                    src={study.image}
                    alt={study.client}
                    fill
                    sizes="(min-width: 768px) 50vw, 100vw"
                    priority={i === 0}
                    className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                  />
                </Link>

                <div
                  className={`md:col-span-5 ${flip ? "md:order-1 md:col-start-1" : "md:col-start-8"}`}
                >
                  <p className="font-geist text-xs uppercase tracking-[0.12em] text-black/55">{study.client}</p>
                  <h2 className="mt-5 font-outfit text-2xl font-normal leading-[1.2] tracking-[-0.02em] sm:text-[2rem]">
                    {t(`items.${study.slug}.headline`)}
                  </h2>
                  <p className="mt-6 max-w-[52ch] font-geist text-base leading-relaxed text-black/65">
                    {t(`items.${study.slug}.body`)}
                  </p>
                  <div className="mt-8 flex flex-wrap gap-3">
                    <Link href={`/case-studies/${study.slug}`} className={boxButton}>
                      <span>{t("readMore")}</span>
                      <span className={boxButtonIcon}>
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </span>
                    </Link>
                    <a href={study.url} target="_blank" rel="noopener noreferrer" className={boxButton}>
                      <span>{t("visit")}</span>
                      <span className={boxButtonIcon}>
                        <ArrowUpRight className="size-3.5" aria-hidden="true" />
                      </span>
                    </a>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        {moreStudies.length > 0 && (
          <ul className="mt-24 grid gap-x-10 gap-y-16 md:mt-36 md:grid-cols-2 lg:gap-x-16">
            {moreStudies.map((study) => {
              const href = `/case-studies/${study.slug}`;
              const [stat] = t.raw(`items.${study.slug}.stats`) as { value: string; label: string }[];
              return (
                <li key={study.slug}>
                  <Link href={href} className="group block">
                    <div className="relative aspect-video overflow-hidden rounded-xs bg-[#111312]">
                      <Image
                        src={study.image}
                        alt={study.client}
                        fill
                        sizes="(min-width: 768px) 50vw, 100vw"
                        className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                      />
                    </div>
                    <h2 className="mt-7 max-w-[60ch] font-outfit text-lg leading-snug sm:text-xl">
                      {t(`items.${study.slug}.headline`)}
                    </h2>
                  </Link>
                  <div className="mt-6 flex items-end gap-4">
                    {stat && (
                      <p className="flex shrink-0 items-baseline gap-2">
                        <span className="font-geist text-5xl leading-none tracking-[-0.04em] sm:text-6xl">
                          {stat.value}
                        </span>
                        <span className="max-w-[18ch] font-geist text-sm leading-tight text-black/60">
                          {stat.label}
                        </span>
                      </p>
                    )}
                    <span aria-hidden="true" className="mb-2 h-px flex-1 bg-black/15" />
                    <Link
                      href={href}
                      className="group/read mb-1 inline-flex shrink-0 items-center gap-1.5 font-geist text-base text-black/80 transition-colors hover:text-black"
                    >
                      {t("readMore")}
                      <ArrowRight
                        className="size-4 transition-transform group-hover/read:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* SEO results: the two Search Console case studies, each on its own static route. */}
      <section className="border-t border-black/10 px-page-6 sm:px-page-8 py-20 md:py-28">
        <p className="section-eyebrow font-geist-mono uppercase tracking-[0.14em] text-eyebrow">{t("seoTitle")}</p>
        <ul className="mt-10 grid gap-x-10 gap-y-16 md:grid-cols-2 lg:gap-x-16">
          {seoStudies.map((study) => (
            <li key={study.href}>
              <Link href={study.href} className="group block">
                <div className="relative aspect-video overflow-hidden rounded-xs bg-[#111312]">
                  <Image
                    src={study.image}
                    alt=""
                    fill
                    sizes="(min-width: 768px) 50vw, 100vw"
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                  />
                </div>
                <p className="mt-7 font-geist text-xs uppercase tracking-[0.12em] text-black/55">{study.eyebrow}</p>
                <h2 className="mt-3 max-w-[60ch] font-outfit text-lg leading-snug sm:text-xl">{study.title}</h2>
              </Link>
              <div className="mt-6 flex items-end gap-4">
                <p className="flex shrink-0 items-baseline gap-2">
                  <span className="font-geist text-5xl leading-none tracking-[-0.04em] sm:text-6xl">{study.stat}</span>
                  <span className="max-w-[18ch] font-geist text-sm leading-tight text-black/60">{study.statLabel}</span>
                </p>
                <span aria-hidden="true" className="mb-2 h-px flex-1 bg-black/15" />
                <Link
                  href={study.href}
                  className="group/read mb-1 inline-flex shrink-0 items-center gap-1.5 font-geist text-base text-black/80 transition-colors hover:text-black"
                >
                  {t("readMore")}
                  <ArrowRight className="size-4 transition-transform group-hover/read:translate-x-0.5" aria-hidden="true" />
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Client quotes */}
      <section className="border-t border-black/10 px-page-6 sm:px-page-8 py-20 md:py-28">
        <p className="section-eyebrow font-geist-mono uppercase tracking-[0.14em] text-eyebrow">{t("testimonialsTitle")}</p>
        <ul className="mt-10 grid gap-6 md:grid-cols-3">
          {quotes.map((q) => (
            <li
              key={q.id}
              className="flex flex-col justify-between gap-10 rounded-xs border border-black/10 bg-[#f7f7f6] p-7"
            >
              <blockquote className="font-geist text-base leading-relaxed text-black/80">
                &ldquo;{tQuotes(String(q.id))}&rdquo;
              </blockquote>
              <div className="flex items-center gap-3">
                {q.avatarImage && (
                  <Image
                    src={q.avatarImage}
                    alt=""
                    width={40}
                    height={40}
                    className="size-10 rounded-full object-cover"
                  />
                )}
                <div className="font-geist text-sm">
                  <p className="text-[#111312]">{q.authorName}</p>
                  <p className="text-black/55">{q.authorRole}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Closing: more work, then the booking CTA */}
      <section className="border-t border-black/10 px-page-6 sm:px-page-8 py-20 md:py-28">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <h2 className="section-title tracking-[-0.02em] text-titleInk">{t("moreTitle")}</h2>
          <Link href="/projects" className={boxButton}>
            <span>{t("moreLink")}</span>
            <span className={boxButtonIcon}>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </span>
          </Link>
        </div>
      </section>

      <CTA />
    </main>
  );
}

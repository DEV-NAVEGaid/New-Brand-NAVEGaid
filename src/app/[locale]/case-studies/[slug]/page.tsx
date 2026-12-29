import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { caseStudies } from "@/lib/data/caseStudies";
import { testimonials } from "@/lib/data/testimonials";
import PillCta from "@/components/ui/PillCta";
import CTA from "@/components/layout/CTA";
import { Link } from "@/i18n/routing";

// Detail layout follows the reference agency case study: breadcrumb, statement title,
// stat row, client quote, then a sticky fact sheet beside the long-form story, and
// related case studies with a booking CTA at the end.

type Stat = { value: string; label: string };
type Point = { title: string; body: string };

export function generateStaticParams() {
  return caseStudies.map((study) => ({ slug: study.slug }));
}

const getStudy = (slug: string) => caseStudies.find((study) => study.slug === slug);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const study = getStudy(slug);
  if (!study) return {};

  const t = await getTranslations({ locale, namespace: "CaseStudiesPage" });
  const title = `${study.client}: ${t("eyebrow")}`;
  const description = t(`items.${slug}.body`);

  return {
    title,
    description,
    openGraph: {
      url: `/${locale}/case-studies/${slug}`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: t(`items.${slug}.title`),
      description,
      type: "article",
      images: [{ url: study.image }],
    },
    alternates: {
      canonical: `/${locale}/case-studies/${slug}`,
      languages: {
        en: `/en/case-studies/${slug}`,
        de: `/de/case-studies/${slug}`,
        "x-default": `/en/case-studies/${slug}`,
      },
    },
  };
}

const boxButton =
  "group/btn inline-flex w-fit items-center gap-4 rounded-xs border border-black/15 bg-white py-1.5 pl-4 pr-1.5 font-geist text-sm text-[#111312] transition-colors hover:border-black/40";
const boxButtonIcon =
  "grid size-7 place-items-center rounded-xs bg-black/[0.06] transition-colors group-hover/btn:bg-[#111312] group-hover/btn:text-white";
const sectionTitle = "section-title tracking-[-0.02em] text-titleInk";
const bodyText = "font-geist text-base leading-relaxed text-black/70 sm:text-[1.0625rem]";

export default async function CaseStudyPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const study = getStudy(slug);
  if (!study) notFound();

  const t = await getTranslations({ locale, namespace: "CaseStudiesPage" });
  const tQuotes = await getTranslations({ locale, namespace: "TestimonialsPage.quotes" });
  const item = (key: string) => t(`items.${slug}.${key}`);
  const stats = t.raw(`items.${slug}.stats`) as Stat[];
  const challengePoints = t.raw(`items.${slug}.challengePoints`) as Point[];
  const approachPoints = t.raw(`items.${slug}.approachPoints`) as string[];
  const quote = testimonials.find((q) => q.id === study.testimonialId);
  const related = caseStudies.filter((s) => s.slug !== slug).slice(0, 3);

  const url = `https://www.navegaid.com/${locale}/case-studies/${slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: locale === "de" ? "Startseite" : "Home", item: `https://www.navegaid.com/${locale}` },
          { "@type": "ListItem", position: 2, name: t("eyebrow"), item: `https://www.navegaid.com/${locale}/case-studies` },
          { "@type": "ListItem", position: 3, name: study.client, item: url },
        ],
      },
      {
        "@type": "Article",
        "@id": `${url}#article`,
        headline: item("title"),
        description: item("body"),
        inLanguage: locale,
        image: `https://www.navegaid.com${study.image}`,
        publisher: { "@id": "https://www.navegaid.com/#organization" },
        mainEntityOfPage: { "@type": "WebPage", "@id": url },
      },
    ],
  };

  const facts: { label: string; value: ReactNode }[] = [
    { label: t("detail.metaIndustry"), value: item("industry") },
    {
      label: t("detail.metaServices"),
      value: (
        <ul className="space-y-1">
          {study.services.map((s) => (
            <li key={s}>{t(`detail.services.${s}`)}</li>
          ))}
        </ul>
      ),
    },
    ...(study.platform ? [{ label: t("detail.metaPlatform"), value: study.platform }] : []),
    { label: t("detail.metaPartnership"), value: item("partnership") },
  ];

  return (
    // data-no-cascade: CascadeLinks would otherwise rewrite these links before the page hydrates.
    <main data-no-cascade className="min-h-svh bg-white text-[#111312]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Breadcrumb + statement title */}
      <section className="px-page-6 sm:px-page-8 pt-36 pb-12 md:pt-44 md:pb-16">
        <nav aria-label="Breadcrumb" className="font-geist text-sm text-black/55">
          <ol className="flex items-center gap-2">
            <li>
              <Link href="/case-studies" className="transition-colors hover:text-[#111312]">
                {t("detail.breadcrumb")}
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-[#111312]">{study.client}</li>
          </ol>
        </nav>
        <h1 className="mt-8 max-w-[22ch] font-outfit text-[clamp(2.25rem,5vw,4.5rem)] font-normal leading-[1.05] tracking-[-0.035em]">
          {item("title")}
        </h1>
      </section>

      {/* Cover: full bleed, edge to edge */}
      <section>
        <div className="relative aspect-4/3 overflow-hidden bg-[#111312] sm:aspect-16/9">
          <Image
            src={study.image}
            alt={study.client}
            fill
            priority
            sizes="100vw"
            className="object-cover object-top"
          />
        </div>
      </section>

      {/* Key stats */}
      <section className="px-page-6 sm:px-page-8 py-16 md:py-24">
        <ul className="grid gap-10 md:grid-cols-3 md:gap-0 md:divide-x md:divide-black/10">
          {stats.map((stat, i) => (
            <li key={i} className={`border-t border-black/10 pt-6 md:border-t-0 md:pt-0 ${i > 0 ? "md:pl-10" : ""} md:pr-10`}>
              <p className="font-geist text-[clamp(2.5rem,4.5vw,4rem)] font-normal leading-none tracking-[-0.04em]">
                {stat.value}
              </p>
              <p className="mt-4 max-w-[32ch] font-geist text-sm leading-relaxed text-black/60 sm:text-base">
                {stat.label}
              </p>
            </li>
          ))}
        </ul>
      </section>

      {/* Client quote */}
      {quote && (
        <section className="px-page-6 sm:px-page-8 pb-16 md:pb-24">
          <figure className="rounded-xs bg-[#f5f5f3] p-8 md:p-14">
            <blockquote className="max-w-[60ch] font-geist text-xl leading-[1.45] tracking-[-0.01em] text-[#111312] sm:text-2xl">
              &ldquo;{tQuotes(String(quote.id))}&rdquo;
            </blockquote>
            <figcaption className="mt-10 flex items-center gap-4">
              {quote.avatarImage && (
                <Image src={quote.avatarImage} alt="" width={48} height={48} className="size-12 rounded-full object-cover" />
              )}
              <div className="font-geist text-sm">
                <p className="text-[#111312]">{quote.authorName}</p>
                <p className="text-black/55">{quote.authorRole}</p>
              </div>
              {quote.logo && (
                <Image
                  src={quote.logo}
                  alt={study.client}
                  width={96}
                  height={40}
                  className="ml-auto h-8 w-auto max-w-24 object-contain"
                />
              )}
            </figcaption>
          </figure>
        </section>
      )}

      {/* Fact sheet (sticky) + story */}
      <section className="border-t border-black/10 px-page-6 sm:px-page-8 py-16 md:py-24">
        <div className="grid gap-14 lg:grid-cols-12 lg:gap-10">
          <aside className="lg:col-span-4 xl:col-span-3">
            <div className="lg:sticky lg:top-28">
              <dl className="divide-y divide-black/10 border-y border-black/10 font-geist text-sm">
                {facts.map((fact) => (
                  <div key={fact.label} className="grid grid-cols-[8rem_1fr] gap-4 py-4">
                    <dt className="text-black/55">{fact.label}</dt>
                    <dd className="text-[#111312]">{fact.value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href={study.url} target="_blank" rel="noopener noreferrer" className={boxButton}>
                  <span>{t("detail.visitWebsite")}</span>
                  <span className={boxButtonIcon}>
                    <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  </span>
                </a>
                <PillCta href={`/booking?source=case-study-${slug}&type=sidebar`} size="sm">
                  {t("detail.talk")}
                </PillCta>
              </div>
            </div>
          </aside>

          <article className="lg:col-span-8 lg:col-start-5 xl:col-span-7 xl:col-start-6">
            <h2 className={sectionTitle}>{t("detail.sectionIntro")}</h2>
            <p className={`mt-5 ${bodyText}`}>{item("intro")}</p>

            <h2 className={`mt-16 ${sectionTitle}`}>{t("detail.sectionChallenge")}</h2>
            <p className={`mt-5 ${bodyText}`}>{item("challenge")}</p>
            <ul className="mt-8 space-y-6">
              {challengePoints.map((point, i) => (
                <li key={i} className="grid grid-cols-[2rem_1fr] gap-2">
                  <span className="pt-0.5 font-geist text-sm tabular-nums text-black/40">0{i + 1}</span>
                  <div>
                    <p className="font-geist text-base font-medium text-[#111312]">{point.title}</p>
                    <p className={`mt-1.5 ${bodyText}`}>{point.body}</p>
                  </div>
                </li>
              ))}
            </ul>

            {/* Gallery */}
            <div className={`mt-14 grid gap-4 ${study.gallery.length > 1 ? "sm:grid-cols-2" : ""}`}>
              {study.gallery.map((shot) => (
                <div
                  key={shot.src}
                  className="relative aspect-4/3 overflow-hidden rounded-xs bg-[#e9e9e6]"
                >
                  {shot.mobile ? (
                    <div className="absolute inset-x-0 top-[8%] mx-auto aspect-9/19 w-[34%] min-w-36 overflow-hidden rounded-xs border-4 border-[#111312] bg-white shadow-xl">
                      <Image src={shot.src} alt={study.client} fill sizes="240px" className="object-cover object-top" />
                    </div>
                  ) : (
                    <Image
                      src={shot.src}
                      alt={study.client}
                      fill
                      sizes="(min-width: 1024px) 40vw, 100vw"
                      className="object-cover object-top"
                    />
                  )}
                </div>
              ))}
            </div>

            <h2 className={`mt-16 ${sectionTitle}`}>{t("detail.sectionApproach")}</h2>
            <p className={`mt-5 ${bodyText}`}>{item("approach")}</p>
            <ul className="mt-6 divide-y divide-black/10 border-y border-black/10">
              {approachPoints.map((point, i) => (
                <li key={i} className={`flex gap-4 py-4 ${bodyText}`}>
                  <ArrowRight className="mt-1 size-4 shrink-0 text-black/40" aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            <h2 className={`mt-16 ${sectionTitle}`}>{t("detail.sectionResult")}</h2>
            <p className={`mt-5 ${bodyText}`}>{item("result")}</p>
          </article>
        </div>
      </section>

      {/* Closing CTA */}
      <CTA />

      {/* Related case studies */}
      <section className="border-t border-black/10 px-page-6 sm:px-page-8 py-20 md:py-28">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <h2 className="section-title tracking-[-0.02em] text-titleInk">{t("detail.relatedTitle")}</h2>
          <Link href="/case-studies" className={boxButton}>
            <span>{t("detail.relatedLink")}</span>
            <span className={boxButtonIcon}>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </span>
          </Link>
        </div>
        <ul className="mt-12 grid gap-10 md:grid-cols-3 md:gap-6">
          {related.map((s) => {
            const firstStat = (t.raw(`items.${s.slug}.stats`) as Stat[])[0];
            return (
              <li key={s.slug}>
                <Link href={`/case-studies/${s.slug}`} className="group block">
                  <div className="relative aspect-4/3 overflow-hidden rounded-xs bg-[#111312]">
                    <Image
                      src={s.image}
                      alt={s.client}
                      fill
                      sizes="(min-width: 768px) 33vw, 100vw"
                      className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                    />
                  </div>
                  <p className="mt-5 font-geist text-xs uppercase tracking-[0.12em] text-black/55">
                    {s.client} · {t(`items.${s.slug}.industry`)}
                  </p>
                  <h3 className="mt-3 font-outfit text-lg leading-snug tracking-[-0.01em] group-hover:underline group-hover:underline-offset-4">
                    {t(`items.${s.slug}.title`)}
                  </h3>
                  <p className="mt-4 border-t border-black/10 pt-4 font-geist text-sm text-black/60">
                    <span className="text-[#111312]">{firstStat.value}</span> · {firstStat.label}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}

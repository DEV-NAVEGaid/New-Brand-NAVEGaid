import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { CASE_STUDY_PATH, CaseStudyReadout, CaseStudySpec } from "@/app/_components/CaseStudy";
import CTA from "@/components/layout/CTA";
import { Link } from "@/i18n/routing";
import { DEFAULT_OG_IMAGE, ogImage } from "@/lib/constants";
import { cn } from "@/lib/utils/cn";
import { enter } from "@/lib/utils/enter";
import CaseStudyMotion from "../_components/CaseStudyMotion";

interface Labelled {
  label: string;
  value: string;
}
interface Rung {
  name: string;
  range: string;
  rate: string;
  share: string;
  width: number;
  hot: boolean;
}
interface WorkItem {
  figure: string;
  title: string;
  body: string;
}
interface RankRow {
  search: string;
  before: string;
  after: string;
  change: string;
  from: number;
  to: number;
}
interface LanguageStat {
  label: string;
  value: string;
  detail: string;
}
interface Metric {
  label: string;
  value: string;
  was: string;
  delta: string;
}

const PUBLISHED = "2026-11-16";
// The position chart spans pages one to six of Google (positions 1 to 60, ten per page).
const LAST_POSITION = 60;
const PAGES = [1, 2, 3, 4, 5, 6];
const at = (position: number) => `${(position / LAST_POSITION) * 100}%`;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "CaseStudyPage.meta" });

  return {
    title: t("title"),
    description: t("description"),
    openGraph: {
      url: `/${locale}${CASE_STUDY_PATH}`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: `${t("title")} - NAVEGaid`,
      description: t("description"),
      type: "article",
      publishedTime: PUBLISHED,
      images: [ogImage(locale)],
    },
    alternates: {
      canonical: `/${locale}${CASE_STUDY_PATH}`,
      languages: {
        en: `/en${CASE_STUDY_PATH}`,
        de: `/de${CASE_STUDY_PATH}`,
        "x-default": `/en${CASE_STUDY_PATH}`,
      },
    },
  };
}

const label = "font-geist text-xs font-medium uppercase leading-snug tracking-[0.08em]";
const h2 = "text-balance font-outfit text-[32px] font-bold leading-[1.1] tracking-[-0.5px] text-slate-900 md:text-[44px]";
const body = "max-w-[62ch] font-geist text-base leading-relaxed text-slate-700 md:text-[17px]";
const note = "max-w-[72ch] font-geist text-sm leading-relaxed text-slate-600";
const shell = "mx-auto max-w-[1240px] px-4 sm:px-6 md:px-8";

export default async function DiagnosticToolsStoreSeoCaseStudy({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "CaseStudyPage" });
  const tShared = await getTranslations({ locale, namespace: "CaseStudy" });
  const url = `https://www.navegaid.com/${locale}${CASE_STUDY_PATH}`;

  const stat = t.raw("problem.stat") as Labelled;
  const queries = t.raw("problem.queries") as Array<{ query: string; position: string }>;
  const ladder = t.raw("problem.ladder") as Rung[];
  const photoBreak = [t.raw("photoBreak.first"), t.raw("photoBreak.second")] as Labelled[];
  const work = t.raw("work.items") as WorkItem[];
  const rows = t.raw("rankings.rows") as RankRow[];
  const total = t.raw("rankings.total") as RankRow;
  const spanish = t.raw("languages.spanish") as LanguageStat;
  const english = t.raw("languages.english") as LanguageStat;
  const caveats = t.raw("caveats.items") as string[];
  const [clicks] = tShared.raw("readout.metrics") as Metric[];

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
          { "@type": "ListItem", position: 2, name: t("meta.breadcrumb"), item: url },
        ],
      },
      {
        "@type": "Article",
        "@id": `${url}#article`,
        headline: tShared("title"),
        description: t("meta.description"),
        url,
        mainEntityOfPage: url,
        inLanguage: locale,
        datePublished: PUBLISHED,
        image: `https://www.navegaid.com${DEFAULT_OG_IMAGE.url}`,
        author: { "@id": "https://www.navegaid.com/#organization" },
        publisher: { "@id": "https://www.navegaid.com/#organization" },
        isPartOf: { "@id": "https://www.navegaid.com/#website" },
      },
    ],
  };

  // One search group: its name and change, then where it sat on Google before (grey) and
  // after (yellow), on a ruler of results pages one to six.
  const positionRow = (row: RankRow, isTotal = false) => (
    <li
      key={row.search}
      data-reveal
      className={cn("flex flex-col gap-3 py-5", isTotal ? "border-t-2 border-slate-900" : "border-t border-slate-200")}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className={cn("font-geist text-base text-slate-900", isTotal ? "font-semibold" : "font-medium")}>
          {row.search}
        </span>
        <span className="font-geist text-sm font-semibold text-green-700 tabular-nums">{row.change}</span>
      </div>
      <div aria-hidden data-move data-from={at(row.from)} className="relative h-6">
        <div className="absolute inset-x-0 top-1/2 grid -translate-y-1/2 grid-cols-6 overflow-hidden rounded-full">
          {PAGES.map((page) => (
            <span key={page} className={cn("h-1.5", page === 1 ? "bg-green-100" : page % 2 ? "bg-slate-100" : "bg-slate-200/70")} />
          ))}
        </div>
        <span
          data-line
          className="absolute top-1/2 left-(--a) h-0.5 w-(--w) -translate-y-1/2 bg-yellow-500"
          style={{ "--a": at(row.to), "--w": at(row.from - row.to) } as CSSProperties}
        />
        <span
          className="absolute top-1/2 size-3 -translate-1/2 rounded-full border-2 border-white bg-slate-400"
          style={{ left: at(row.from) }}
        />
        <span
          data-after
          className="absolute top-1/2 left-(--x) size-4 -translate-1/2 rounded-full border-2 border-white bg-yellow-500 shadow-[0_0_0_4px_rgb(234_179_8/0.2)]"
          style={{ "--x": at(row.to) } as CSSProperties}
        />
      </div>
      <p className="m-0 font-geist text-sm text-slate-600 tabular-nums">
        {t("rankings.head.before")} <span className="text-slate-900">{row.before}</span>
        <span aria-hidden className="mx-2 text-slate-300">→</span>
        {t("rankings.head.after")} <span className="font-semibold text-yellow-800">{row.after}</span>
      </p>
    </li>
  );

  return (
    <main className="overflow-x-clip bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <CaseStudyMotion>
        {/* Hero: the claim on the left, the workshop the shop sells to on the right. */}
        <section className="bg-bgDark pt-28 pb-16 md:pt-36 md:pb-24">
          <div className={cn(shell, "grid items-center gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16")}>
            <div className="flex flex-col gap-6 md:gap-8">
              <p className={cn(label, "enter-up text-[#8FA39A]")} style={enter(0)}>
                {t("eyebrow")}
              </p>
              <h1
                className="enter-up text-balance font-outfit text-[40px] font-semibold leading-[1.05] tracking-[-1px] text-[#DDE4DD] md:text-[60px] md:tracking-[-1.8px] xl:text-[68px]"
                style={enter(60)}
              >
                {tShared("title")}
              </h1>
              <p
                className="enter-up max-w-[58ch] font-geist text-base leading-relaxed text-[#BBCABF] md:text-lg"
                style={enter(120)}
              >
                {t("lede")}
              </p>
              <CaseStudySpec className="enter-up" style={enter(180)} />
            </div>

            <figure className="enter-up relative m-0" style={enter(120, { y: "24px" })}>
              <div className="relative aspect-[5/4] overflow-hidden rounded-2xl bg-mfDark sm:aspect-[16/11] lg:aspect-[4/5]">
                <Image
                  src="/case-studies/car-diagnostic-software-laptop-mechanic.webp"
                  alt=""
                  fill
                  priority
                  sizes="(min-width: 1024px) 560px, 100vw"
                  className="scale-115 object-cover object-[50%_62%]"
                  data-parallax
                />
              </div>
              {/* Phones get the same figure in the readout just below, so the photo stays clear there. */}
              <div className="absolute bottom-4 left-4 hidden flex-col gap-1.5 rounded-xl sm:flex border border-white/10 bg-bgDark/90 px-4 py-3 backdrop-blur-sm lg:-bottom-8 lg:-left-10 lg:px-5 lg:py-4">
                <span className={cn(label, "text-[#8FA39A]")}>{clicks.label}</span>
                <span className="font-outfit text-4xl font-semibold leading-none text-accentYellow tabular-nums lg:text-5xl">
                  {clicks.value}
                </span>
                <span className="flex items-center gap-2 font-geist text-sm text-[#8FA39A] tabular-nums">
                  {tShared("readout.was", { value: clicks.was })}
                  <span className="rounded border border-emerald/60 px-1.5 py-0.5 text-xs font-medium text-emerald">
                    {clicks.delta}
                  </span>
                </span>
              </div>
            </figure>
          </div>

          <div className={cn(shell, "mt-16 flex flex-col gap-6 md:mt-24")}>
            <div data-reveal>
              <CaseStudyReadout />
            </div>
            <div data-reveal className="grid gap-3 md:grid-cols-2 md:gap-10">
              <p className="font-geist text-base leading-relaxed text-[#BBCABF]">{t("weekly")}</p>
              <p className="font-geist text-sm leading-relaxed text-[#8FA39A]">{t("readoutNote")}</p>
            </div>
          </div>
        </section>

        {/* The problem: copy and the 81% figure stay put while the evidence scrolls by. */}
        <section aria-labelledby="problem-title" className="py-20 md:py-28">
          <div className={cn(shell, "grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20")}>
            <div className="flex flex-col gap-6 lg:sticky lg:top-28 lg:self-start">
              <h2 id="problem-title" className={h2}>
                {t("problem.title")}
              </h2>
              <p className={body}>{t("problem.p1")}</p>
              <p className="m-0 flex flex-col gap-2 border-l-4 border-yellow-500 pl-5">
                <span className="font-outfit text-6xl font-semibold leading-none text-slate-900 tabular-nums md:text-7xl">
                  {stat.value}
                </span>
                <span className="font-geist text-base text-slate-600">{stat.label}</span>
              </p>
            </div>

            <div className="flex flex-col gap-12">
              <div data-reveal className="flex flex-col gap-4 rounded-2xl border border-slate-200 p-5 md:p-8">
                <p className={cn(label, "text-slate-600")}>{t("problem.ladderLabel")}</p>
                <ul className="m-0 flex list-none flex-col gap-4 p-0">
                  {ladder.map((rung) => (
                    <li
                      key={rung.name}
                      className="grid grid-cols-[minmax(0,1fr)_3.5rem] items-center gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,10.5rem)_minmax(0,1fr)_3.5rem]"
                    >
                      <span className="col-span-full font-geist text-sm leading-snug text-slate-900 sm:col-span-1">
                        {rung.name}
                        <small className="block text-xs text-slate-500">{rung.range}</small>
                      </span>
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          aria-hidden
                          className={cn(
                            "h-3 w-(--w) min-w-0.5 flex-none rounded-[2px]",
                            rung.hot ? "bg-yellow-500" : "bg-slate-900",
                          )}
                          style={{ "--w": `calc((100% - 5rem) * ${rung.width})` } as CSSProperties}
                        />
                        <b className="font-geist text-sm font-semibold whitespace-nowrap text-slate-900 tabular-nums">
                          {rung.rate}
                        </b>
                      </span>
                      <span
                        className={cn(
                          "text-right font-geist text-sm tabular-nums",
                          rung.hot ? "font-semibold text-yellow-800" : "text-slate-600",
                        )}
                      >
                        {rung.share}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className={note}>{t("problem.ladderNote")}</p>
              </div>

              <div data-reveal className="flex flex-col gap-4">
                <p className={cn(label, "text-slate-600")}>{t("problem.queriesLabel")}</p>
                <ul className="m-0 list-none border-t border-slate-200 p-0">
                  {queries.map((q) => (
                    <li
                      key={q.query}
                      className="flex items-baseline justify-between gap-4 border-b border-slate-200 py-3 font-geist text-[15px] text-slate-800"
                    >
                      <span>{q.query}</span>
                      <span className="font-semibold whitespace-nowrap text-yellow-800 tabular-nums">{q.position}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Photo break: the click-rate gap between page one and page six, over the workshop. */}
        <section className="relative isolate flex min-h-[460px] items-end overflow-hidden bg-bgDark md:min-h-[620px]">
          <Image
            src="/case-studies/car-workshop-diagnostic-bay.webp"
            alt=""
            fill
            sizes="100vw"
            className="-z-10 object-cover"
            data-zoom
          />
          <div aria-hidden className="absolute inset-0 -z-10 bg-bgDark/55" />
          <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-2/3 bg-linear-to-t from-bgDark/90 to-transparent" />
          <div className={cn(shell, "w-full py-14 md:py-20")}>
            <div data-reveal className="flex flex-col gap-8">
              <dl className="m-0 grid max-w-3xl gap-6 sm:grid-cols-2 md:gap-12">
                {photoBreak.map((item, i) => (
                  <div key={item.value} className="flex flex-col gap-2">
                    <dt
                      className={cn(
                        "font-outfit text-[40px] font-semibold leading-none tabular-nums md:text-7xl",
                        i === 0 ? "text-accentYellow" : "text-white",
                      )}
                    >
                      {item.value}
                    </dt>
                    <dd className="m-0 font-geist text-sm text-[#DDE4DD] md:text-base">{item.label}</dd>
                  </div>
                ))}
              </dl>
              <p className="max-w-[46ch] font-outfit text-xl leading-snug font-medium text-white md:text-[28px]">
                {t("photoBreak.caption")}
              </p>
            </div>
          </div>
        </section>

        {/* What we did: intro and the team stay put, the six pieces of work scroll past. */}
        <section aria-labelledby="work-title" className="py-20 md:py-28">
          <div className={cn(shell, "grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20")}>
            <div className="flex flex-col gap-6 lg:sticky lg:top-28 lg:self-start">
              <h2 id="work-title" className={h2}>
                {t("work.title")}
              </h2>
              <p className={body}>{t("work.intro")}</p>
              <div className="relative mt-2 aspect-[4/3] overflow-hidden rounded-2xl bg-slate-100">
                <Image
                  src="/Pictures/navegaid-shopify-plus-experts.webp"
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 460px, 100vw"
                  className="object-cover"
                />
              </div>
            </div>

            <ol className="m-0 flex list-none flex-col p-0">
              {work.map((item, i) => (
                <li
                  key={item.title}
                  data-reveal
                  className="grid gap-x-6 gap-y-3 border-t border-slate-200 py-8 first:border-t-2 first:border-slate-900 sm:grid-cols-[3rem_minmax(0,1fr)]"
                >
                  <span className={cn(label, "pt-1.5 text-slate-500 tabular-nums")}>{String(i + 1).padStart(2, "0")}</span>
                  <div className="flex min-w-0 flex-col gap-3">
                    <span className="font-outfit text-[34px] leading-none font-semibold text-yellow-800 tabular-nums md:text-[40px]">
                      {item.figure}
                    </span>
                    <h3 className="font-outfit text-xl leading-snug font-bold text-slate-900 md:text-2xl">{item.title}</h3>
                    <p className="m-0 font-geist text-[15px] leading-relaxed text-slate-700 md:text-base">{item.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Results: where each search group sat on Google before and after. */}
        <section aria-labelledby="rank-title" className="bg-slate-50 py-20 md:py-28">
          <div className={cn(shell, "grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20")}>
            <div className="flex flex-col gap-6 lg:sticky lg:top-28 lg:self-start">
              <h2 id="rank-title" className={h2}>
                {t("rankings.title")}
              </h2>
              <p className={body}>{t("rankings.intro")}</p>
              <p className={note}>{t("rankings.note")}</p>
            </div>

            <div className="flex flex-col gap-12">
              <div className="flex flex-col gap-3">
                <div aria-hidden className="flex flex-col gap-2">
                  <span className={cn(label, "text-slate-600")}>{t("rankings.axis")}</span>
                  <div className="grid grid-cols-6 font-geist text-xs text-slate-500 tabular-nums">
                    {PAGES.map((page) => (
                      <span key={page} className={cn("border-l border-slate-300 pl-1.5", page === 1 && "font-semibold text-green-700")}>
                        {page}
                      </span>
                    ))}
                  </div>
                </div>
                <ul className="m-0 list-none p-0">
                  {rows.map((row) => positionRow(row))}
                  {positionRow(total, true)}
                </ul>
              </div>

              <div data-reveal className="flex flex-col gap-4">
                <h3 className="font-outfit text-xl leading-snug font-bold text-slate-900 md:text-2xl">{t("languages.title")}</h3>
                <dl className="m-0 grid gap-4 sm:grid-cols-2">
                  {[spanish, english].map((item, i) => (
                    <div
                      key={item.label}
                      className={cn(
                        "flex flex-col gap-2 rounded-2xl p-6",
                        i === 0 ? "bg-bgDark text-white" : "border border-slate-200 bg-white",
                      )}
                    >
                      <dt className={cn(label, i === 0 ? "text-[#8FA39A]" : "text-slate-600")}>{item.label}</dt>
                      <dd className="m-0 flex flex-col gap-1">
                        <span
                          className={cn(
                            "font-outfit text-5xl leading-none font-semibold tabular-nums",
                            i === 0 ? "text-accentYellow" : "text-slate-900",
                          )}
                        >
                          {item.value}
                        </span>
                        <span className={cn("font-geist text-sm", i === 0 ? "text-[#BBCABF]" : "text-slate-600")}>
                          {item.detail}
                        </span>
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className={note}>{t("languages.note")}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Honest limits of the comparison. */}
        <section aria-labelledby="caveat-title" className="py-20 md:py-28">
          <div className={cn(shell, "grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20")}>
            <h2 id="caveat-title" className={h2}>
              {t("caveats.title")}
            </h2>
            <ol className="m-0 flex list-none flex-col p-0">
              {caveats.map((item, i) => (
                <li
                  key={item}
                  data-reveal
                  className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-4 border-t border-slate-200 py-5 font-geist text-base leading-relaxed text-slate-700"
                >
                  <span className={cn(label, "pt-1 text-yellow-800 tabular-nums")}>{String(i + 1).padStart(2, "0")}</span>
                  {item}
                </li>
              ))}
            </ol>
          </div>
          <div className={cn(shell, "mt-14 md:mt-20")}>
            <div className="flex flex-col gap-4 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <p className={note}>{t("source")}</p>
              <Link
                href="/seo-package"
                className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-bgDark px-4 py-2.5 font-geist text-base font-medium text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-500"
              >
                {t("seoPackages")}
                <ArrowRight aria-hidden className="size-4" />
              </Link>
            </div>
          </div>
        </section>
      </CaseStudyMotion>

      <CTA />
    </main>
  );
}

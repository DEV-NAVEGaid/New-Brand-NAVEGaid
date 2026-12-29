import type { CSSProperties, ReactNode } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ReadoutMetrics, SpecCard, type Metric } from "@/app/_components/CaseStudy";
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
/** One 105-day window in the hero chart. `share` is its bar length against the longest bar. */
interface Period {
  label: string;
  detail: string;
  value: string;
  share: number;
}
interface WorkItem {
  figure: string;
  title: string;
  body: string;
}
interface MoveRow {
  name: string;
  before: string;
  after: string;
  change: string;
}
interface MarketRow extends MoveRow {
  from: number;
  to: number;
}
interface SalesRow {
  name: string;
  value: string;
  share: number;
  hot: boolean;
}
interface StatCard {
  label: string;
  value: string;
  detail: string;
}
/** A market's share of organic clicks, in percent, before and after. */
interface ShareRow {
  name: string;
  before: string;
  after: string;
  from: number;
  to: number;
}
interface DeviceRow {
  name: string;
  value: string;
  share: number;
}
interface ResultRow {
  name: string;
  period: string;
  impressions: string;
  clicks: string;
  ctr: string;
  position: string;
  after: boolean;
}

// One colour per market and per device, in row order. The middle tone stays quiet; the
// growing share (other markets, phones) gets the accent.
const MARKET_TONES = ["bg-white/30", "bg-emerald", "bg-accentYellow"];
const DEVICE_TONES = ["bg-accentYellow", "bg-white/30", "bg-emerald"];
/** The figures of a product-results row, in the order of the table's columns after the first. */
const RESULT_FIGURES = ["impressions", "clicks", "ctr", "position"] as const;

const PATH = "/case-studies/fashion-boutique-seo";
const PUBLISHED = "2026-12-02";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "FashionCaseStudyPage" });

  return {
    title: t("meta.title"),
    description: t("meta.description"),
    openGraph: {
      url: `/${locale}${PATH}`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: `${t("meta.title")} - NAVEGaid`,
      description: t("meta.description"),
      type: "article",
      publishedTime: PUBLISHED,
      images: [ogImage(locale)],
    },
    alternates: {
      canonical: `/${locale}${PATH}`,
      languages: {
        en: `/en${PATH}`,
        de: `/de${PATH}`,
        "x-default": `/en${PATH}`,
      },
    },
  };
}

const label = "font-geist text-xs font-medium uppercase leading-snug tracking-[0.08em]";
const h2 = "text-balance font-outfit text-[32px] font-bold leading-[1.1] tracking-[-0.5px] text-slate-900 md:text-[44px]";
const h3 = "font-outfit text-xl leading-snug font-bold text-slate-900 md:text-2xl";
const body = "max-w-[62ch] font-geist text-base leading-relaxed text-slate-700 md:text-[17px]";
const note = "max-w-[72ch] font-geist text-sm leading-relaxed text-slate-600";
const shell = "mx-auto max-w-[1240px] px-4 sm:px-6 md:px-8";
const split = "grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20";
const sticky = "flex flex-col gap-6 lg:sticky lg:top-28 lg:self-start";

export default async function FashionBoutiqueSeoCaseStudy({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "FashionCaseStudyPage" });
  const url = `https://www.navegaid.com/${locale}${PATH}`;

  const spec = t.raw("spec") as Labelled[];
  const metrics = t.raw("readout.metrics") as Metric[];
  const [clicks] = metrics;
  const periods = t.raw("chart.periods") as Period[];
  const stat = t.raw("brief.stat") as Labelled;
  const findings = t.raw("brief.findings") as Labelled[];
  const photoBreak = [t.raw("photoBreak.first"), t.raw("photoBreak.second")] as Labelled[];
  const work = t.raw("work.items") as WorkItem[];
  const markets = t.raw("growth.markets.rows") as MarketRow[];
  const marketsTotal = t.raw("growth.markets.total") as MoveRow;
  const shopping = t.raw("growth.shopping.rows") as MoveRow[];
  const sales = t.raw("growth.sales.rows") as SalesRow[];
  const also = [t.raw("growth.also.ai"), t.raw("growth.also.local")] as StatCard[];
  const shares = t.raw("reach.markets.rows") as ShareRow[];
  const devices = t.raw("reach.devices.rows") as DeviceRow[];
  const resultColumns = t.raw("reach.results.columns") as string[];
  const results = t.raw("reach.results.rows") as ResultRow[];
  const resultTypes = [...new Set(results.map((row) => row.name))];

  const topMarket = Math.max(...markets.map((row) => row.to));
  const ofTop = (clicksInMarket: number) => `${(clicksInMarket / topMarket) * 100}%`;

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
        headline: t("title"),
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

  // One measure: its name and change, an optional pair of bars, then the before and after figures.
  const moveRow = (row: MoveRow, bars?: ReactNode, isTotal = false) => (
    <li
      key={row.name}
      data-reveal
      className={cn("flex flex-col gap-3 py-5", isTotal ? "border-t-2 border-slate-900" : "border-t border-slate-200")}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className={cn("font-geist text-base text-slate-900", isTotal ? "font-semibold" : "font-medium")}>
          {row.name}
        </span>
        <span className="font-geist text-sm font-semibold text-green-700 tabular-nums">{row.change}</span>
      </div>
      {bars}
      <p className="m-0 font-geist text-sm text-slate-600 tabular-nums">
        {t("growth.before")} <span className="text-slate-900">{row.before}</span>
        <span aria-hidden className="mx-2 text-slate-300">→</span>
        {t("growth.after")} <span className="font-semibold text-yellow-800">{row.after}</span>
      </p>
    </li>
  );

  return (
    <main className="overflow-x-clip bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <CaseStudyMotion>
        {/* Hero: the claim on the left, the shop floor on the right. */}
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
                {t("title")}
              </h1>
              <p
                className="enter-up max-w-[58ch] font-geist text-base leading-relaxed text-[#BBCABF] md:text-lg"
                style={enter(120)}
              >
                {t("lede")}
              </p>
              <SpecCard spec={spec} className="enter-up" style={enter(180)} />
            </div>

            <figure className="enter-up relative m-0" style={enter(120, { y: "24px" })}>
              <div className="relative aspect-[5/4] overflow-hidden rounded-2xl bg-mfDark sm:aspect-[16/11] lg:aspect-[4/5]">
                <Image
                  src="/case-studies/fashion-boutique-clothing-rail.webp"
                  alt=""
                  fill
                  priority
                  sizes="(min-width: 1024px) 560px, 100vw"
                  className="scale-115 object-cover"
                  data-parallax
                />
              </div>
              {/* Phones get the same figure in the readout just below, so the photo stays clear there.
                  Hidden from screen readers: the readout already announces it. */}
              <div aria-hidden className="absolute bottom-4 left-4 hidden flex-col gap-1.5 rounded-xl sm:flex border border-white/10 bg-bgDark/90 px-4 py-3 backdrop-blur-sm lg:-bottom-8 lg:-left-10 lg:px-5 lg:py-4">
                <span className={cn(label, "text-[#8FA39A]")}>{clicks.label}</span>
                <span className="font-outfit text-4xl font-semibold leading-none text-accentYellow tabular-nums lg:text-5xl">
                  {clicks.value}
                </span>
                <span className="flex items-center gap-2 font-geist text-sm text-[#8FA39A] tabular-nums">
                  {t("readout.was", { value: clicks.was })}
                  <span className="rounded border border-emerald/60 px-1.5 py-0.5 text-xs font-medium text-emerald">
                    {clicks.delta}
                  </span>
                </span>
              </div>
            </figure>
          </div>

          <div className={cn(shell, "mt-16 flex flex-col gap-6 md:mt-24")}>
            <div
              data-reveal
              className="flex flex-col gap-6 rounded-2xl border border-white/10 bg-mfDark p-3 sm:p-5 md:gap-8 lg:p-8"
            >
              <div className={cn(label, "flex flex-wrap justify-between gap-x-4 gap-y-1 px-1 text-[#8FA39A] sm:px-0")}>
                <span className="flex items-center gap-2">
                  <span aria-hidden className="size-2 rounded-full bg-emerald" />
                  {t("readout.source")}
                </span>
                <span>{t("readout.windows")}</span>
              </div>

              <ReadoutMetrics metrics={metrics} was={(value) => t("readout.was", { value })} />

              {/* Same dates last year, the 105 days before, and the 105 days since the work started. */}
              <figure className="m-0 flex flex-col gap-5 px-1 sm:px-0">
                <figcaption className={cn(label, "text-[#8FA39A]")}>{t("chart.title")}</figcaption>
                <ul className="m-0 flex list-none flex-col gap-4 p-0">
                  {periods.map((period) => {
                    const current = period.share === 1;
                    return (
                      <li
                        key={period.detail}
                        className="grid items-center gap-x-6 gap-y-1.5 md:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]"
                      >
                        <span className={cn("font-geist text-sm leading-snug", current ? "text-white" : "text-[#BBCABF]")}>
                          {period.label}
                          <small className="block text-xs text-[#8FA39A] tabular-nums">{period.detail}</small>
                        </span>
                        <span className="flex min-w-0 items-center gap-3">
                          <span
                            aria-hidden
                            data-grow
                            className={cn("h-8 w-(--w) flex-none rounded-sm", current ? "bg-accentYellow" : "bg-white/25")}
                            style={{ "--w": `calc((100% - 5rem) * ${period.share})` } as CSSProperties}
                          />
                          <b
                            className={cn(
                              "font-outfit text-xl font-semibold whitespace-nowrap tabular-nums md:text-2xl",
                              current ? "text-accentYellow" : "text-white",
                            )}
                          >
                            {period.value}
                          </b>
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <p className="m-0 font-geist text-sm text-[#8FA39A]">{t("chart.source")}</p>
              </figure>
            </div>
            <div data-reveal className="grid gap-3 md:grid-cols-2 md:gap-10">
              <p className="font-geist text-base leading-relaxed text-[#BBCABF]">{t("yearCheck")}</p>
              <p className="font-geist text-sm leading-relaxed text-[#8FA39A]">{t("readoutNote")}</p>
            </div>
          </div>
        </section>

        {/* The brief: copy and the authority score stay put while the audit findings scroll by. */}
        <section aria-labelledby="brief-title" className="py-20 md:py-28">
          <div className={cn(shell, split)}>
            <div className={sticky}>
              <h2 id="brief-title" className={h2}>
                {t("brief.title")}
              </h2>
              <p className={body}>{t("brief.p1")}</p>
              <p className="m-0 flex flex-col gap-2 border-l-4 border-yellow-500 pl-5">
                <span className="font-outfit text-6xl font-semibold leading-none text-slate-900 tabular-nums md:text-7xl">
                  {stat.value}
                </span>
                <span className="font-geist text-base text-slate-600">{stat.label}</span>
              </p>
            </div>

            <div data-reveal className="flex flex-col gap-4 rounded-2xl border border-slate-200 p-5 md:p-8">
              <p className={cn(label, "text-slate-600")}>{t("brief.findingsLabel")}</p>
              <ul className="m-0 list-none border-t border-slate-200 p-0">
                {findings.map((finding) => (
                  <li
                    key={finding.label}
                    className="flex items-baseline justify-between gap-6 border-b border-slate-200 py-4 font-geist text-[15px] text-slate-800 md:text-base"
                  >
                    <span>{finding.label}</span>
                    <span className="font-outfit text-2xl font-semibold whitespace-nowrap text-yellow-800 tabular-nums md:text-[28px]">
                      {finding.value}
                    </span>
                  </li>
                ))}
              </ul>
              <p className={note}>{t("brief.note")}</p>
            </div>
          </div>
        </section>

        {/* Photo break: clicks a week before the work and at the end of the period, over the shop. */}
        <section className="relative isolate flex min-h-[460px] items-end overflow-hidden bg-bgDark md:min-h-[620px]">
          <Image
            src="/case-studies/fashion-boutique-interior.webp"
            alt=""
            fill
            sizes="100vw"
            className="-z-10 object-cover"
            data-zoom
          />
          {/* A bright shop interior, so the wash is heavier than on the automotive page. */}
          <div aria-hidden className="absolute inset-0 -z-10 bg-bgDark/70" />
          <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-2/3 bg-linear-to-t from-bgDark/90 to-transparent" />
          <div className={cn(shell, "w-full py-14 md:py-20")}>
            <div data-reveal className="flex flex-col gap-8">
              <dl className="m-0 grid max-w-3xl gap-6 sm:grid-cols-2 md:gap-12">
                {photoBreak.map((item, i) => (
                  <div key={item.value} className="flex flex-col gap-2">
                    <dt
                      className={cn(
                        "font-outfit text-[40px] font-semibold leading-none tabular-nums md:text-7xl",
                        i === 0 ? "text-white" : "text-accentYellow",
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

        {/* What we did: intro and the team stay put, the pieces of work scroll past. */}
        <section aria-labelledby="work-title" className="py-20 md:py-28">
          <div className={cn(shell, split)}>
            <div className={sticky}>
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
                    <h3 className={h3}>{item.title}</h3>
                    <p className="m-0 font-geist text-[15px] leading-relaxed text-slate-700 md:text-base">{item.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Results: new markets, shopping results, sales, then AI and local search. */}
        <section aria-labelledby="growth-title" className="bg-slate-50 py-20 md:py-28">
          <div className={cn(shell, split)}>
            <div className={sticky}>
              <h2 id="growth-title" className={h2}>
                {t("growth.title")}
              </h2>
              <p className={body}>{t("growth.intro")}</p>
              <p className={note}>{t("growth.note")}</p>
            </div>

            <div className="flex flex-col gap-16">
              <div className="flex flex-col gap-4">
                <h3 className={h3}>{t("growth.markets.title")}</h3>
                <ul className="m-0 list-none p-0">
                  {markets.map((row) =>
                    moveRow(
                      row,
                      <div aria-hidden className="flex flex-col gap-1">
                        <span className="h-1.5 w-(--w) rounded-full bg-slate-300" style={{ "--w": ofTop(row.from) } as CSSProperties} />
                        <span
                          data-grow
                          className="h-2.5 w-(--w) rounded-full bg-yellow-500"
                          style={{ "--w": ofTop(row.to) } as CSSProperties}
                        />
                      </div>,
                    ),
                  )}
                  {moveRow(marketsTotal, undefined, true)}
                </ul>
                <p className={note}>{t("growth.markets.note")}</p>
              </div>

              <div className="flex flex-col gap-4">
                <h3 className={h3}>{t("growth.shopping.title")}</h3>
                <ul className="m-0 list-none p-0">{shopping.map((row) => moveRow(row))}</ul>
                <p className={note}>{t("growth.shopping.note")}</p>
              </div>

              <div data-reveal className="flex flex-col gap-4">
                <h3 className={h3}>{t("growth.sales.title")}</h3>
                <ul className="m-0 flex list-none flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 md:p-8">
                  {sales.map((row) => (
                    <li
                      key={row.name}
                      className="grid items-center gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]"
                    >
                      <span className="font-geist text-sm leading-snug text-slate-900">{row.name}</span>
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          aria-hidden
                          data-grow
                          className={cn("h-3 w-(--w) flex-none rounded-[2px]", row.hot ? "bg-yellow-500" : "bg-slate-900")}
                          style={{ "--w": `calc((100% - 4.5rem) * ${row.share})` } as CSSProperties}
                        />
                        <b className="font-geist text-sm font-semibold whitespace-nowrap text-slate-900 tabular-nums">
                          {row.value}
                        </b>
                      </span>
                    </li>
                  ))}
                </ul>
                <p className={note}>{t("growth.sales.note")}</p>
              </div>

              <div data-reveal className="flex flex-col gap-4">
                <h3 className={h3}>{t("growth.also.title")}</h3>
                <dl className="m-0 grid gap-4 sm:grid-cols-2">
                  {also.map((item, i) => (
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
                <p className={note}>{t("growth.also.note")}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Where the organic clicks come from (page 4 of the client showcase): market and device
            split, then product results in web search, on the dark ground. */}
        <section aria-labelledby="reach-title" className="bg-bgDark py-20 md:py-28">
          <div className={cn(shell, "flex flex-col gap-10 md:gap-14")}>
            <div className="flex flex-col gap-5">
              <h2 id="reach-title" className={cn(h2, "text-white")}>
                {t("reach.title")}
              </h2>
              <p className="max-w-[62ch] font-geist text-base leading-relaxed text-[#BBCABF] md:text-[17px]">
                {t("reach.intro")}
              </p>
            </div>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
              {/* By market: one stacked bar per period (decorative), the figures in the table below it. */}
              <div data-reveal className="flex flex-col gap-6 rounded-2xl border border-white/10 bg-mfDark p-5 md:p-8">
                <h3 className="font-outfit text-xl leading-snug font-bold text-white md:text-2xl">
                  {t("reach.markets.title")}
                </h3>
                <div aria-hidden className="flex flex-col gap-3">
                  {(["from", "to"] as const).map((key) => (
                    <div key={key} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-3">
                      <span className={cn(label, "text-[#8FA39A]")}>
                        {key === "from" ? t("growth.before") : t("growth.after")}
                      </span>
                      <span data-grow className="flex h-8 overflow-hidden rounded-sm">
                        {shares.map((row, i) => (
                          <span
                            key={row.name}
                            className={cn("h-full w-(--w)", MARKET_TONES[i])}
                            style={{ "--w": `${row[key]}%` } as CSSProperties}
                          />
                        ))}
                      </span>
                    </div>
                  ))}
                </div>
                <table className="w-full border-collapse text-left font-geist text-sm md:text-[15px]">
                  <caption className="sr-only">{t("reach.markets.caption")}</caption>
                  <thead>
                    <tr className={cn(label, "text-[#8FA39A]")}>
                      <th scope="col" className="pb-3 font-medium">
                        {t("reach.markets.column")}
                      </th>
                      <th scope="col" className="pb-3 text-right font-medium">
                        {t("growth.before")}
                      </th>
                      <th scope="col" className="pb-3 text-right font-medium">
                        {t("growth.after")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {shares.map((row, i) => (
                      <tr key={row.name} className="border-t border-white/10">
                        <th scope="row" className="py-3 pr-4 font-normal text-[#DDE4DD]">
                          <span className="flex items-center gap-2.5">
                            <span aria-hidden className={cn("size-2.5 flex-none rounded-[2px]", MARKET_TONES[i])} />
                            {row.name}
                          </span>
                        </th>
                        <td className="py-3 text-right text-[#BBCABF] tabular-nums">{row.before}</td>
                        <td className="py-3 text-right font-semibold text-white tabular-nums">{row.after}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* By device: the period after the work only, as in the showcase. */}
              <div data-reveal className="flex flex-col gap-6 rounded-2xl border border-white/10 bg-mfDark p-5 md:p-8">
                <h3 className="font-outfit text-xl leading-snug font-bold text-white md:text-2xl">
                  {t("reach.devices.title")}
                </h3>
                <span aria-hidden data-grow className="flex h-8 overflow-hidden rounded-sm">
                  {devices.map((row, i) => (
                    <span
                      key={row.name}
                      className={cn("h-full w-(--w)", DEVICE_TONES[i])}
                      style={{ "--w": `${row.share}%` } as CSSProperties}
                    />
                  ))}
                </span>
                <dl className="m-0 flex flex-col font-geist text-sm md:text-[15px]">
                  {devices.map((row, i) => (
                    <div key={row.name} className="flex items-center justify-between gap-4 border-t border-white/10 py-3">
                      <dt className="flex items-center gap-2.5 text-[#DDE4DD]">
                        <span aria-hidden className={cn("size-2.5 flex-none rounded-[2px]", DEVICE_TONES[i])} />
                        {row.name}
                      </dt>
                      <dd className="m-0 font-semibold text-white tabular-nums">{row.value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="m-0 mt-auto font-outfit text-xl leading-snug font-medium text-accentYellow md:text-2xl">
                  {t("reach.devices.note")}
                </p>
              </div>
            </div>

            {/* Product results in web search: product snippets and merchant listings, before and after. */}
            <div data-reveal className="flex flex-col gap-5">
              <div className="flex flex-col gap-3">
                <h3 className="font-outfit text-xl leading-snug font-bold text-white md:text-2xl">
                  {t("reach.results.title")}
                </h3>
                <p className="m-0 max-w-[62ch] font-geist text-base leading-relaxed text-[#BBCABF]">
                  {t("reach.results.intro")}
                </p>
              </div>
              {/* Phones: one card per result type, each figure as before → after. */}
              <div className="flex flex-col gap-3 md:hidden">
                {resultTypes.map((name) => {
                  const [before, after] = results.filter((row) => row.name === name);
                  return (
                    <div key={name} className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-mfDark p-5">
                      <p className="m-0 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <span className="font-geist text-base font-medium text-white">{name}</span>
                        <span className="font-geist text-xs text-[#8FA39A]">
                          {before.period} → <span className="text-accentYellow">{after.period}</span>
                        </span>
                      </p>
                      <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-4">
                        {RESULT_FIGURES.map((key, i) => (
                          <div key={key} className="flex flex-col gap-1 border-t border-white/10 pt-3">
                            <dt className={cn(label, "text-[#8FA39A]")}>{resultColumns[i + 1]}</dt>
                            <dd className="m-0 font-geist text-sm text-[#BBCABF] tabular-nums">
                              {before[key]} <span aria-hidden className="text-white/40">→</span>{" "}
                              <b className="font-semibold text-white">{after[key]}</b>
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  );
                })}
              </div>
              <div className="hidden overflow-x-auto rounded-2xl border border-white/10 bg-mfDark md:block">
                <table className="w-full border-collapse text-left font-geist text-sm md:text-[15px]">
                  <caption className="sr-only">{t("reach.results.caption")}</caption>
                  <thead>
                    <tr className={cn(label, "text-[#8FA39A]")}>
                      {resultColumns.map((column, i) => (
                        <th
                          key={column}
                          scope="col"
                          className={cn("px-5 py-4 font-medium md:px-6", i > 0 && "text-right")}
                        >
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((row) => (
                      <tr
                        key={`${row.name}-${row.period}`}
                        className={cn("border-white/10", row.after ? "border-t" : "border-t-2 border-t-white/20")}
                      >
                        <th scope="row" className="px-5 py-3.5 font-normal md:px-6">
                          <span className={cn("block", row.after ? "text-white" : "text-[#DDE4DD]")}>{row.name}</span>
                          <span className={cn("block text-xs", row.after ? "text-accentYellow" : "text-[#8FA39A]")}>
                            {row.period}
                          </span>
                        </th>
                        {RESULT_FIGURES.map((key) => (
                          <td
                            key={key}
                            className={cn(
                              "px-5 py-3.5 text-right tabular-nums md:px-6",
                              row.after ? "font-semibold text-white" : "text-[#BBCABF]",
                            )}
                          >
                            {row[key]}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="m-0 max-w-[72ch] font-geist text-sm leading-relaxed text-[#8FA39A]">
                {t("reach.results.note")}
              </p>
            </div>

            <Link
              href="/seo-package"
              className="inline-flex items-center gap-2 self-start rounded-xs bg-white px-4 py-2.5 font-geist text-base font-medium text-[#111] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accentYellow"
            >
              {t("seoPackages")}
              <ArrowRight aria-hidden className="size-4" />
            </Link>
          </div>
        </section>
      </CaseStudyMotion>

      <CTA />
    </main>
  );
}

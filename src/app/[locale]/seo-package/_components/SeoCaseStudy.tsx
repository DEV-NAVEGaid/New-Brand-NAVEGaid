"use client";

import { useRef } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight } from "lucide-react";
import { useGSAP } from "@gsap/react";
import { useInView } from "react-intersection-observer";
import { gsap, offscreen } from "@/lib/utils/animation";
import { Link } from "@/i18n/routing";

/** Weekly organic clicks from the Search Console export (weeks start Monday). */
const WEEKS: Array<{ start: string; clicks: number; after: boolean }> = [
  { start: "2026-06-01", clicks: 27, after: false },
  { start: "2026-06-08", clicks: 30, after: false },
  { start: "2026-06-15", clicks: 30, after: false },
  { start: "2026-06-22", clicks: 41, after: false },
  { start: "2026-06-29", clicks: 32, after: false },
  { start: "2026-07-06", clicks: 32, after: false },
  { start: "2026-07-13", clicks: 40, after: false },
  { start: "2026-07-20", clicks: 38, after: false },
  { start: "2026-07-27", clicks: 66, after: true },
  { start: "2026-08-03", clicks: 79, after: true },
  { start: "2026-08-10", clicks: 83, after: true },
  { start: "2026-08-17", clicks: 87, after: true },
  { start: "2026-08-24", clicks: 114, after: true },
];
const Y_MAX = 120;
const Y_TICKS = [120, 80, 40, 0];
/** Index of the first week after the work started; the marker sits just before it. */
const FIRST_AFTER = WEEKS.findIndex((w) => w.after);

type StatId = "clicks" | "impressions" | "ctr" | "position";
/** 38-day totals, before vs after. */
const STATS: Array<{ id: StatId; now: number; was: number; kind: "int" | "compact" | "percent" | "decimal" }> = [
  { id: "clicks", now: 653, was: 194, kind: "int" },
  { id: "impressions", now: 25400, was: 16000, kind: "compact" },
  { id: "ctr", now: 0.026, was: 0.012, kind: "percent" },
  { id: "position", now: 22.1, was: 38.4, kind: "decimal" },
];

const FACTS = ["platform", "catalogue", "languages", "engagement"] as const;

function formatStat(value: number, kind: (typeof STATS)[number]["kind"], locale: string) {
  switch (kind) {
    case "compact":
      // Intl leaves German thousands uncompacted ("25.400"), so they are shortened here.
      return locale === "de"
        ? `${new Intl.NumberFormat("de", { maximumFractionDigits: 1 }).format(value / 1000)} Tsd.`
        : new Intl.NumberFormat(locale, {
            notation: "compact",
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
          }).format(value);
    case "percent":
      return new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(value);
    case "decimal":
      return new Intl.NumberFormat(locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(value);
    default:
      return new Intl.NumberFormat(locale).format(value);
  }
}

/**
 * Proof block under the pricing cards: one client's Search Console numbers,
 * 38 days before vs 38 days after, plus the weekly clicks as a bar chart.
 */
export function SeoCaseStudy() {
  const t = useTranslations("SeoPackagePage.caseStudy");
  const locale = useLocale();
  const sectionRef = useRef<HTMLElement>(null);
  const { ref: inViewRef, inView } = useInView({ threshold: 0.15, triggerOnce: true });

  const dayMonth = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, { day: "numeric", month: "short", timeZone: "UTC" });

  useGSAP(
    () => {
      if (!inView || !sectionRef.current) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.from(offscreen(gsap.utils.toArray<HTMLElement>("[data-case-reveal]")), {
        opacity: 0,
        y: 24,
        duration: 0.7,
        stagger: 0.08,
        ease: "power3.out",
        clearProps: "transform",
      });
      gsap.from(gsap.utils.toArray<HTMLElement>("[data-case-bar]"), {
        scaleY: 0,
        transformOrigin: "50% 100%",
        duration: 0.9,
        stagger: 0.04,
        delay: 0.2,
        ease: "power3.out",
        clearProps: "transform",
      });
    },
    { scope: sectionRef, dependencies: [inView] },
  );

  return (
    <section
      data-no-cascade
      className="bg-white py-20 text-[#171719] md:py-28"
      ref={(el) => {
        sectionRef.current = el;
        inViewRef(el);
      }}
    >
      <div className="px-page-9">
        {/* Intro: title left, summary + facts right */}
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div data-case-reveal>
            <p className="section-eyebrow font-geist-mono font-medium uppercase tracking-[1.2px] text-eyebrow">
              {t("eyebrow")}
            </p>
            <h2 className="section-title mt-3 max-w-[16ch] text-balance tracking-[-1.2px] text-titleInk md:tracking-[-2px]">
              {t("title")}
            </h2>
          </div>

          <div data-case-reveal className="flex flex-col items-start">
            <p className="section-desc font-geist text-black/60">{t("intro")}</p>

            <dl className="mt-6 grid w-full grid-cols-1 overflow-hidden rounded-xs border border-black/10 bg-white sm:grid-cols-2">
              {FACTS.map((id, i) => (
                <div
                  key={id}
                  className={`border-black/10 px-5 py-4 ${i > 0 ? "border-t" : ""} ${
                    i === 1 ? "sm:border-t-0" : ""
                  } ${i % 2 === 1 ? "sm:border-l" : ""}`}
                >
                  <dt className="font-geist text-[12px] uppercase tracking-[1px] text-black/55">
                    {t(`facts.${id}.label`)}
                  </dt>
                  <dd className="mt-1.5 flex items-center gap-2 font-geist text-[16px] font-medium">
                    {id === "platform" && (
                      <Image
                        src="/logos/shopify-partner-web-development-logo.svg"
                        alt=""
                        width={18}
                        height={20}
                        unoptimized
                      />
                    )}
                    {t(`facts.${id}.value`)}
                  </dd>
                </div>
              ))}
            </dl>

            <Link
              href="/case-studies"
              className="group mt-6 inline-flex items-center gap-2 rounded-xs bg-[#171719] px-4 py-2.5 font-geist text-[15px] font-medium text-white transition-colors hover:bg-black"
            >
              {t("cta")}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </div>
        </div>

        {/* Results panel */}
        <div
          data-case-reveal
          className="mt-14 rounded-xs border border-black/10 bg-white p-5 md:mt-16 md:p-8"
        >
          <div className="flex flex-col gap-2 font-geist text-[12px] uppercase tracking-[1px] md:flex-row md:items-center md:justify-between">
            <p className="flex items-center gap-2 text-black/70">
              <span className="size-2 rounded-full bg-emerald" aria-hidden />
              {t("source")}
            </p>
            <p className="text-black/55">{t("periods")}</p>
          </div>

          {/* Before/after stats */}
          <div className="mt-6 grid grid-cols-2 overflow-hidden rounded-xs border border-black/10 lg:grid-cols-4">
            {STATS.map((stat, i) => (
              <div
                key={stat.id}
                className={`border-black/10 p-4 md:p-5 ${i % 2 === 1 ? "border-l" : ""} ${
                  i >= 2 ? "border-t lg:border-t-0" : ""
                } ${i === 2 ? "lg:border-l" : ""}`}
              >
                <p className="font-geist text-[12px] uppercase tracking-[1px] text-black/60">
                  {t(`stats.${stat.id}.label`)}
                </p>
                <p className="mt-2 font-outfit text-[36px] font-normal leading-none tracking-[-1px] text-titleInk md:text-[48px]">
                  {formatStat(stat.now, stat.kind, locale)}
                </p>
                <p className="mt-2 font-geist text-[14px] text-black/55">
                  {t("was", { value: formatStat(stat.was, stat.kind, locale) })}
                </p>
                <span className="mt-2 inline-block rounded-xs border border-emerald/50 px-1.5 py-0.5 font-geist text-[12px] text-[#047857]">
                  {t(`stats.${stat.id}.delta`)}
                </span>
              </div>
            ))}
          </div>

          {/* Weekly clicks chart */}
          <p className="mt-10 font-geist text-[12px] uppercase tracking-[1px] text-black/60">
            {t("chartTitle")}
          </p>

          <figure className="mt-6" aria-label={t("chartLabel")}>
            <div className="flex">
              {/* Y axis */}
              <div className="relative mr-2 h-[220px] w-6 shrink-0 md:h-[240px]" aria-hidden>
                {Y_TICKS.map((tick) => (
                  <span
                    key={tick}
                    className="absolute right-0 -translate-y-1/2 font-geist text-[11px] text-black/55"
                    style={{ top: `${100 - (tick / Y_MAX) * 100}%` }}
                  >
                    {tick}
                  </span>
                ))}
              </div>

              <div className="min-w-0 flex-1">
                <div className="relative h-[220px] border-b border-black/25 md:h-[240px]" aria-hidden>
                  {/* Gridlines */}
                  {Y_TICKS.slice(0, -1).map((tick) => (
                    <span
                      key={tick}
                      className="absolute inset-x-0 h-px bg-black/10"
                      style={{ top: `${100 - (tick / Y_MAX) * 100}%` }}
                    />
                  ))}

                  {/* "Work starts" marker between the last before-week and the first after-week */}
                  <div
                    className="absolute inset-y-0 z-10 border-l border-dashed border-accentBlue"
                    style={{ left: `${(FIRST_AFTER / WEEKS.length) * 100}%` }}
                  >
                    <span className="absolute right-1.5 top-2 hidden whitespace-nowrap text-right font-geist text-[10px] font-medium leading-tight text-blue-600 sm:block md:text-[11px]">
                      {t("workStartsDate")}
                      <br />
                      {t("workStarts")}
                    </span>
                  </div>

                  {/* Bars */}
                  <div className="absolute inset-0 flex items-end">
                    {WEEKS.map((week) => (
                      <div key={week.start} className="flex h-full flex-1 flex-col justify-end px-[3px] md:px-2 lg:px-3">
                        <span
                          className={`mb-1 text-center font-geist text-[9px] md:text-[11px] ${
                            week.after ? "font-semibold text-titleInk" : "text-black/55"
                          }`}
                        >
                          {week.clicks}
                        </span>
                        <div
                          data-case-bar
                          className={`w-full rounded-t-[2px] ${week.after ? "bg-accentBlue" : "bg-slate-300"}`}
                          style={{ height: `${(week.clicks / Y_MAX) * 100}%` }}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* X axis */}
                <div className="mt-2 flex" aria-hidden>
                  {WEEKS.map((week, i) => (
                    <span
                      key={week.start}
                      className={`flex-1 text-center font-geist text-[9px] text-black/55 md:text-[11px] ${
                        i % 2 === 1 ? "invisible sm:visible" : ""
                      }`}
                    >
                      {dayMonth.format(new Date(week.start))}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <figcaption className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 font-geist text-[13px] text-black/60 md:text-[14px]">
              <span className="flex items-center gap-2">
                <span className="size-2.5 rounded-[2px] bg-slate-300" aria-hidden />
                {t("legendBefore")}
              </span>
              <span className="flex items-center gap-2">
                <span className="size-2.5 rounded-[2px] bg-accentBlue" aria-hidden />
                {t("legendAfter")}
              </span>
              <span>{t("legendNote")}</span>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}

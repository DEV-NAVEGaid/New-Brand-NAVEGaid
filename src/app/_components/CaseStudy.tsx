import type { CSSProperties } from "react";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils/cn";
import GrowBars from "./GrowBars";

export const CASE_STUDY_PATH = "/case-studies/diagnostic-tools-store-seo";

export interface Metric {
  label: string;
  value: string;
  was: string;
  delta: string;
}

// Search Console clicks per week (weeks starting Monday, 1 Jun to 24 Aug 2026).
const WEEKLY_CLICKS = [27, 30, 30, 41, 32, 32, 40, 38, 66, 79, 83, 87, 114];
// The work started on Sat 25 Jul, in the 8th week; the 9th week is the first after it.
const FIRST_WEEK_AFTER = 8;
const MARKER_LEFT = `${((7 + 5 / 7) / WEEKLY_CLICKS.length) * 100}%`;
const Y_MAX = 120;
const Y_TICKS = [0, 40, 80, 120];

const label = "font-geist text-xs font-medium uppercase leading-snug tracking-[0.08em] text-[#8FA39A]";

// Spec values shown with their logo next to the name.
const SPEC_LOGOS: Record<string, string> = { Shopify: "/logos/shopify-partner-web-development-logo.svg" };

/** Project facts (platform, catalogue, languages, dates) as a white card. Each case study passes its own rows. */
export function SpecCard({
  spec,
  className,
  style,
}: {
  spec: Array<{ label: string; value: string }>;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <dl
      className={cn(
        "m-0 grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-slate-200 shadow-[0_12px_32px_-12px_rgb(0_0_0/0.5)]",
        className,
      )}
      style={style}
    >
      {spec.map((item) => (
        <div key={item.label} className="flex min-w-0 flex-col gap-1.5 bg-white px-4 py-3.5 md:px-5 md:py-4">
          <dt className="font-geist text-xs font-medium uppercase leading-snug tracking-[0.08em] text-slate-500">
            {item.label}
          </dt>
          <dd className="m-0 flex items-center gap-2 font-geist text-base font-semibold text-slate-900">
            {SPEC_LOGOS[item.value] && (
              <Image src={SPEC_LOGOS[item.value]} alt="" width={22} height={22} className="size-[22px] shrink-0" unoptimized />
            )}
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** The automotive case study's facts card: on the SEO packages page and in that case study's hero. */
export function CaseStudySpec({ className, style }: { className?: string; style?: CSSProperties }) {
  const t = useTranslations("CaseStudy");
  return <SpecCard spec={t.raw("spec") as Array<{ label: string; value: string }>} className={className} style={style} />;
}

/** Before/after figures as a row of cells on the dark readout card. `was` words the earlier value. */
export function ReadoutMetrics({ metrics, was }: { metrics: Metric[]; was: (value: string) => string }) {
  return (
    <dl className="m-0 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/10 bg-white/10 lg:grid-cols-4">
      {metrics.map((m) => (
        <div key={m.label} className="flex min-w-0 flex-col gap-2 bg-mfDark p-3 sm:p-5">
          <dt className={label}>{m.label}</dt>
          <dd className="m-0 flex flex-col items-start gap-2 tabular-nums">
            <span className="font-outfit text-[28px] font-semibold leading-none text-accentYellow sm:text-4xl lg:text-5xl">
              {m.value}
            </span>
            <span className="font-geist text-sm text-[#8FA39A]">{was(m.was)}</span>
            <span className="rounded border border-emerald/60 px-2 py-1 font-geist text-xs font-medium text-emerald">
              {m.delta}
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** The Search Console before/after readout with the weekly clicks chart: on the SEO packages page and atop the case study. */
export function CaseStudyReadout() {
  const t = useTranslations("CaseStudy");
  const metrics = t.raw("readout.metrics") as Metric[];
  const weeks = t.raw("chart.weeks") as string[];
  const [markerDate, markerText] = t.raw("chart.marker") as [string, string];

  return (
    <div className="flex flex-col gap-6 rounded-2xl border border-white/10 bg-mfDark p-3 sm:p-5 md:gap-8 lg:p-8">
      <div className={cn(label, "flex flex-wrap justify-between gap-x-4 gap-y-1 px-1 sm:px-0")}>
        <span className="flex items-center gap-2">
          <span aria-hidden className="size-2 rounded-full bg-emerald" />
          {t("readout.source")}
        </span>
        <span>{t("readout.windows")}</span>
      </div>

      <ReadoutMetrics metrics={metrics} was={(value) => t("readout.was", { value })} />

      <figure className="m-0 flex flex-col gap-3 px-1 sm:px-0">
        <p className={label}>{t("chart.title")}</p>
        <div role="img" aria-label={t("chart.label")} className="relative mt-5 ml-8 h-[180px] md:h-[220px]">
          {Y_TICKS.map((tick) => (
            <div key={tick} className="absolute inset-x-0 border-t border-white/10" style={{ bottom: `${(tick / Y_MAX) * 100}%` }}>
              <span className="absolute right-full mr-2 -translate-y-1/2 font-geist text-[11px] leading-none text-[#8FA39A] tabular-nums">
                {tick}
              </span>
            </div>
          ))}
          {/* Before the bars, so bars and their numbers paint over the line where they meet. */}
          <div className="absolute inset-y-0 border-l-2 border-dashed border-accentYellow" style={{ left: MARKER_LEFT }}>
            <span className="absolute top-[6%] right-2 whitespace-nowrap text-right font-geist text-[11px] font-medium leading-tight text-accentYellow">
              {markerDate}
              <br />
              {markerText}
            </span>
          </div>
          <GrowBars className="absolute inset-0 grid grid-cols-13 items-end">
            {WEEKLY_CLICKS.map((clicks, i) => {
              const after = i >= FIRST_WEEK_AFTER;
              return (
                <div
                  key={weeks[i]}
                  data-bar
                  className={cn(
                    "relative h-(--h) w-2/3 justify-self-center rounded-t-sm",
                    after ? "bg-accentYellow" : "bg-white/25",
                  )}
                  style={{ "--h": `${(clicks / Y_MAX) * 100}%` } as CSSProperties}
                >
                  <span
                    className={cn(
                      "absolute bottom-full left-1/2 -translate-x-1/2 pb-1 font-geist text-[11px] font-medium leading-none tabular-nums",
                      after ? "text-white" : "text-[#8FA39A]",
                    )}
                  >
                    {clicks}
                  </span>
                </div>
              );
            })}
          </GrowBars>
        </div>
        <div aria-hidden className="ml-8 grid grid-cols-13 border-t border-white/40 pt-2">
          {weeks.map((week) => (
            <span
              key={week}
              className="whitespace-nowrap text-center font-geist text-[11px] leading-none text-[#8FA39A] max-md:even:invisible"
            >
              {week}
            </span>
          ))}
        </div>
        <figcaption className="mt-1 flex flex-wrap gap-x-5 gap-y-1 font-geist text-sm text-[#8FA39A]">
          <span className="flex items-center gap-2">
            <span aria-hidden className="size-3 rounded-sm bg-white/25" />
            {t("chart.before")}
          </span>
          <span className="flex items-center gap-2">
            <span aria-hidden className="size-3 rounded-sm bg-accentYellow" />
            {t("chart.after")}
          </span>
          <span>{t("chart.source")}</span>
        </figcaption>
      </figure>
    </div>
  );
}

/** SEO packages page teaser: the headline result and the readout, linking to the full case study. */
export default function CaseStudy() {
  const t = useTranslations("CaseStudy");

  return (
    <section aria-labelledby="case-study-title" className="bg-bgDark pb-16 md:pb-24">
      <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-10 border-t border-white/10 pt-12 md:gap-12 md:pt-16">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start lg:gap-16">
            <div className="flex flex-col gap-4">
              <p className={label}>{t("eyebrow")}</p>
              <h2
                id="case-study-title"
                className="text-balance font-outfit text-3xl font-bold leading-tight text-white sm:text-4xl md:text-[42px] lg:text-h2"
              >
                {t("title")}
              </h2>
            </div>
            <div className="flex flex-col items-start gap-6">
              <p className="max-w-[60ch] font-geist text-base leading-relaxed text-[#BBCABF] md:text-lg">{t("teaser")}</p>
              <CaseStudySpec className="w-full" />
              <Link
                href={CASE_STUDY_PATH}
                className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 font-geist text-base font-medium tracking-[0.16px] text-[#111] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accentYellow"
              >
                {t("cta")}
                <ArrowRight aria-hidden className="size-4" />
              </Link>
            </div>
          </div>
          <CaseStudyReadout />
        </div>
      </div>
    </section>
  );
}

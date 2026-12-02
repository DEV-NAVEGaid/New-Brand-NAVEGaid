import { useTranslations } from "next-intl";
import { ArrowDown, ArrowRight } from "lucide-react";
import { enter } from "@/lib/utils/enter";
import { SEO_PLANS } from "@/lib/data/seoPackages";

/**
 * Editorial hero: small "+" eyebrow, oversized left-aligned headline, copy and
 * CTAs in the right column, then a hairline-ruled fact strip — sharp corners,
 * no cards, everything sits on one grid.
 */
export function SeoHero() {
  const t = useTranslations("SeoPackagePage.hero");
  const tPlans = useTranslations("SeoPackagePage.plans");
  const tCompare = useTranslations("SeoPackagePage.compare");

  const minTerm = tCompare("values.threeMonths");
  const facts = [
    { value: String(SEO_PLANS.length).padStart(2, "0"), label: t("stats.tiers") },
    { value: `${SEO_PLANS[0].price}${tPlans("period")}`, label: t("stats.from") },
    { value: minTerm, label: t("stats.term") },
    { value: SEO_PLANS[SEO_PLANS.length - 1].hours, label: t("stats.hours") },
  ];

  return (
    <section className="relative overflow-hidden bg-[#0D1F1F] pt-28 text-[#FAFAFA] md:pt-40">
      {/* Soft accent glow, top right — the only colour in the band. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-40 -top-40 h-[560px] w-[560px] rounded-full opacity-40 blur-3xl"
        style={{ background: "radial-gradient(closest-side, rgba(59,130,246,0.55), transparent)" }}
      />

      <div className="relative px-page-9">
        <div className="grid gap-10 md:grid-cols-12 md:items-end md:gap-8">
          {/* Eyebrow shares the headline's column so the 12px gap holds whatever the right column's height. */}
          <div className="md:col-span-8">
            <p
              className="enter-up flex items-center gap-2 font-geist text-[11px] font-medium uppercase tracking-[1.2px] text-white/60"
              style={enter(0)}
            >
              <span className="text-accentBlue">+</span>
              {t("eyebrow")}
            </p>
            <h1
              className="enter-up mt-3 font-geist font-normal text-[40px] leading-[1.02] tracking-[-1.6px] md:text-[64px] md:tracking-[-2.6px] lg:text-[80px] lg:tracking-[-3.2px]"
              style={enter(60)}
            >
              {t("title")}
            </h1>
          </div>

          <div className="flex flex-col gap-6 md:col-span-4 md:pb-2" style={enter(140)}>
            <p className="enter-up section-desc font-geist text-white/70" style={enter(140)}>
              {t("subtitle")}
            </p>
            <div data-no-cascade className="enter-up flex flex-wrap gap-3" style={enter(200)}>
              <a
                href="#pricing"
                className="group inline-flex items-center gap-3 bg-[#FAFAFA] py-1 pl-4 pr-1 font-geist text-[15px] text-[#171719] transition-colors hover:bg-white"
              >
                {t("ctaPrimary")}
                <span className="flex h-8 w-8 items-center justify-center bg-[#0D1F1F] text-white transition-transform group-hover:translate-y-0.5">
                  <ArrowDown className="h-4 w-4" aria-hidden />
                </span>
              </a>
              <a
                href="#compare"
                className="group inline-flex items-center gap-2 border border-white/20 px-4 py-2 font-geist text-[15px] text-white/90 transition-colors hover:border-white/50"
              >
                {t("ctaSecondary")}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Fact strip: hairline grid, full bleed */}
      <dl className="relative mt-16 grid grid-cols-2 border-t border-white/10 md:mt-24 md:grid-cols-4">
        {facts.map((fact, i) => (
          <div
            key={fact.label}
            className={`flex flex-col gap-1 border-white/10 px-5 py-6 md:px-8 md:py-8 ${
              i % 2 === 0 ? "border-r" : "md:border-r"
            } ${i < 2 ? "border-b md:border-b-0" : ""} ${i === 3 ? "md:border-r-0" : ""}`}
          >
            <dt className="order-2 font-geist text-[11px] uppercase tracking-[1px] text-white/50">
              {fact.label}
            </dt>
            <dd className="order-1 font-geist text-2xl tracking-[-0.8px] md:text-[32px]">
              {fact.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

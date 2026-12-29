import { useLocale, useTranslations } from "next-intl";
import { ArrowDown, ArrowRight } from "lucide-react";
import { enter } from "@/lib/utils/enter";
import { SEO_PLANS } from "@/lib/data/seoPackages";
import { Price } from "@/components/currency/Price";
import { formatEuro } from "@/lib/currency/convert";
import PixelMegaphone from "@/components/backgrounds/PixelMegaphone";

/**
 * Editorial hero: small "+" eyebrow, left-aligned headline with the copy and CTAs
 * under it, a pixel-art megaphone in the right column, then a hairline-ruled fact
 * strip — sharp corners, no cards, everything sits on one grid.
 */
export function SeoHero() {
  const t = useTranslations("SeoPackagePage.hero");
  const locale = useLocale();
  const tPlans = useTranslations("SeoPackagePage.plans");
  const tCompare = useTranslations("SeoPackagePage.compare");

  const minTerm = tCompare("values.threeMonths");
  const facts = [
    { value: String(SEO_PLANS.length).padStart(2, "0"), label: t("stats.tiers") },
    { value: `${formatEuro(SEO_PLANS[0].price, locale)}${tPlans("period")}`, label: t("stats.from") },
    { value: minTerm, label: t("stats.term") },
    { value: SEO_PLANS[SEO_PLANS.length - 1].hours, label: t("stats.hours") },
  ];

  return (
    <section className="relative overflow-hidden bg-white pt-28 text-[#18171b] md:pt-40">
      {/* Soft accent glow, top right, behind the megaphone. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-40 -top-40 h-[560px] w-[560px] rounded-full opacity-25 blur-3xl"
        style={{ background: "radial-gradient(closest-side, rgba(59,130,246,0.55), transparent)" }}
      />

      <div className="relative px-page-9">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-8">
          <div className="lg:col-span-7">
            <p
              className="enter-up flex items-center gap-2 font-geist text-[11px] font-medium uppercase tracking-[1.2px] text-[#35333a]/60"
              style={enter(0)}
            >
              <span className="text-accentBlue">+</span>
              {t("eyebrow")}
            </p>
            <h1
              className="enter-up mt-3 font-outfit font-normal text-[40px] leading-[1.02] tracking-[-1.6px] md:text-[64px] md:tracking-[-2.6px] xl:text-[72px] xl:tracking-[-2.9px]"
              style={enter(60)}
            >
              {t("title")}
            </h1>

            <p className="enter-up section-desc mt-6 max-w-[38rem] font-geist text-[#35333a73]" style={enter(140)}>
              <Price>{t("subtitle")}</Price>
            </p>
            <div data-no-cascade className="enter-up mt-8 flex flex-wrap gap-3" style={enter(200)}>
              <a
                href="#pricing"
                className="group inline-flex items-center gap-3 bg-[#0D1F1F] py-1 pl-4 pr-1 font-geist text-[15px] text-white transition-colors hover:bg-[#134e4a]"
              >
                {t("ctaPrimary")}
                <span className="flex h-8 w-8 items-center justify-center bg-white text-[#0D1F1F] transition-transform group-hover:translate-y-0.5">
                  <ArrowDown className="h-4 w-4" aria-hidden />
                </span>
              </a>
              <a
                href="#compare"
                className="group inline-flex items-center gap-2 border border-[#0D1F1F]/20 px-4 py-2 font-geist text-[15px] text-[#0D1F1F] transition-colors hover:border-[#0D1F1F]/50"
              >
                {t("ctaSecondary")}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </a>
            </div>
          </div>

          {/* Pixel-art megaphone, the same dithered style as the home page compass. Wide screens only:
              stacked under the copy on a phone it would only push the facts down. */}
          <div className="enter-up hidden lg:col-span-5 lg:block" style={enter(220)}>
            <PixelMegaphone className="relative aspect-[5/4] w-full" />
          </div>
        </div>
      </div>

      {/* Fact strip: hairline grid on the same content column as the sections below */}
      <div className="relative mt-16 px-page-9 md:mt-24">
        <dl className="grid grid-cols-2 border-t border-[#0D1F1F]/10 md:grid-cols-4">
          {facts.map((fact, i) => (
            <div
              key={fact.label}
              className={`flex flex-col gap-1 border-[#0D1F1F]/10 px-5 py-6 md:px-8 md:py-8 ${
                i % 2 === 0 ? "border-r" : "md:border-r"
              } ${i < 2 ? "border-b md:border-b-0" : ""} ${i === 3 ? "md:border-r-0" : ""} ${
                i === 0 ? "pl-0 md:pl-0" : i === 2 ? "pl-0 md:pl-8" : ""
              }`}
            >
              <dt className="order-2 font-geist text-[11px] uppercase tracking-[1px] text-[#35333a]/60">
                {fact.label}
              </dt>
              <dd className="order-1 font-geist text-2xl tracking-[-0.8px] md:text-[32px]">
                <Price>{fact.value}</Price>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

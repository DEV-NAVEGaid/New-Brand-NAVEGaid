"use client";

import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useGSAP } from "@gsap/react";
import { useInView } from "react-intersection-observer";
import { gsap, offscreen } from "@/lib/utils/animation";
import CurrencySwitcher from "@/components/currency/CurrencySwitcher";
import { Price } from "@/components/currency/Price";
import { formatEuro } from "@/lib/currency/convert";
import { SEO_COMPARISON, SEO_PLANS, type SeoTier } from "@/lib/data/seoPackages";
import { SeoAuditModal } from "./SeoAuditModal";

/** Must stay in sync with `scroll-mt-24` on #compare (24 * 4px). */
const HEADER_OFFSET = 96;

function scrollToComparison() {
  const target = document.getElementById("compare");
  if (!target) return;
  // Lenis owns the scroll on desktop; it opts out on touch/narrow viewports.
  // It also ignores CSS scroll-margin-top, so the fixed header offset has to be
  // passed explicitly — the native fallback gets it from `scroll-mt-24`.
  const lenis = window.lenisInstance;
  if (lenis) {
    lenis.scrollTo(target, { offset: -HEADER_OFFSET });
  } else {
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

/**
 * Pricing as three rounded white cards on a warm wash. The recommended tier
 * sits in a gradient frame whose top strip carries the badge; the other two
 * drop by the strip's height so the three card bodies line up.
 */
export function SeoPricingCards() {
  const t = useTranslations("SeoPackagePage.plans");
  const locale = useLocale();
  const tHelp = useTranslations("SeoPackagePage.helpBar");
  const tCompare = useTranslations("SeoPackagePage.compare");
  const sectionRef = useRef<HTMLElement>(null);
  // Which card opened the audit modal; null while it is closed.
  const [auditPlan, setAuditPlan] = useState<SeoTier | null>(null);
  const { ref: inViewRef, inView } = useInView({ threshold: 0.1, triggerOnce: true });

  useGSAP(
    () => {
      if (!inView || !sectionRef.current) return;
      const cols = gsap.utils.toArray<HTMLElement>("[data-seo-card]");

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        gsap.set(cols, { opacity: 1, y: 0 });
        return;
      }

      gsap.from(offscreen(cols), {
        opacity: 0,
        y: 24,
        duration: 0.7,
        stagger: 0.1,
        ease: "power3.out",
        clearProps: "transform",
      });
    },
    { scope: sectionRef, dependencies: [inView] },
  );

  // The note under each button: "3-month contract, 30-day cancellation."
  const minimumRow = SEO_COMPARISON.find((g) => g.id === "contract")!.rows.find(
    (r) => r.id === "minimumContract",
  )!;

  return (
    <section
      id="pricing"
      data-no-cascade
      className="relative scroll-mt-24 overflow-hidden bg-white py-20 text-[#171719] md:py-28"
      ref={(el) => {
        sectionRef.current = el;
        inViewRef(el);
      }}
    >
      <div className="relative px-page-9">
        {/* Section heading */}
        <div className="flex flex-col items-center gap-3 text-center">
          <p className="section-eyebrow font-geist-mono font-medium uppercase tracking-[1.2px] text-eyebrow">
            {t("eyebrow")}
          </p>
          <h2 className="section-title max-w-[20ch] tracking-[-1.2px] text-titleInk md:tracking-[-2px]">
            {t("title")}
          </h2>
          <CurrencySwitcher className="mt-4 [&>p]:mx-auto" />
        </div>

        <div className="mx-auto mt-12 grid max-w-[1180px] gap-6 md:mt-16 md:grid-cols-3 md:gap-5">
          {SEO_PLANS.map((plan) => {
            const features = t.raw(`${plan.id}.features`) as string[];
            const featured = plan.featured;

            const card = (
              <article
                className={`relative flex flex-1 flex-col overflow-hidden rounded-[20px] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_32px_-12px_rgba(120,80,40,0.18)] lg:p-7 ${
                  featured ? "" : "border border-black/[0.08]"
                }`}
              >
                {featured && (
                  // Soft iridescent glow in the corner of the recommended card
                  <div
                    aria-hidden
                    className="pointer-events-none absolute -right-16 -top-20 size-72 rounded-full bg-[radial-gradient(circle,#DCE8FF_0%,#EEF4FF_40%,transparent_70%)] opacity-80"
                  />
                )}

                <div className="relative flex flex-1 flex-col">
                  <h3 className="font-outfit text-[20px] font-normal tracking-[-0.4px] text-black/70">
                    {t(`${plan.id}.name`)}
                  </h3>

                  <p className="mt-3 flex items-baseline gap-1.5">
                    <span className="font-geist text-[44px] leading-none tracking-[-1.6px] lg:text-[48px]">
                      <Price>{formatEuro(plan.price, locale)}</Price>
                    </span>
                    <span className="font-geist text-[15px] text-black/50">{t("period")}</span>
                  </p>
                  <p className="mt-2 font-geist text-[12px] text-black/50">
                    {t("hoursLabel", { hours: t(`${plan.id}.hours`) })}
                  </p>

                  <p className="mt-8 font-geist text-[16px] leading-6 text-black/80">
                    {t(`${plan.id}.subtitle`)}
                  </p>

                  <ul className="mt-4 flex list-none flex-col gap-3">
                    {features.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-3 font-geist text-[14px] leading-5 text-black/65"
                      >
                        <span
                          aria-hidden
                          className="mt-1.5 size-2 shrink-0 rotate-45 rounded-[1px] bg-[#8DB3FB]"
                        />
                        {feature}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-auto pt-10">
                    <button
                      type="button"
                      onClick={() => setAuditPlan(plan.id)}
                      className="group/btn flex h-12 w-full items-center justify-center gap-2 rounded-xs bg-bgDark font-geist text-[14px] font-medium text-white transition-colors hover:bg-bgDark/85"
                    >
                      {t("cta")}
                      <ArrowUpRight
                        className="h-4 w-4 transition-transform group-hover/btn:-translate-y-0.5 group-hover/btn:translate-x-0.5"
                        aria-hidden
                      />
                    </button>
                    <p className="mt-3 text-center font-geist text-[13px] text-black/55">
                      {tCompare(`contractSummaries.${minimumRow[plan.id]}`)}
                    </p>
                  </div>
                </div>
              </article>
            );

            return featured ? (
              <div
                key={plan.id}
                data-seo-card
                className="flex flex-col rounded-[24px] bg-gradient-to-br from-[#b9d3fe] via-[#5d91f6] to-[#3c62d9] p-1 pt-0 shadow-[0_20px_40px_-20px_rgba(60,98,217,0.45)]"
              >
                <p className="py-2.5 text-center font-geist text-[13px] font-medium text-white">
                  {t("recommendedBadge")}
                </p>
                {card}
              </div>
            ) : (
              <div key={plan.id} data-seo-card className="flex flex-col md:mt-[40px]">
                {card}
              </div>
            );
          })}
        </div>

        {/* Help row */}
        <div className="mx-auto mt-10 flex max-w-[1180px] flex-col items-start gap-4 rounded-[20px] border border-black/[0.08] bg-[#FAFAFA] px-6 py-5 md:flex-row md:items-center md:justify-between">
          <p className="font-geist text-[15px] leading-6 text-black/75">{tHelp("text")}</p>
          <button
            type="button"
            onClick={scrollToComparison}
            className="group inline-flex w-full items-center justify-center gap-2 rounded-xs border border-black/15 bg-white px-5 py-2.5 font-geist text-[14px] font-medium text-[#171719] transition-colors hover:border-black/40 md:w-auto"
          >
            <span className="md:hidden">{tHelp("ctaShort")}</span>
            <span className="hidden md:inline">{tHelp("cta")}</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </button>
        </div>
      </div>

      <SeoAuditModal
        open={auditPlan !== null}
        onOpenChange={(next) => {
          if (!next) setAuditPlan(null);
        }}
        plan={auditPlan ?? undefined}
      />
    </section>
  );
}

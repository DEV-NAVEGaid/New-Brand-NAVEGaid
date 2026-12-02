"use client";

import { useRef, memo } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils/cn";
import { WIX_TIERS } from "@/lib/data/pricing-wizard";
import { ArrowBox, SectionHead, btnInk, splitStep, stepLabel } from "./ui";
import { PlatformLogo } from "./platformTheme";

interface PlatformTiersProps {
  selectedTier: string;
  onSelectTier: (tierId: string) => void;
  onContinue: () => void;
}

export const PlatformTiers = memo(function PlatformTiers({
  selectedTier,
  onSelectTier,
  onContinue,
}: PlatformTiersProps) {
  const locale = useLocale();
  const t = useTranslations("PricingWizard");
  const containerRef = useRef<HTMLDivElement>(null);
  const money = new Intl.NumberFormat(locale, { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  const title = t("wix.title");

  useGSAP(
    () => {
      if (!containerRef.current) return;
      const cards = containerRef.current.querySelectorAll("[data-tier-card]");
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        gsap.set(cards, { opacity: 1, y: 0 });
        return;
      }
      gsap.fromTo(
        cards,
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0, duration: 0.6, ease: "power3.out", stagger: 0.08 },
      );
    },
    { scope: containerRef },
  );

  return (
    <div ref={containerRef} className="mx-auto max-w-[1440px]">
      <SectionHead
        label={stepLabel(locale, title) ?? "Wix"}
        title={splitStep(title).text}
        aside={
          <div className="flex items-center gap-4 lg:justify-end">
            <PlatformLogo id="wix" size="lg" />
            <p className="section-desc max-w-[32ch]">{t("wix.subtitle")}</p>
          </div>
        }
      />

      <div
        role="radiogroup"
        aria-label={t("wix.ariaLabel")}
        className="mx-auto mt-12 grid max-w-[1120px] grid-cols-1 gap-5 md:mt-16 md:grid-cols-3 md:items-end"
      >
        {WIX_TIERS.map((tier) => {
          const isSelected = selectedTier === tier.id;
          const features = t.raw(`wix.features.${tier.id}`) as string[];

          const card = (
            <div
              className={cn(
                "flex h-full flex-col rounded-[18px] bg-white p-6 text-left text-[#171719] transition-shadow duration-300 xl:p-7",
                isSelected
                  ? "shadow-[0_0_0_2px_var(--pf-accent,#116DFF),0_20px_40px_-20px_rgba(17,109,255,0.45)]"
                  : "shadow-[0_1px_2px_rgba(0,0,0,0.05),0_10px_30px_-14px_rgba(0,0,0,0.18)] group-hover:shadow-[0_1px_2px_rgba(0,0,0,0.05),0_18px_40px_-16px_rgba(0,0,0,0.25)]",
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <p className="font-outfit text-[19px] text-[#3b3d45]">{t("wix.planName", { name: tier.name })}</p>
                {isSelected && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--pf-soft,#EDF3FF)] px-2.5 py-1 font-geist text-[11px] text-[var(--pf-accent,#116DFF)]">
                    <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                      <path d="M2 6.5 5 9.5 10 3" stroke="currentColor" strokeWidth="1.8" />
                    </svg>
                    {t("selected")}
                  </span>
                )}
              </div>
              <p className="mt-2 font-outfit text-[44px] font-normal leading-none tracking-[-0.03em] tabular-nums text-[#111214]">
                {money.format(tier.price)}
              </p>
              <p className="mt-2 font-geist text-[12px] text-black/45">{t("wix.billing")}</p>

              <p className="mt-6 font-geist text-[15px] text-[#3b3d45]">{t(`wix.taglines.${tier.id}`)}</p>
              <ul className="mt-4 space-y-2.5">
                {features.map((feature) => (
                  <li key={feature} className="flex items-start gap-3 font-geist text-[13.5px] leading-snug text-black/65">
                    <span
                      aria-hidden="true"
                      className="mt-[5px] size-[7px] shrink-0 rotate-45 rounded-[1px] bg-[var(--pf-accent,#116DFF)] opacity-60"
                    />
                    {feature}
                  </li>
                ))}
              </ul>

              <div className="mt-auto pt-8">
                <span
                  className={cn(
                    "flex h-11 w-full items-center justify-center rounded-full font-geist text-[13.5px] transition-all duration-200",
                    isSelected
                      ? "bg-[var(--pf-accent,#116DFF)] text-white"
                      : tier.isPopular
                        ? "bg-gradient-to-b from-[#2a2c31] to-[#0b0c0e] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.15)] group-hover:from-[#3a3c42]"
                        : "border border-black/15 bg-white text-[#171719] group-hover:border-black/40",
                  )}
                >
                  {isSelected ? t("selected") : t("wix.choose", { name: tier.name })}
                </span>
                <p className="mt-3 text-center font-geist text-[12px] text-black/45">{t("wix.note")}</p>
              </div>
            </div>
          );

          return (
            <div
              key={tier.id}
              data-tier-card
              role="radio"
              aria-checked={isSelected}
              tabIndex={0}
              onClick={() => onSelectTier(tier.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectTier(tier.id);
                }
              }}
              className="group h-full cursor-pointer rounded-[22px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--pf-accent,#116DFF)] focus-visible:ring-offset-2"
            >
              {tier.isPopular ? (
                <div className="flex h-full flex-col rounded-[22px] bg-gradient-to-br from-[#c9b6f5] via-[#b9c8fb] to-[#f3d4b0] p-[3px] pt-0">
                  <p className="py-2 text-center font-geist text-[12.5px] font-medium text-[#2b2540]">
                    {t("wix.popular")}
                  </p>
                  <div className="flex-1">{card}</div>
                </div>
              ) : (
                card
              )}
            </div>
          );
        })}
      </div>

      <div className="mx-auto mt-12 flex max-w-[1120px] flex-col gap-4 border-t border-black/10 pt-8 sm:flex-row sm:items-center sm:justify-between">
        <p className="font-geist text-sm text-black/50">
          {t("wix.selectedLabel")}{" "}
          <span className="text-[#171719]">
            {WIX_TIERS.find((w) => w.id === selectedTier)?.name ?? "—"} ·{" "}
            {money.format(WIX_TIERS.find((w) => w.id === selectedTier)?.price ?? 0)}
          </span>
        </p>
        <button type="button" onClick={onContinue} className={btnInk}>
          {t("startJourney")}
          <ArrowBox dark />
        </button>
      </div>
    </div>
  );
});

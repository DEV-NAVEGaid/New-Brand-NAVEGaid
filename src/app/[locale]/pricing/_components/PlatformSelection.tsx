"use client";

import { useRef, memo } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils/cn";
import { Price } from "@/components/currency/Price";
import { formatEuro } from "@/lib/currency/convert";
import {
  CALCULATOR_CONFIG,
  PLATFORMS,
  WIX_TIERS,
  type PlatformId,
} from "@/lib/data/pricing-wizard";
import { SectionHead, splitStep, stepLabel } from "./ui";
import { PlatformLogo, platformWash } from "./platformTheme";

interface PlatformSelectionProps {
  selectedPlatform: PlatformId | null;
  onSelect: (id: PlatformId) => void;
}

const BASE_PRICE: Record<PlatformId, number | null> = {
  shopify: CALCULATOR_CONFIG.shopify.basePrice,
  wordpress: CALCULATOR_CONFIG.wordpress.basePrice,
  wix: Math.min(...WIX_TIERS.map((w) => w.price)),
  custom: null,
};

export const PlatformSelection = memo(function PlatformSelection({
  selectedPlatform,
  onSelect,
}: PlatformSelectionProps) {
  const locale = useLocale();
  const t = useTranslations("PlatformSelection");
  const tPlatforms = useTranslations("PricingWizard.platforms");
  const tHero = useTranslations("PricingHero");
  const gridRef = useRef<HTMLDivElement>(null);
  const { text } = splitStep(t("title"));

  useGSAP(
    () => {
      if (!gridRef.current) return;
      const cards = gridRef.current.querySelectorAll("[data-platform-card]");
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        gsap.set(cards, { opacity: 1, y: 0 });
        return;
      }
      gsap.fromTo(
        cards,
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0, duration: 0.6, ease: "power3.out", stagger: 0.06 },
      );
    },
    { scope: gridRef },
  );

  return (
    <div className="mx-auto max-w-[1440px]">
      <SectionHead
        label={stepLabel(locale, t("title")) ?? t("ariaLabel")}
        title={text}
        aside={
          <>
            <p className="section-desc">{t("subtitle")}</p>
            <p className="mt-4 text-sm" data-no-cascade>
              {t("notSure")}{" "}
              <Link
                href="/booking?source=pricing-consult&type=cta"
                className="text-[#171719] underline decoration-black/25 underline-offset-4 transition-colors hover:decoration-black"
              >
                {t("consultLink")}
              </Link>
            </p>
          </>
        }
      />

      <div
        ref={gridRef}
        role="radiogroup"
        aria-label={t("ariaLabel")}
        className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 md:mt-14 lg:grid-cols-4 lg:gap-5"
      >
        {PLATFORMS.map((platform, i) => {
          const isSelected = selectedPlatform === platform.id;
          const price = BASE_PRICE[platform.id];
          const isBlue = isSelected && platform.id === "wordpress";

          return (
            <div
              key={platform.id}
              data-platform-card
              role="radio"
              aria-checked={isSelected}
              tabIndex={0}
              onClick={() => onSelect(platform.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(platform.id);
                }
              }}
              style={isSelected ? { background: platformWash(platform.id) } : undefined}
              className={cn(
                "group relative flex min-h-[300px] cursor-pointer flex-col overflow-hidden rounded-xs border p-6 outline-none transition-[border-color,box-shadow,transform] duration-300 focus-visible:ring-2 focus-visible:ring-emerald lg:min-h-[360px] lg:p-8",
                isSelected
                  ? "border-transparent text-[#FAFAFA] shadow-[0_18px_40px_-24px_rgba(0,0,0,0.45)]"
                  : "border-black/10 bg-white text-[#171719] shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:-translate-y-0.5 hover:border-black/20 hover:shadow-[0_16px_32px_-20px_rgba(0,0,0,0.25)]",
              )}
            >
              <div className="flex items-start justify-between">
                <span
                  className={cn(
                    "font-geist text-[11px] tabular-nums tracking-[0.12em]",
                    isSelected ? "text-white/40" : "text-black/35",
                  )}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <PlatformLogo
                  id={platform.id}
                  className={cn(
                    "transition-transform duration-300 group-hover:-translate-y-0.5",
                    isSelected && "shadow-none ring-1 ring-white/20",
                  )}
                />
              </div>

              <div className="mt-auto pt-16">
                <h3 className="font-outfit text-[26px] font-light leading-none tracking-[-0.02em]">
                  {tPlatforms(`${platform.id}.name`)}
                </h3>
                <p
                  className={cn(
                    "mt-3 font-geist text-sm leading-relaxed",
                    isSelected ? "text-white/70" : "text-black/55",
                  )}
                >
                  {tPlatforms(`${platform.id}.description`)}
                </p>
              </div>

              <div
                className={cn(
                  "mt-6 flex items-end justify-between border-t pt-4",
                  isSelected ? "border-white/10" : "border-black/10",
                )}
              >
                <div className="font-geist text-xs">
                  <span className={isSelected ? "text-white/60" : "text-black/45"}>
                    {price !== null ? tHero("from") : tHero("perProject")}
                  </span>
                  <span className="mt-0.5 block font-outfit text-xl font-light tabular-nums">
                    {price !== null ? <Price>{formatEuro(price, locale)}</Price> : tHero("quote")}
                  </span>
                </div>
                <span
                  className={cn(
                    "inline-flex items-center gap-2 font-geist text-[11px] uppercase tracking-[0.12em]",
                    isBlue ? "text-white" : isSelected ? "text-[var(--pf-accent,#10b981)]" : "text-black/40",
                  )}
                >
                  {isSelected ? (
                    <>
                      <span
                        aria-hidden="true"
                        className={cn("h-1.5 w-1.5", isBlue ? "bg-white" : "bg-[var(--pf-accent,#10b981)]")}
                      />
                      {t("selected")}
                    </>
                  ) : (
                    <svg
                      aria-hidden="true"
                      width="14"
                      height="14"
                      viewBox="0 0 12 12"
                      fill="none"
                      className="transition-transform duration-200 group-hover:translate-x-1"
                    >
                      <path d="M1 6h10M6.5 1.5 11 6l-4.5 4.5" stroke="currentColor" strokeWidth="1.2" />
                    </svg>
                  )}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});

"use client";

import { useRef, memo } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils/cn";
import { Price } from "@/components/currency/Price";
import { formatEuro } from "@/lib/currency/convert";
import type { PlatformId } from "@/lib/data/pricing-wizard";
import { getFeaturesForPlatform, getStartingPrice } from "@/lib/data/pricing-wizard";
import { ArrowBox, SectionHead, splitStep, stepLabel } from "./ui";
import { DotGlyph } from "./DotGlyph";
import { PlatformLogo, platformWash } from "./platformTheme";

interface PlatformFeaturesProps {
  platformId: PlatformId;
  onContinue: () => void;
}

const pad = (n: number) => String(n).padStart(2, "0");

/* The closing CTA cell fills whatever is left of the last row (2 columns on sm, 4 on lg). */
const SM_SPAN = ["sm:col-span-2", "sm:col-span-1"] as const;
const LG_SPAN = ["lg:col-span-4", "lg:col-span-3", "lg:col-span-2", "lg:col-span-1"] as const;

export const PlatformFeatures = memo(function PlatformFeatures({
  platformId,
  onContinue,
}: PlatformFeaturesProps) {
  const locale = useLocale();
  const t = useTranslations("PricingWizard");
  const containerRef = useRef<HTMLDivElement>(null);

  const features = getFeaturesForPlatform(platformId);
  const startingPrice = getStartingPrice(platformId);
  const price = startingPrice !== null && <Price>{formatEuro(startingPrice, locale)}</Price>;
  const featureText = (id: string, field: "title" | "description") =>
    t(`features.${platformId}.${id}.${field}`);
  const title = t(`features.title.${platformId}`);
  const tags = [t("features.tagIncluded"), t("features.tagBase")];
  // Hover wash: the theme's dark ink with an accent glow, or the homepage blue for WordPress.
  const HOVER_WASH = platformWash(platformId);

  useGSAP(
    () => {
      if (!containerRef.current) return;
      const cards = containerRef.current.querySelectorAll("[data-feature-card]");
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        gsap.set(cards, { opacity: 1, y: 0 });
        return;
      }
      gsap.fromTo(
        cards,
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0, duration: 0.6, ease: "power3.out", stagger: 0.05 },
      );
    },
    { scope: containerRef, dependencies: [platformId] },
  );

  const n = features.length;

  return (
    <div ref={containerRef} className="mx-auto max-w-[1440px]">
      <SectionHead
        label={stepLabel(locale, title) ?? t("features.startingFrom")}
        title={splitStep(title).text}
        aside={
          <div className="flex items-end justify-between gap-6 lg:justify-end lg:gap-10">
            <div className="lg:text-right">
              <span className="block font-geist text-xs uppercase tracking-[0.12em] text-black/45">
                {t("features.startingFrom")}
              </span>
              <span className="mt-1 block font-outfit text-[48px] font-light leading-none tracking-[-0.03em] text-[#171719] tabular-nums">
                {price}
              </span>
            </div>
          </div>
        }
      />

      <ul
        aria-label={t("features.ariaLabel")}
        className="mt-10 grid grid-cols-1 overflow-hidden rounded-xs border border-black/[0.08] bg-black/[0.08] gap-px sm:grid-cols-2 md:mt-14 lg:grid-cols-4"
      >
        {features.map((feature, index) => (
          <li
            key={feature.id}
            data-feature-card
            className="group relative isolate flex min-h-[320px] flex-col overflow-hidden bg-white p-7 md:min-h-[340px] md:p-8"
          >
            <span
              aria-hidden="true"
              className="absolute inset-0 -z-10 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
              style={{ background: HOVER_WASH }}
            />

            <div className="flex items-start justify-between gap-4">
              <span className="font-mono text-xs tracking-wide text-[var(--pf-accent,#10b981)] transition-colors duration-500 group-hover:text-white/80">
                {"{"}&nbsp;{pad(index + 1)}&nbsp;{"}"}
              </span>
              <span className="font-geist text-[11px] tabular-nums text-black/30 transition-colors duration-500 group-hover:text-white/40">
                {pad(index + 1)} / {pad(n)}
              </span>
            </div>

            <DotGlyph
              icon={feature.icon}
              className="mt-5 text-[var(--pf-accent,#10b981)] transition-colors duration-500 group-hover:text-white"
            />

            <div className="mt-auto pt-8">
              <h3 className="font-outfit text-[22px] font-normal leading-snug text-gray-900 transition-colors duration-500 group-hover:text-white">
                {featureText(feature.id, "title")}
              </h3>
              <p className="mt-2.5 font-geist text-[14.5px] leading-relaxed text-textGray transition-colors duration-500 group-hover:text-white/80">
                {featureText(feature.id, "description")}
              </p>
              <ul className="mt-5 flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <li
                    key={tag}
                    className="rounded-xs border border-[color-mix(in_srgb,var(--pf-accent,#10b981)_22%,transparent)] bg-white/80 px-2 py-1 font-geist text-xs leading-none text-gray-700 transition-colors duration-500 group-hover:border-white/30 group-hover:bg-white/15 group-hover:text-white"
                  >
                    {tag}
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}

        {/* Closing cell: price + continue, in the theme's dark ink */}
        <li
          data-feature-card
          className={cn(
            "relative isolate flex min-h-[280px] flex-col justify-between overflow-hidden p-7 text-[#FAFAFA] md:p-8",
            SM_SPAN[n % 2],
            LG_SPAN[n % 4],
          )}
          style={{ background: HOVER_WASH }}
        >
          <div className="flex items-start justify-between gap-4">
            <span className="font-geist text-[11px] uppercase tracking-[0.12em] text-white/55">
              {t("features.startingFrom")}
            </span>
            <PlatformLogo id={platformId} size="sm" />
          </div>
          <div>
            <p className="font-outfit text-[56px] font-light leading-none tracking-[-0.04em] tabular-nums">{price}</p>
            <p className="mt-3 max-w-[34ch] font-geist text-sm leading-relaxed text-white/65">
              {t("features.closingNote", { count: n })}
            </p>
            <button
              type="button"
              onClick={onContinue}
              className="group mt-6 inline-flex h-12 cursor-pointer items-center gap-3 bg-[#FAFAFA] px-6 font-geist text-sm text-[#171719] transition-colors hover:bg-white"
            >
              {t("startJourney")}
              <ArrowBox />
            </button>
          </div>
        </li>
      </ul>

    </div>
  );
});

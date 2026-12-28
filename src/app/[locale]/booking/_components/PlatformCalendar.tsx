"use client";

import { useState } from "react";
import type { JSX } from "react";
import { ArrowUpRight, Code2, Sparkles } from "lucide-react";
import { enter } from "@/lib/utils/enter";
import { useTranslations, useLocale } from "next-intl";
import { cn } from "@/lib/utils/cn";
import {
  getCalendlyUrl,
  trackCalendlyClick,
  CALENDLY_SOURCES,
} from "@/lib/constants/calendly";
import type { Platform } from "@/lib/types/platform";
import DitherGlyph from "@/components/ui/DitherGlyph";
import { CornerTicks, Label, globeField } from "./grafit";

const AI_OPS: Platform = { id: "ai-ops", name: "AI Ops", icon: Sparkles, calendlyUrl: "" };

const platforms: Platform[] = [
  { id: "shopify", name: "Shopify", logo: "/logos/shopify-partner-web-development-logo.svg", calendlyUrl: "" },
  { id: "wordpress", name: "WordPress", logo: "/logos/wordpress-ecommerce-web-development-logo.svg", calendlyUrl: "" },
  { id: "wix", name: "Wix", logo: "/logos/wix-dark-platform-logo.svg", calendlyUrl: "" },
  { id: "webflow", name: "Webflow", logo: "/logos/webflow-web-development-platform-logo.svg", calendlyUrl: "" },
  { id: "custom", name: "Custom code", icon: Code2, calendlyUrl: "" },
];

/** Bento spans: AI Ops fills the left half over both rows, Shopify is the wide card beside it. */
const BENTO_SPANS: Partial<Record<Platform["id"], string>> = {
  "ai-ops": "col-span-2 lg:col-span-3 lg:row-span-2",
  shopify: "col-span-2",
};

export default function PlatformCalendar({
  headingLevel = 2,
  bookingType = "",
}: {
  headingLevel?: 1 | 2;
  bookingType?: string;
}) {
  const t = useTranslations("BookingPage.platforms");
  const tV = useTranslations("BookingPage.variants");
  const variant = bookingType === "ai-ops" ? "aiOps" : bookingType === "migration" ? "migration" : null;
  const tA = useTranslations("A11y");
  const locale = useLocale();
  // /booking renders this section with or without the hero above it: without the
  // hero it is the page's only heading and has to be the h1, with the hero the h1
  // is already taken.
  const Heading = (headingLevel === 1 ? "h1" : "h2") as keyof JSX.IntrinsicElements;
  // The card titles sit one level below the section title, so they follow it.
  const CardHeading = (headingLevel === 1 ? "h2" : "h3") as keyof JSX.IntrinsicElements;
  // The migration page asks which platform the store runs on today, so AI Ops is no answer there
  // and it keeps the plain row of platforms.
  const bento = variant !== "migration";
  const cards = bento ? [AI_OPS, ...platforms] : platforms;
  const [hot, setHot] = useState<string | null>(null);

  const handlePlatformClick = (platformId: string) => {
    const url = getCalendlyUrl(locale, platformId);
    trackCalendlyClick(platformId, locale, CALENDLY_SOURCES.PLATFORM_CARD);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>, platformId: string) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handlePlatformClick(platformId);
    }
  };

  // Without the BookingHero above it, this heading block is the page's hero and is set
  // light; below the (dark) BookingHero it stays dark to read as one continuous band.
  const isHero = headingLevel === 1;
  const muted = isHero ? "text-graphite/70" : "text-steel";
  // DitherGlyph's "dark" tone draws dark dots for a light backdrop.
  const tone = isHero ? "dark" : "light";

  return (
    <section
      id="calendar-section"
      className={`relative overflow-hidden ${isHero ? "bg-paper pt-28 pb-20 text-graphite md:pt-36 md:pb-28" : "border-t border-white/10 bg-graphite pt-20 text-paper md:pt-24"}`}
    >
      {/* Heading + globe */}
      <div className="px-page-6 md:px-page-10">
        <div className="grid items-end gap-10 pb-14 md:pb-20 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-7">
            <div className="enter-up" style={enter(0)}>
              <Label index="01" className={muted}>{variant ? tV(`${variant}.badge`) : t("badge")}</Label>
            </div>
            <Heading
              className="enter-up mt-6 max-w-[14ch] font-outfit text-[44px] font-normal leading-[0.98] tracking-[-0.045em] sm:text-[60px] lg:text-[84px]"
              style={enter(120)}
            >
              {variant ? tV(`${variant}.title`) : t("title")}
            </Heading>
            <p className={`enter-up mt-6 max-w-md font-geist text-[17px] leading-relaxed ${muted}`} style={enter(240)}>
              {variant ? tV(`${variant}.description`) : t("description")}
            </p>
          </div>
          <div className="enter-up relative mx-auto aspect-square w-full max-w-[420px] lg:col-span-5 lg:mr-0 lg:max-w-[500px]" style={enter(200)}>
            <DitherGlyph field={globeField} cells={92} tone={tone} className="absolute inset-4" />
            <CornerTicks className={isHero ? "border-graphite/30" : undefined} />
          </div>
        </div>
      </div>

      {/* Card grid (bento, except on the migration page): separate light cards in the hero, hairline cells below the dark hero */}
      <div className={isHero ? "" : "border-t border-white/10"}>
        <div className="px-page-6 md:px-page-10">
          <div
            className={cn(
              "grid grid-cols-2",
              bento ? "lg:grid-cols-6" : "lg:grid-cols-5",
              isHero ? "gap-3 sm:gap-4" : "gap-px border-x border-white/10 bg-white/10",
            )}
          >
            {cards.map((platform, i) => {
              const featured = platform.id === "ai-ops";
              const active = hot === platform.id;
              return (
                <div
                  key={platform.id}
                  style={enter(300 + i * 70)}
                  onClick={() => handlePlatformClick(platform.id)}
                  onKeyDown={(e) => handleKeyDown(e, platform.id)}
                  onMouseEnter={() => setHot(platform.id)}
                  onMouseLeave={() => setHot(null)}
                  onFocus={() => setHot(platform.id)}
                  onBlur={() => setHot(null)}
                  role="button"
                  tabIndex={0}
                  aria-label={tA("scheduleCallFor", { name: platform.name })}
                  className={cn(
                    "enter-up group relative flex min-h-[230px] cursor-pointer flex-col justify-between p-4 transition-[background-color,border-color,box-shadow] duration-300 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accentBlue sm:p-6",
                    bento ? "sm:min-h-[280px]" : "sm:min-h-[320px]",
                    isHero
                      ? "border border-graphite/10 bg-white hover:border-graphite/25 hover:shadow-[0_24px_48px_-28px_rgba(23,23,25,0.25)] focus-visible:border-graphite/25"
                      : "bg-graphite hover:bg-graphite-2 focus-visible:bg-graphite-2",
                    bento ? BENTO_SPANS[platform.id] : i === cards.length - 1 && "col-span-2 lg:col-span-1",
                    featured ? "lg:p-8" : bento && "lg:p-4 xl:p-6",
                  )}
                >
                  <div className="flex items-start justify-between">
                    <span className={`font-geist-mono text-[12px] ${muted}`}>0{i + 1}</span>
                    <span
                      className={`flex h-8 w-8 items-center justify-center border transition-colors duration-300 ${
                        isHero ? "border-graphite/15 group-hover:border-graphite/40" : "border-white/15 group-hover:border-white/40"
                      }`}
                    >
                      <DitherGlyph icon={ArrowUpRight} cells={12} strokeWidth={2.6} tone={tone} active={active} className="h-4 w-4" />
                    </span>
                  </div>

                  <div
                    className={cn(
                      "relative mx-auto my-4 w-full sm:my-6",
                      featured ? "h-36 max-w-[300px] sm:h-48 lg:h-auto lg:min-h-48 lg:flex-1" : "h-20 max-w-[150px] sm:h-24",
                    )}
                  >
                    <DitherGlyph
                      icon={platform.icon}
                      src={platform.logo}
                      cells={featured ? 56 : 30}
                      strokeWidth={1.75}
                      tone={tone}
                      active={active}
                      className="absolute inset-0"
                    />
                  </div>

                  <div>
                    <CardHeading
                      className={cn(
                        "font-outfit font-normal tracking-[-0.03em]",
                        featured ? "text-3xl sm:text-4xl lg:text-5xl" : "text-xl sm:text-2xl lg:text-xl xl:text-2xl",
                      )}
                    >
                      {platform.name}
                    </CardHeading>
                    {featured && (
                      <p className={`mt-3 max-w-md font-geist text-base leading-relaxed ${muted}`}>{t("aiOps.description")}</p>
                    )}
                    <span
                      className={cn(
                        "block font-geist text-sm transition-colors duration-300",
                        featured ? "mt-4 font-medium" : `mt-1 ${muted}`,
                        !featured && (isHero ? "group-hover:text-graphite" : "group-hover:text-paper"),
                      )}
                    >
                      {featured ? t("aiOps.cta") : t("card.cta")}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import { ArrowRightLeft, Blocks, Bot, LayoutTemplate, Search, ShoppingBag, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import LoopRail, { RAIL_EASE } from "@/components/ui/LoopRail";
import { cn } from "@/lib/utils/cn";

const BG = "#ffffff";

const RESULTS = [
  { key: "projects", image: "/desktop-web-screenshots-resized/house-of-geve-desktop-shopify-design.webp" },
  { key: "revenue", image: "/desktop-web-screenshots-resized/morgenfreude-desktop-ecommerce-design.webp" },
  { key: "conversion", image: "/desktop-web-screenshots-resized/sol-eyewear-desktop-shopify-design.webp" },
  { key: "satisfaction", image: "/desktop-web-screenshots-resized/aboutalexa-desktop-website-design.webp" },
  { key: "retention", image: "/desktop-web-screenshots-resized/atelier-of-faith-desktop-store-design.webp" },
] as const;

type ResultKey = (typeof RESULTS)[number]["key"];

/** Same card as the "What we do" rail: screenshot and figure on top, caption panel rising in below. */
function ResultCard({
  resultKey,
  image,
  active,
  onSelect,
}: {
  resultKey: ResultKey;
  image: string;
  active: boolean;
  onSelect: () => void;
}) {
  const t = useTranslations("WhoWeAre");

  return (
    <article
      aria-hidden={!active}
      onClick={active ? undefined : onSelect}
      className={cn(
        "relative w-[300px] shrink-0 transition-opacity duration-[550ms] ease-out sm:w-[340px] lg:w-[380px]",
        active ? "opacity-100" : "cursor-pointer opacity-45",
      )}
    >
      <div className="relative transition-transform duration-[450ms] hover:translate-y-1.5">
        {/* The 11:10 frame plus 130px of extra height. */}
        <div className="relative h-[calc(300px*10/11+130px)] overflow-hidden rounded-xs bg-white sm:h-[calc(340px*10/11+130px)] lg:h-[calc(380px*10/11+130px)]">
          <Image
            src={image}
            alt={t(`results.items.${resultKey}.alt`)}
            fill
            sizes="(min-width: 1024px) 380px, (min-width: 640px) 340px, 300px"
            className="pointer-events-none object-cover object-top"
            draggable={false}
          />
        </div>

        <div
          className={cn(
            "mt-3 transition-[opacity,transform] duration-[550ms]",
            active ? "pointer-events-auto translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0",
          )}
          style={{ transitionTimingFunction: `ease, ${RAIL_EASE}` }}
        >
          <p className="font-geist text-sm font-medium leading-[1.4] text-gray-900">
            {t(`results.items.${resultKey}.caption`)}
          </p>
        </div>
      </div>
    </article>
  );
}

/** Inline tag in the introduction: icon plus words in a light box, linking to that service. */
function Chip({ icon: Icon, href, children }: { icon: LucideIcon; href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="mx-[0.1em] inline-flex items-center gap-[0.3em] whitespace-nowrap rounded-xs border border-[#e3e3ee] bg-[#f0f0f6] px-[0.3em] py-[0.05em] align-baseline leading-[1.3] transition-colors hover:border-[#c9cdf6] hover:bg-[#e6e8fb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5162e8]"
    >
      <Icon className="h-[0.72em] w-[0.72em] shrink-0 text-[#5162e8]" strokeWidth={1.6} aria-hidden />
      {children}
    </Link>
  );
}

/**
 * "Who we are": a centred introduction with inline tags for what we do, then a gallery of
 * results on the same looped rail as "What we do".
 */
export default function WhoWeAre() {
  const t = useTranslations("WhoWeAre");

  return (
    <section id="who-we-are" className="scroll-mt-24 pb-16 md:pb-24" style={{ backgroundColor: BG }}>
      <div className="flex min-h-svh flex-col justify-center px-page-9 py-16 md:py-24">
        <div className="mx-auto max-w-[1200px] text-center">
          <p className="section-eyebrow font-geist-mono font-medium uppercase text-eyebrow">{t("eyebrow")}</p>
          <h2 className="section-title mt-3 tracking-[-0.035em] text-titleInk">
            {t("title")}
          </h2>
          <p
            className="mx-auto mt-10 max-w-[1180px] font-outfit font-normal tracking-[-0.01em] text-[#1a1a1a] md:mt-14"
            style={{ fontSize: "clamp(20px, 2.1vw, 31px)", lineHeight: 1.8 }}
          >
            {t.rich("body", {
              build: (chunks) => (
                <Chip icon={ShoppingBag} href="/booking?source=who-we-are&type=build">
                  {chunks}
                </Chip>
              ),
              migration: (chunks) => (
                <Chip icon={ArrowRightLeft} href="/booking?source=who-we-are&type=migration">
                  {chunks}
                </Chip>
              ),
              seo: (chunks) => (
                <Chip icon={Search} href="/seo-package">
                  {chunks}
                </Chip>
              ),
              ai: (chunks) => (
                <Chip icon={Bot} href="/booking?source=who-we-are&type=ai-ops">
                  {chunks}
                </Chip>
              ),
              themes: (chunks) => (
                <Chip icon={LayoutTemplate} href="/our-shopify-themes">
                  {chunks}
                </Chip>
              ),
              apps: (chunks) => (
                <Chip icon={Blocks} href="/apps">
                  {chunks}
                </Chip>
              ),
            })}
          </p>
        </div>
      </div>

      {/* Results that matter */}
      <div>
        <div className="px-page-9 text-center">
          <p className="section-eyebrow font-geist-mono font-medium uppercase text-eyebrow">{t("results.eyebrow")}</p>
          <h3 className="section-title mt-3 tracking-[-0.035em] text-titleInk">
            {t("results.title")}
          </h3>
        </div>
        <LoopRail
          count={RESULTS.length}
          label={t("results.title")}
          headerLabel={t("results.railLabel")}
          liveText={(i) => t(`results.items.${RESULTS[i].key}.caption`)}
          className="pt-6 md:pt-8"
          renderSlide={({ index, active, onSelect }) => (
            <ResultCard
              resultKey={RESULTS[index].key}
              image={RESULTS[index].image}
              active={active}
              onSelect={onSelect}
            />
          )}
        />
      </div>
    </section>
  );
}

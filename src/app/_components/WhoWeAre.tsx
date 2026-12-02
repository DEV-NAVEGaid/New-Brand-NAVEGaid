"use client";

import { useMemo, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { ArrowRightLeft, Blocks, Bot, LayoutTemplate, Search, ShoppingBag, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import type { CurveFlowItem } from "@/components/backgrounds/CurveFlowCarousel";

// WebGL gallery, client-only and split out of the page bundle. The placeholder holds roughly
// the gallery's height (card row plus the curve at the edges) so nothing shifts when it loads.
const CurveFlowCarousel = dynamic(() => import("@/components/backgrounds/CurveFlowCarousel"), {
  ssr: false,
  loading: () => <div className="h-[calc(72vw*1.48+40px)] md:h-[calc(42vw*1.48+40px)] min-[1200px]:h-[calc(30vw*1.48+40px)]" />,
});

const BG = "#ffffff";

const RESULTS = [
  { key: "projects", image: "/desktop-web-screenshots-resized/house-of-geve-desktop-shopify-design.webp" },
  { key: "revenue", image: "/desktop-web-screenshots-resized/morgenfreude-desktop-ecommerce-design.webp" },
  { key: "conversion", image: "/desktop-web-screenshots-resized/sol-eyewear-desktop-shopify-design.webp" },
  { key: "satisfaction", image: "/desktop-web-screenshots-resized/aboutalexa-desktop-website-design.webp" },
  { key: "retention", image: "/desktop-web-screenshots-resized/atelier-of-faith-desktop-store-design.webp" },
] as const;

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
 * results on a row that curves away at the edges.
 */
export default function WhoWeAre() {
  const t = useTranslations("WhoWeAre");

  const results = useMemo<CurveFlowItem[]>(
    () =>
      RESULTS.map(({ key, image }) => ({
        image,
        figure: t(`results.items.${key}.figure`),
        caption: t(`results.items.${key}.caption`),
        alt: t(`results.items.${key}.alt`),
      })),
    [t],
  );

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
        <CurveFlowCarousel items={results} background={BG} label={t("results.title")} className="mt-6 md:mt-8" />
      </div>
    </section>
  );
}

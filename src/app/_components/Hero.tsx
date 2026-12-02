"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Zap } from "lucide-react";
import { useTranslations } from "next-intl";
import { enter } from "@/lib/utils/enter";
import { cn } from "@/lib/utils/cn";
import { Link } from "@/i18n/routing";
import type { CompassLabel } from "@/components/backgrounds/PixelCompass";
import HeroEmailForm from "./HeroEmailForm";

// Canvas scenes, client-only and split out of the hero bundle. The section's flat white
// background is the first paint, so nothing shifts when it arrives. Both take the same labels;
// set SCENE to "sea" for the lighthouse version.
const PixelCompass = dynamic(() => import("@/components/backgrounds/PixelCompass"), { ssr: false });
const PixelSea = dynamic(() => import("@/components/backgrounds/PixelSea"), { ssr: false });
const SCENE: "compass" | "sea" = "compass";

// Service pills pinned to the scene: [translation key, anchor, stem length in px, stem direction].
// Anchors 0/1 are the waypoints (buoys in the sea scene), 2 the top of the compass (the lamp).
// Both sit near the header, so that pill hangs to the side instead of stacking above.
const SERVICES = [
  ["stores", 0, 44, "up"],
  ["cro", 1, 56, "up"],
  SCENE === "compass" ? (["ai", 2, 28, "left"] as const) : (["ai", 2, 48, "left"] as const),
] as const;

// Phones (< 640px): the anchors bunch up, so the stores pill hangs below its buoy and CRO sits
// just above its own, clear of the AI pill beside the compass. Above the compass would hit the header.
// The optional third entry nudges the whole pill [x, y] px off its anchor.
const MOBILE_PLACEMENT: Record<
  (typeof SERVICES)[number][0],
  readonly [number, "up" | "left" | "down", (readonly [number, number])?]
> = {
  stores: [16, "down"],
  cro: [0, "up"],
  ai: [28, "left", [20, -14]],
};
const NARROW_QUERY = "(max-width: 639px)";

// Each pill opens its service page; the same targets as the header's Services menu, which has no hub page.
const SERVICE_HREF: Record<(typeof SERVICES)[number][0], string> = {
  stores: "/pricing",
  cro: "/seo-package",
  ai: "/booking?source=hero&type=ai-ops",
};

export default function Hero() {
  const t = useTranslations("Hero");
  // One pill at a time carries the blue glow, like the lighthouse beam passing over it.
  const [active, setActive] = useState(0);
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia(NARROW_QUERY);
    const sync = () => setNarrow(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setActive((i) => (i + 1) % SERVICES.length), 3200);
    return () => window.clearInterval(id);
  }, []);

  const labels = useMemo<CompassLabel[]>(
    () =>
      SERVICES.map(([key, anchor, lift, side], i) => ({
        anchor,
        lift: narrow ? MOBILE_PLACEMENT[key][0] : lift,
        side: narrow ? MOBILE_PLACEMENT[key][1] : side,
        offset: narrow ? MOBILE_PLACEMENT[key][2] : undefined,
        content: (
          <Link
            href={SERVICE_HREF[key]}
            className={cn(
              // Solid and lifted so the pills stand out over the busy water.
              "flex items-center hover:border-[#3b82f6] focus-visible:outline-none focus-visible:ring-[#3b82f6]/40 gap-2 whitespace-nowrap rounded-full border bg-white py-1.5 pl-1.5 pr-4 font-geist text-sm font-medium text-[#0b2f2c] shadow-[0_8px_24px_-10px_rgba(19,78,74,0.55)] ring-4 transition-[border-color,box-shadow] duration-700 sm:text-[15px]",
              i === active
                ? "border-[#3b82f6] ring-[#3b82f6]/20 shadow-[0_8px_28px_-8px_rgba(59,130,246,0.7)]"
                : "border-[#134e4a]/30 ring-white/70",
            )}
          >
            <span
              className={cn(
                "grid size-6 place-items-center rounded-full transition-colors duration-700",
                i === active ? "bg-[#3b82f6] text-white" : "bg-[#134e4a] text-white",
              )}
              aria-hidden="true"
            >
              <Zap className="size-3.5" strokeWidth={2} />
            </span>
            {t(`labels.${key}`)}
          </Link>
        ),
      })),
    [active, narrow, t],
  );

  return (
    // Pixel compass (or sea and lighthouse) across the top, service pills pinned to the scene; the eyebrow and
    // headline sit bottom-left, the summary and email form bottom-right, like an editorial cover.
    // Capped: Googlebot renders with a viewport stretched to the page height, so a bare
    // min-h-svh hero grew to thousands of px and pushed every other section off its screenshot.
    <section className="relative flex min-h-[44rem] flex-col overflow-hidden bg-white text-[#18171b] sm:min-h-[min(100svh,60rem)]">
      {SCENE === "compass" ? (
        <PixelCompass labels={labels} className="absolute inset-0" />
      ) : (
        <PixelSea labels={labels} className="absolute inset-0" />
      )}

      {/* Fade the near water out behind the copy. */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2"
        style={{ background: "linear-gradient(to top, #fff 0%, rgba(255,255,255,0.9) 35%, rgba(255,255,255,0) 100%)" }}
        aria-hidden="true"
      />

      <div className="relative z-10 mt-auto grid gap-10 px-page-8 pb-14 pt-[22rem] sm:pb-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)] lg:items-end lg:gap-16 lg:pt-0">
        <div>
          <p
            className="enter-up mb-3 font-geist-mono text-xs uppercase tracking-[0.02em] text-[#35333a73] sm:text-sm"
            style={enter(0)}
          >
            {t("eyebrow")}
          </p>
          {/* A plain space between the lines keeps the crawled text one sentence, matching the
              page's JSON-LD headline. */}
          <h1 className="font-geist text-[56px] font-normal leading-[1.02] tracking-[-0.05em] sm:text-[64px] lg:text-[72px] xl:text-[92px]">
            <span className="enter-up block" style={enter(80)}>
              {t("h1.line1")}
            </span>{" "}
            <span className="enter-up block" style={enter(160)}>
              {t("h1.line2")}
            </span>
          </h1>
        </div>

        <div className="enter-up lg:pb-3" style={enter(280)}>
          <p className="section-desc max-w-[32rem] font-geist text-[#35333a73]">
            {t("description")}
          </p>
          <HeroEmailForm className="mt-8" />
        </div>
      </div>
    </section>
  );
}

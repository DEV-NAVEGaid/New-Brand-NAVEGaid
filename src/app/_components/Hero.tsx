"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Sparkles, TrendingUp, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { enter } from "@/lib/utils/enter";
import { cn } from "@/lib/utils/cn";
import { IntentLink as Link } from "@/components/ui/IntentLink";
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
// AI agents come first (AI-first positioning): first in reading order and first to carry the glow.
const SERVICES = [
  SCENE === "compass" ? (["ai", 2, 28, "left"] as const) : (["ai", 2, 48, "left"] as const),
  ["stores", 0, 44, "up"],
  ["cro", 1, 56, "up"],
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

// Shopify bag in one colour; the "S" takes the badge colour so it reads as a cut-out.
function ShopifyIcon({ className, cutout }: { className?: string; cutout: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="currentColor" aria-hidden="true">
      <path d="M13.3094 3.08483C13.3 3.00046 13.225 2.96296 13.1687 2.95358C13.1125 2.94421 11.9781 2.93483 11.9781 2.93483C11.9781 2.93483 11.0219 2.00671 10.9281 1.91296C10.8344 1.81921 10.6531 1.84733 10.5781 1.86608C10.5781 1.86608 10.3969 1.92233 10.0969 2.01608C10.05 1.85671 9.975 1.65671 9.86875 1.45671C9.52812 0.803583 9.0375 0.462958 8.43125 0.462958C8.39375 0.462958 8.34687 0.462958 8.30937 0.472333C8.29062 0.453583 8.27188 0.434833 8.25313 0.406708C7.98125 0.125458 7.65 -0.00891655 7.25313 0.000458451C6.47812 0.0192085 5.70937 0.578583 5.07812 1.58171C4.63437 2.28171 4.30313 3.16296 4.20625 3.84421C3.31563 4.11921 2.69375 4.30671 2.68438 4.31608C2.24063 4.45671 2.22188 4.46608 2.1625 4.89421C2.11562 5.20671 0.940625 14.3005 0.940625 14.3005L10.7906 16.0005L15.0562 14.9411C15.0594 14.9411 13.3187 3.15983 13.3094 3.08483ZM9.6 2.16608C9.37188 2.23171 9.11875 2.31608 8.83438 2.40358C8.825 2.01608 8.77813 1.46608 8.59688 0.994208C9.19063 1.10671 9.475 1.76921 9.6 2.16608ZM8.32187 2.56608C7.8 2.72546 7.24375 2.89733 6.675 3.07546C6.83438 2.46921 7.1375 1.86296 7.50625 1.46608C7.64687 1.31608 7.8375 1.15358 8.06563 1.05983C8.28438 1.50671 8.32187 2.13796 8.32187 2.56608ZM7.2625 0.522334C7.44375 0.522334 7.59375 0.559833 7.725 0.644208C7.51562 0.747333 7.30938 0.909833 7.11875 1.11608C6.62813 1.64733 6.24688 2.45983 6.09688 3.25358C5.625 3.39421 5.16875 3.53796 4.74375 3.66921C5.02813 2.42233 6.06875 0.559834 7.2625 0.522334Z" />
      <path d="M13.1656 2.95358C13.1094 2.94421 11.975 2.93483 11.975 2.93483C11.975 2.93483 11.0188 2.00671 10.925 1.91296C10.8875 1.87546 10.8406 1.85671 10.7937 1.85671V16.0005L15.0594 14.9411C15.0594 14.9411 13.3187 3.17233 13.3094 3.08483C13.2875 3.00046 13.2219 2.96296 13.1656 2.95358Z" />
      <path
        className={cn("transition-[fill] duration-300", cutout)}
        d="M8.425 5.14733L7.93437 7.00046C7.93437 7.00046 7.38438 6.74421 6.72188 6.79108C5.75625 6.84733 5.74687 7.45358 5.75625 7.61296C5.8125 8.44421 7.99063 8.62546 8.1125 10.5661C8.20625 12.0973 7.3 13.1411 5.99375 13.2255C4.42188 13.3192 3.5625 12.4036 3.5625 12.4036L3.89375 10.9942C3.89375 10.9942 4.76563 11.6473 5.45625 11.6098C5.90938 11.5817 6.07187 11.213 6.05312 10.9473C5.9875 9.86921 4.20938 9.92546 4.09375 8.15671C4 6.66296 4.98438 5.14733 7.15 5.00671C8 4.93171 8.425 5.14733 8.425 5.14733Z"
      />
    </svg>
  );
}

// Lucide icons for the non-brand pills; the stores pill uses ShopifyIcon.
const SERVICE_ICON: Record<"cro" | "ai", LucideIcon> = {
  cro: TrendingUp,
  ai: Sparkles,
};

function ServiceIcon({ service, active }: { service: (typeof SERVICES)[number][0]; active: boolean }) {
  if (service === "stores") {
    return <ShopifyIcon className="size-3.5" cutout={active ? "fill-[#3b82f6]" : "fill-[#134e4a]"} />;
  }
  const Icon = SERVICE_ICON[service];
  return <Icon className="size-3.5" strokeWidth={2} />;
}

export default function Hero() {
  const t = useTranslations("Hero");
  // One pill at a time carries the blue glow: the one whose anchor the scene's pulse reached last.
  // The scene owns the clock and reports it, so line and pills cannot drift apart.
  const [activeAnchor, setActiveAnchor] = useState<CompassLabel["anchor"]>(SERVICES[0][1]);
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia(NARROW_QUERY);
    const sync = () => setNarrow(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const labels = useMemo<CompassLabel[]>(
    () =>
      SERVICES.map(([key, anchor, lift, side]) => ({
        anchor,
        lift: narrow ? MOBILE_PLACEMENT[key][0] : lift,
        side: narrow ? MOBILE_PLACEMENT[key][1] : side,
        offset: narrow ? MOBILE_PLACEMENT[key][2] : undefined,
        content: (
          <Link
            href={SERVICE_HREF[key]}
            className={cn(
              // Solid and lifted so the pills stand out over the busy water.
              "relative flex items-center after:absolute after:-inset-1 lg:after:hidden hover:border-[#3b82f6] focus-visible:outline-none focus-visible:ring-[#3b82f6]/40 gap-2 whitespace-nowrap rounded-full border bg-white py-1.5 pl-1.5 pr-4 font-geist text-base font-medium text-[#0b2f2c] shadow-[0_8px_24px_-10px_rgba(19,78,74,0.55)] ring-4 transition-[border-color,box-shadow] duration-300 sm:text-lg",
              anchor === activeAnchor
                ? "border-[#3b82f6] ring-[#3b82f6]/20 shadow-[0_8px_28px_-8px_rgba(59,130,246,0.7)]"
                : "border-[#134e4a]/30 ring-white/70",
            )}
          >
            <span
              className={cn(
                "grid size-6 place-items-center rounded-full transition-colors duration-300",
                anchor === activeAnchor ? "bg-[#3b82f6] text-white" : "bg-[#134e4a] text-white",
              )}
              aria-hidden="true"
            >
              <ServiceIcon service={key} active={anchor === activeAnchor} />
            </span>
            {t(`labels.${key}`)}
          </Link>
        ),
      })),
    [activeAnchor, narrow, t],
  );

  return (
    // Pixel compass (or sea and lighthouse) across the top, service pills pinned to the scene; the eyebrow and
    // headline sit bottom-left, the summary and email form bottom-right, like an editorial cover.
    // Capped: Googlebot renders with a viewport stretched to the page height, so a bare
    // min-h-svh hero grew to thousands of px and pushed every other section off its screenshot.
    // Below lg the scene gets the top 22rem to itself and the copy starts under it.
    <section className="relative isolate flex min-h-[44rem] flex-col overflow-hidden bg-white pt-[22rem] text-[#18171b] sm:min-h-[min(100svh,60rem)] lg:pt-0">
      {/* Phones: a fixed scene height, so longer copy (German) doesn't push the pills down into it. */}
      {SCENE === "compass" ? (
        <PixelCompass labels={labels} onActive={setActiveAnchor} className="absolute inset-0 max-sm:bottom-auto max-sm:h-[56rem]" />
      ) : (
        <PixelSea labels={labels} onActive={setActiveAnchor} className="absolute inset-0 max-sm:bottom-auto max-sm:h-[56rem]" />
      )}

      {/* Fade the near water out behind the copy. */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2"
        style={{ background: "linear-gradient(to top, #fff 0%, rgba(255,255,255,0.9) 35%, rgba(255,255,255,0) 100%)" }}
        aria-hidden="true"
      />

      <div className="relative z-10 mt-auto grid gap-10 px-page-8 pb-14 sm:pb-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)] lg:items-end lg:gap-16">
        {/* Below lg the copy spans the scene's width: solid white behind it, fading in just above. */}
        <div
          className="pointer-events-none absolute inset-x-0 -top-10 bottom-0 -z-10 bg-[linear-gradient(to_bottom,rgba(255,255,255,0),#fff_2.25rem)] lg:hidden"
          aria-hidden="true"
        />
        <div>
          <p
            className="enter-up mb-3 font-geist-mono text-xs uppercase tracking-[0.02em] text-[#35333a]/80 sm:text-sm"
            style={enter(0)}
          >
            {t("eyebrow")}
          </p>
          {/* A plain space between the lines keeps the crawled text one sentence, matching the
              page's JSON-LD headline. */}
          <h1 className="font-outfit text-[clamp(32px,9.6vw,44px)] font-normal leading-[1.02] tracking-[-0.05em] sm:text-[60px] lg:text-[56px] xl:text-[72px]">
            <span className="enter-up block text-balance" style={enter(80)}>
              {t("h1.line1")}
            </span>{" "}
            <span className="enter-up block text-balance" style={enter(160)}>
              {t("h1.line2")}
            </span>
          </h1>
        </div>

        <div className="enter-up lg:pb-3" style={enter(280)}>
          <p className="section-desc max-w-[32rem] font-geist text-[#35333a]/80">
            {t("description")}
          </p>
          <HeroEmailForm className="mt-8" />
        </div>
      </div>
    </section>
  );
}

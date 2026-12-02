import type { CSSProperties } from "react";
import Image from "next/image";
import { Code2 } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import type { PlatformId } from "@/lib/data/pricing-wizard";

/*
 * Per-platform colour themes. The wizard sets these as CSS variables on its root, so every
 * step below the platform picker (features, calculator, lead form, sticky bar) takes the
 * colours of the platform the visitor chose. Components read them with a fallback to the
 * default ink/emerald, so they still render outside the wizard.
 *
 *   --pf-ink     dark surface (selected cards, summary panel, detail panel)
 *   --pf-ink-2   slightly lifted dark surface (hover)
 *   --pf-accent  accent on dark and light surfaces (dots, progress, highlights)
 *   --pf-soft    pale tint for light surfaces
 */
export const PLATFORM_THEME: Record<
  PlatformId,
  { ink: string; ink2: string; accent: string; soft: string; brand: string }
> = {
  // Shopify keeps the page's existing ink + emerald, which already sits on Shopify green.
  shopify: { ink: "#0D1F1F", ink2: "#163030", accent: "#10b981", soft: "#EAF6EF", brand: "#95BF47" },
  wordpress: { ink: "#0E1A2B", ink2: "#172741", accent: "#3858E9", soft: "#EDF1FD", brand: "#21759B" },
  wix: { ink: "#0B0D12", ink2: "#181B24", accent: "#116DFF", soft: "#EDF3FF", brand: "#116DFF" },
  custom: { ink: "#1E1610", ink2: "#2B2018", accent: "#F97316", soft: "#FDF1E7", brand: "#F97316" },
};

export function themeVars(id: PlatformId | null): CSSProperties {
  const th = PLATFORM_THEME[id ?? "shopify"];
  return {
    "--pf-ink": th.ink,
    "--pf-ink-2": th.ink2,
    "--pf-accent": th.accent,
    "--pf-soft": th.soft,
    "--pf-brand": th.brand,
  } as CSSProperties;
}

/* The homepage "How it works" lit-step blue (ProcessGrid), reused for WordPress highlights. */
export const HOME_BLUE_WASH =
  "radial-gradient(120% 90% at 70% 75%, #0b2a66 0%, #1d4ed8 38%, #3b82f6 62%, #bfdbfe 100%)";

/* Highlight surface for a platform: dark ink with an accent glow, or the homepage blue for WordPress. */
export function platformWash(id: PlatformId | null): string {
  if (id === "wordpress") return HOME_BLUE_WASH;
  return "radial-gradient(circle at 72% 82%, color-mix(in srgb, var(--pf-accent,#10b981) 42%, transparent), transparent 46%), linear-gradient(165deg, var(--pf-ink-2,#163030) 0%, var(--pf-ink,#0D1F1F) 70%)";
}

/* Tailwind classes that read the theme variables (with the default theme as fallback). */
export const pf = {
  bgInk: "bg-[var(--pf-ink,#0D1F1F)]",
  bgInk2: "bg-[var(--pf-ink-2,#163030)]",
  borderInk: "border-[var(--pf-ink,#0D1F1F)]",
  textInk: "text-[var(--pf-ink,#0D1F1F)]",
  bgAccent: "bg-[var(--pf-accent,#10b981)]",
  textAccent: "text-[var(--pf-accent,#10b981)]",
  borderAccent: "border-[var(--pf-accent,#10b981)]",
  bgSoft: "bg-[var(--pf-soft,#EAF6EF)]",
} as const;

const LOGOS: Record<Exclude<PlatformId, "custom">, { src: string; w: number; h: number }> = {
  shopify: { src: "/logos/shopify-partner-web-development-logo.svg", w: 22, h: 25 },
  wordpress: { src: "/logos/wordpress-ecommerce-web-development-logo.svg", w: 24, h: 24 },
  wix: { src: "/logos/wix-dark-platform-logo.svg", w: 30, h: 30 },
};

/** The platform's real brand mark on a white tile, so it reads on light and dark surfaces alike. */
export function PlatformLogo({
  id,
  size = "md",
  className,
}: {
  id: PlatformId;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const box = size === "sm" ? "size-9 rounded-xs" : size === "lg" ? "size-14 rounded-xs" : "size-11 rounded-xs";
  const scale = size === "sm" ? 0.8 : size === "lg" ? 1.25 : 1;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center bg-white shadow-[0_1px_0_rgba(0,0,0,0.04),0_0_0_1px_rgba(0,0,0,0.06)]",
        box,
        className,
      )}
    >
      {id === "custom" ? (
        <Code2 className="text-[#F97316]" style={{ width: 20 * scale, height: 20 * scale }} strokeWidth={1.8} />
      ) : (
        <Image
          src={LOGOS[id].src}
          alt=""
          width={Math.round(LOGOS[id].w * scale)}
          height={Math.round(LOGOS[id].h * scale)}
          unoptimized
        />
      )}
    </span>
  );
}

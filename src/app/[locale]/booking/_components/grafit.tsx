"use client";

import { useState, type ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { Link } from "@/i18n/routing";
import DitherGlyph, { type DitherField } from "@/components/ui/DitherGlyph";

/** Small mono label with a bracketed index, e.g. "(01) CHOOSE YOUR PLATFORM". */
export function Label({ index, children, className = "" }: { index?: string; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-3 font-geist-mono text-[12px] uppercase tracking-[0.08em] ${className}`}>
      {index && <span className="opacity-60">({index})</span>}
      <span>{children}</span>
    </span>
  );
}

/** Corner ticks framing an illustration, like a viewfinder. */
export function CornerTicks({ className = "border-white/30" }: { className?: string }) {
  const tick = `pointer-events-none absolute h-3 w-3 ${className}`;
  return (
    <>
      <span aria-hidden className={`${tick} left-0 top-0 border-l border-t`} />
      <span aria-hidden className={`${tick} right-0 top-0 border-r border-t`} />
      <span aria-hidden className={`${tick} bottom-0 left-0 border-b border-l`} />
      <span aria-hidden className={`${tick} bottom-0 right-0 border-b border-r`} />
    </>
  );
}

type ArrowButtonProps = {
  children: ReactNode;
  variant?: "solid" | "outline";
  icon?: Parameters<typeof DitherGlyph>[0]["icon"];
  className?: string;
} & ({ href: string; onClick?: never } | { href?: never; onClick: () => void });

/** Square-cornered button: label, then a dark box holding a dithered icon. */
export function ArrowButton({ children, variant = "solid", icon = ArrowUpRight, className = "", ...action }: ArrowButtonProps) {
  const [hot, setHot] = useState(false);
  const solid = variant === "solid";
  const classes = `group inline-flex h-12 items-stretch border font-geist text-[15px] transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accentBlue ${
    solid ? "border-paper bg-paper text-graphite hover:bg-white" : "border-white/20 text-paper hover:border-white/50"
  } ${className}`;
  const inner = (
    <>
      <span className="flex flex-1 items-center justify-between gap-6 px-5">{children}</span>
      <span className={`relative flex w-12 shrink-0 items-center justify-center ${solid ? "bg-graphite" : "border-l border-white/20"}`}>
        <DitherGlyph icon={icon} cells={13} strokeWidth={2.6} tone="light" active={hot} className="h-5 w-5" />
      </span>
    </>
  );
  const handlers = {
    onMouseEnter: () => setHot(true),
    onMouseLeave: () => setHot(false),
    onFocus: () => setHot(true),
    onBlur: () => setHot(false),
  };
  return action.href ? (
    <Link href={action.href} className={classes} {...handlers}>
      {inner}
    </Link>
  ) : (
    <button type="button" onClick={action.onClick} className={classes} {...handlers}>
      {inner}
    </button>
  );
}

/**
 * The hero illustration: a lit, slowly turning globe with a graticule, a tilted orbit ring
 * and a marker travelling along it, plus sparse star dust. Ink is brightness (light dots).
 */
const LIGHT = (() => {
  const l = [-0.55, -0.6, 0.58];
  const n = Math.hypot(...l);
  return l.map((c) => c / n);
})();
const RING_TILT = -0.32;
const RING_A = 1.45;
const RING_B = 0.36;

export const globeField: DitherField = (u, v, t, hash) => {
  const x = (u - 0.5) / 0.32;
  const y = (v - 0.5) / 0.32;
  const r2 = x * x + y * y;

  // Ring in the tilted frame; its upper (far) half hides behind the sphere.
  const cr = Math.cos(RING_TILT);
  const sr = Math.sin(RING_TILT);
  const xr = x * cr - y * sr;
  const yr = x * sr + y * cr;
  const e = Math.hypot(xr / RING_A, yr / RING_B);
  const onRing = Math.abs(e - 1) < 0.045;
  const ringHidden = r2 < 1 && yr < 0;

  // Marker running along the ring.
  const phi = t * 0.00045;
  const mx = RING_A * Math.cos(phi);
  const my = RING_B * Math.sin(phi);
  const markerHidden = my < 0 && Math.hypot(mx * cr + my * sr, -mx * sr + my * cr) < 1;
  const dm = Math.hypot(xr - mx, yr - my);
  if (!markerHidden && dm < 0.11) return 1;
  if (!markerHidden && dm < 0.2) return 0.35;

  if (r2 <= 1) {
    const z = Math.sqrt(1 - r2);
    const lambert = Math.max(0, x * LIGHT[0] + y * LIGHT[1] + z * LIGHT[2]);
    const a = t * 0.00018;
    const rx = x * Math.cos(a) + z * Math.sin(a);
    const rz = -x * Math.sin(a) + z * Math.cos(a);
    const lon = Math.atan2(rx, rz);
    const lat = Math.asin(Math.max(-1, Math.min(1, y)));
    const line = Math.abs(Math.sin(lon * 6)) < 0.09 || Math.abs(Math.sin(lat * 6)) < 0.07;
    let ink = 0.06 + 0.78 * Math.pow(lambert, 1.2);
    if (line) ink += 0.32 * (0.4 + lambert);
    // Rim light on the shadow side.
    if (r2 > 0.86) ink += 0.18;
    if (onRing && !ringHidden) ink = Math.max(ink, 0.95);
    return ink;
  }
  if (onRing) return 0.85;
  return hash > 0.988 ? 0.3 + (Math.sin(t * 0.002 + hash * 50) + 1) * 0.15 : 0;
};

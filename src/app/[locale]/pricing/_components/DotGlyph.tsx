import { useId } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";

/**
 * Dot-matrix rendering of a Lucide icon, in the spirit of the service cards' dot scenes:
 * a faint field of dots with the icon's strokes picked out in solid accent dots.
 * Colours come from `currentColor`, so the parent decides the tint (and its hover state).
 */
export function DotGlyph({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  const id = useId().replace(/:/g, "");
  const W = 132;
  const H = 84;
  const S = 72; // icon box
  const x = 0;
  const y = (H - S) / 2;

  return (
    <svg aria-hidden="true" viewBox={`0 0 ${W} ${H}`} className={cn("h-[84px] w-auto", className)}>
      <defs>
        <pattern id={`d-${id}`} width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="1.7" fill="currentColor" />
        </pattern>
        <mask id={`m-${id}`}>
          <Icon x={x} y={y} width={S} height={S} color="white" strokeWidth={3.2} absoluteStrokeWidth={false} />
        </mask>
        <linearGradient id={`f-${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="white" stopOpacity="0" />
          <stop offset="0.35" stopColor="white" stopOpacity="1" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <mask id={`fm-${id}`}>
          <rect width={W} height={H} fill={`url(#f-${id})`} />
        </mask>
      </defs>
      {/* Faint trailing field, fading out to the right */}
      <rect x={S - 6} y={y + 12} width={W - S + 6} height={S - 24} fill={`url(#d-${id})`} opacity="0.22" mask={`url(#fm-${id})`} />
      {/* Connector dots */}
      {[0, 1, 2, 3, 4].map((i) => (
        <circle key={i} cx={S + 6 + i * 9} cy={H / 2} r="1.7" fill="currentColor" opacity={0.7 - i * 0.12} />
      ))}
      {/* Icon in dots */}
      <rect x={x} y={y} width={S} height={S} fill={`url(#d-${id})`} mask={`url(#m-${id})`} />
    </svg>
  );
}

"use client";

import { useRef, type ReactNode } from "react";
import { useGSAP } from "@gsap/react";
import { gsap, offscreen } from "@/lib/utils/animation";

/**
 * Grows its `[data-bar]` children up from the baseline the first time they scroll into view.
 * Bars take their height from a `--h` custom property, so clearing the tween's inline height
 * hands them back to CSS.
 */
export default function GrowBars({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const bars = offscreen(el.querySelectorAll("[data-bar]"));
      if (!bars.length) return;
      gsap.from(bars, {
        height: 0,
        duration: 0.9,
        ease: "power3.out",
        stagger: 0.04,
        clearProps: "height",
        scrollTrigger: { trigger: el, start: "top 85%", once: true },
      });
    },
    { scope: ref },
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

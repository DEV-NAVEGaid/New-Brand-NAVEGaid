"use client";

import { useRef, type ReactNode } from "react";
import { useGSAP } from "@gsap/react";
import { gsap, offscreen } from "@/lib/utils/animation";

/**
 * Scroll motion for the case study pages, driven by data attributes on server-rendered markup:
 * - `data-reveal`: fades up once when it scrolls in.
 * - `data-grow`: a horizontal bar that draws out from its left edge once when it scrolls in.
 * - `data-parallax`: drifts down as the page scrolls past it (hero photo, starts at scroll 0).
 * - `data-zoom`: settles from a slight zoom while it crosses the viewport (photo break).
 * - `data-move` rows: the "after" dot slides from the "before" position (`data-from`) and the
 *   line between them draws in. Dots and lines are placed with CSS custom properties, so
 *   clearing the tweened inline values hands them back to CSS.
 * Nothing moves with reduced motion; content already on screen at load is left alone.
 */
export default function CaseStudyMotion({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = ref.current;
      if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const q = gsap.utils.selector(root);

      for (const el of offscreen(q("[data-reveal]"))) {
        gsap.from(el, {
          opacity: 0,
          y: 28,
          duration: 0.8,
          ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 90%", once: true },
        });
      }

      for (const el of offscreen(q("[data-grow]"))) {
        gsap.from(el, {
          scaleX: 0,
          transformOrigin: "0 50%",
          duration: 1,
          ease: "power3.out",
          clearProps: "transform",
          scrollTrigger: { trigger: el, start: "top 92%", once: true },
        });
      }

      for (const el of q("[data-parallax]")) {
        gsap.to(el, {
          yPercent: 8,
          ease: "none",
          scrollTrigger: { trigger: el.parentElement, start: "top top", end: "bottom top", scrub: true },
        });
      }

      for (const el of q("[data-zoom]")) {
        gsap.fromTo(
          el,
          { scale: 1.12 },
          {
            scale: 1,
            ease: "none",
            scrollTrigger: { trigger: el.parentElement, start: "top bottom", end: "bottom top", scrub: true },
          },
        );
      }

      for (const row of offscreen<HTMLElement>(q("[data-move]"))) {
        const dot = row.querySelector("[data-after]");
        const line = row.querySelector("[data-line]");
        if (!dot || !line) continue;
        gsap
          .timeline({ scrollTrigger: { trigger: row, start: "top 88%", once: true } })
          .from(dot, { left: row.dataset.from, duration: 1.2, ease: "power3.inOut", clearProps: "left" })
          .from(
            line,
            { scaleX: 0, transformOrigin: "100% 50%", duration: 1.2, ease: "power3.inOut", clearProps: "transform" },
            0,
          );
      }
    },
    { scope: ref },
  );

  return <div ref={ref}>{children}</div>;
}

"use client";

import { gsap, ScrollTrigger, offscreen } from "@/lib/utils/animation";
import { CustomEase } from "gsap/CustomEase";
import { SplitText } from "gsap/SplitText";

if (typeof window !== "undefined") {
  gsap.registerPlugin(CustomEase, SplitText, ScrollTrigger);
}

/** cubic-bezier(.22, 1, .36, 1): the slider easing from the reference component. */
export const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
export const easeOut = () =>
  CustomEase.get("storiesOut") || CustomEase.create("storiesOut", "0.22,1,0.36,1");

/** Webflow "outQuart", used by the FAQ accordion. */
export const easeQuart = "power4.out";

export const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Masked line reveal for headings: each line rises out of its own clip as it scrolls in.
 * Headings already on screen at load are left as the server painted them.
 */
export function revealLines(el: HTMLElement | null, opts: { delay?: number } = {}) {
  if (!el || prefersReducedMotion()) return;
  if (offscreen(el).length === 0) return;
  const split = SplitText.create(el, { type: "lines", mask: "lines", linesClass: "stories-line" });
  gsap.from(split.lines, {
    yPercent: 110,
    opacity: 0,
    duration: 0.9,
    stagger: 0.08,
    delay: opts.delay ?? 0,
    ease: easeOut(),
    scrollTrigger: { trigger: el, start: "top 85%", once: true },
    onComplete: () => split.revert(),
  });
}

export { gsap, ScrollTrigger, offscreen };

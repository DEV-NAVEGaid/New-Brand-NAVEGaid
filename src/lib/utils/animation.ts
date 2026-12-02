/**
 * Centralized GSAP configuration
 * Import this file instead of importing gsap directly to ensure plugins are registered
 */

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

// Until the visitor scrolls, whatever is on screen was painted by the server HTML.
let scrolled = false;

// Register plugins once
if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
  window.addEventListener("scroll", () => { scrolled = true; }, { once: true, passive: true });

  // Googlebot and full-page screenshot tools stretch the viewport to (about) the whole
  // page, and short pages fit on tall screens. A trigger whose start line can't be
  // scrolled to would never fire and leave its content hidden, so finish it instead.
  ScrollTrigger.addEventListener("refresh", () => {
    const fits = ScrollTrigger.maxScroll(window) < window.innerHeight * 0.1;
    for (const st of ScrollTrigger.getAll()) {
      if (st.progress > 0) continue;
      // Scrollers here are window or HTML elements; GSAP types st.scroller as Element.
      if (!fits && st.start <= ScrollTrigger.maxScroll(st.scroller as HTMLElement | Window)) continue;
      if (st.animation) st.animation.progress(1);
      else st.vars.onEnter?.(st);
    }
  });
}

/**
 * Reveal targets minus the ones already on screen when the page loaded. The server
 * painted those visible, so a gsap.from() on them hides them first and the page
 * flashes before the animation; the hero's CSS .enter-up covers the load instead.
 * After the first scroll everything animates.
 */
export function offscreen<T extends Element = HTMLElement>(targets: gsap.TweenTarget): T[] {
  const list = gsap.utils.toArray<T>(targets);
  return scrolled ? list : list.filter((el) => !ScrollTrigger.isInViewport(el));
}

export { gsap, ScrollTrigger };
export default gsap;

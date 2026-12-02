/**
 * GSAP + Flip plugin for components that need layout animations.
 * Separated from main animation.ts to avoid bundling Flip on every page.
 */

import gsap from "gsap";
import { Flip } from "gsap/Flip";

if (typeof window !== "undefined") {
  gsap.registerPlugin(Flip);
}

export { gsap, Flip };

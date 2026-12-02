/**
 * The site's Lenis instance, set by SmoothScroll (desktop only; undefined on touch and
 * in lite mode). Not `window.lenis`: Lenis keeps its own version/feature info there.
 */
interface Window {
  lenisInstance?: import("lenis").default;
}

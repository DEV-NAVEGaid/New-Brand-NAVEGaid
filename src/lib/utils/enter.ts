import type { CSSProperties } from "react";

/**
 * Inline style for a `.enter-up` hero entrance (globals.css). CSS, not GSAP, so it plays
 * from first paint and keeps the same timing however long hydration takes.
 * `ms` delays it; `x`/`y` replace the default 16px rise (undefined keeps the default).
 */
export const enter = (ms: number, offset?: { x?: string; y?: string }) =>
  ({ "--d": `${ms}ms`, "--enter-x": offset?.x, "--enter-y": offset?.y }) as CSSProperties;

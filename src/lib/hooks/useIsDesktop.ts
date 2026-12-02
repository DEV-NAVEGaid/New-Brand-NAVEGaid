"use client";

import { useEffect, useState } from "react";

/**
 * Tracks whether the viewport is at/above Tailwind's `lg` breakpoint.
 * Returns `null` until mounted so the first client render matches SSR
 * (which knows nothing about the viewport) — callers that need to avoid
 * double-mounting responsive content should treat `null` as "unknown"
 * and render both variants until it resolves.
 */
export function useIsDesktop(): boolean | null {
  const [isDesktop, setIsDesktop] = useState<boolean | null>(null);

  useEffect(() => {
    const mql = window.matchMedia("(min-width: 1024px)");
    setIsDesktop(mql.matches);
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return isDesktop;
}

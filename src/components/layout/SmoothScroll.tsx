"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import type Lenis from "lenis";
import { usePerformanceModeContext } from "@/contexts/PerformanceModeContext";

export default function SmoothScroll({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { isLiteMode } = usePerformanceModeContext();

  useEffect(() => {
    // Check if mobile/touch device
    const isMobile =
      typeof window !== "undefined" &&
      ("ontouchstart" in window || window.innerWidth < 1024);

    if (isMobile || isLiteMode) return; // Don't load Lenis on mobile or lite mode

    let lenis: Lenis | null = null;
    let cleanupGsap: (() => void) | null = null;

    // Lazy load Lenis and animation utilities
    Promise.all([
      import("lenis"),
      import("@/lib/utils/animation"),
    ]).then(([{ default: Lenis }, { gsap, ScrollTrigger }]) => {
      const lenisInstance = new Lenis({
        duration: 1.2,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        orientation: "vertical",
        smoothWheel: true,
        wheelMultiplier: 1,
        touchMultiplier: 2,
        lerp: 0.05,
      });

      lenis = lenisInstance;

      // Sync with GSAP ScrollTrigger
      lenisInstance.on("scroll", ScrollTrigger.update);

      const tickerCallback = (time: number) => {
        lenisInstance.raf(time * 1000);
      };

      gsap.ticker.add(tickerCallback);
      gsap.ticker.lagSmoothing(0);

      // Expose globally
      window.lenisInstance = lenisInstance;

      cleanupGsap = () => {
        gsap.ticker.remove(tickerCallback);
      };
    });

    return () => {
      if (lenis) {
        lenis.destroy();
      }
      if (cleanupGsap) {
        cleanupGsap();
      }
      delete window.lenisInstance;
    };
  }, [isLiteMode]);

  // Reloads open at the top. The browser's own restore raced the streamed loading.tsx
  // fallback (clamped against it, then landed anywhere up to the page bottom), and the
  // old scroll-to-top below then glided the page back up: it jumped down, then up.
  useEffect(() => {
    history.scrollRestoration = "manual";
    return () => {
      history.scrollRestoration = "auto";
    };
  }, []);

  // Full page loads with a #target (new tab, shared link): the browser's own jump
  // misses a section that streams in after the load.
  useEffect(() => scrollToHash(), []);

  // Scroll to top on route change — but respect an in-URL hash target.
  // Skipped on first load (the effect above handles it). Compared by path, not a
  // first-run flag, so Strict Mode's double effect run doesn't count as a route change.
  const lastPathname = useRef(pathname);
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (lastPathname.current === pathname) return;
    lastPathname.current = pathname;

    return scrollToHash(() => {
      const lenis = window.lenisInstance;
      if (lenis) {
        lenis.scrollTo(0, { immediate: true });
      } else {
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    });
  }, [pathname]);

  return <>{children}</>;
}

// Scroll to the URL's #target. A page still streaming behind loading.tsx renders it
// later, so until then call onWait and watch for it. Returns a cleanup.
function scrollToHash(onWait?: () => void): (() => void) | undefined {
  const raw = window.location.hash.slice(1);
  let id: string;
  try {
    id = decodeURIComponent(raw);
  } catch {
    // Malformed escape in a crafted link (#%E0%A4%A): look up the raw value instead of
    // throwing inside an effect, which would take the whole page down
    id = raw;
  }
  // A target still in React's hidden streaming container isn't laid out yet
  const findTarget = () => {
    const el = id ? document.getElementById(id) : null;
    return el && !el.closest("[hidden]") ? el : null;
  };
  const scrollToTarget = (target: HTMLElement) => {
    // Read at scroll time: on a full load Lenis may finish loading while we wait
    const lenis = window.lenisInstance;
    if (lenis) {
      // The page just grew: refresh Lenis's scroll limit so it doesn't clamp short
      lenis.resize();
      lenis.scrollTo(target, { immediate: true });
    } else {
      target.scrollIntoView();
    }
  };

  const target = findTarget();
  if (target) {
    scrollToTarget(target);
    return;
  }

  onWait?.();
  if (!id) return;

  const observer = new MutationObserver(() => {
    const target = findTarget();
    if (!target) return;
    stop();
    scrollToTarget(target);
  });
  const timeout = setTimeout(() => observer.disconnect(), 10_000);
  const stop = () => {
    observer.disconnect();
    clearTimeout(timeout);
  };
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["hidden"],
  });
  return stop;
}

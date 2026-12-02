"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { usePathname } from "next/navigation";

// Copied from IntroPreloader and driven by route changes instead of page load: a link
// click closes the slats top to bottom, the committed page then opens them bottom to
// top. Durations live here and in globals.css (.page-curtain*) — keep them equal.
const SLATS = 15;
const STAGGER_MS = 18;
const SLAT_MS = 380;
const PHASE_MS = SLAT_MS + (SLATS - 1) * STAGGER_MS;

// The new route may still be streaming its loading.tsx fallback (an empty dark panel).
// Keep the slats shut until that fallback leaves, so it never flashes after the
// curtain opens. HOLD_MAX_MS opens anyway if the page never arrives.
const HOLD_MAX_MS = 8000;

type Phase = "idle" | "cover" | "reveal";

export default function PageCurtain() {
  const pathname = usePathname();
  const [phase, setPhase] = useState<Phase>("idle");
  const firstPath = useRef(true);
  const covering = useRef(false);
  const coverEndsAt = useRef(0);
  const safety = useRef<number | undefined>(undefined);
  const timers = useRef<number[]>([]);

  // Close the curtain on a link click; the router navigates on its own, underneath it.
  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const link =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (
        !(link instanceof HTMLAnchorElement) ||
        (link.target && link.target !== "_self") ||
        link.hasAttribute("download")
      ) {
        return;
      }
      const url = new URL(link.href, location.href);
      // Same page (hash links included) and other origins get no curtain.
      if (url.origin !== location.origin || url.pathname === location.pathname) {
        return;
      }

      covering.current = true;
      coverEndsAt.current = Date.now() + PHASE_MS;
      setPhase("cover");
      // A click that never lands (aborted request, blocked navigation) must not leave
      // the page covered for good.
      clearTimeout(safety.current);
      safety.current = window.setTimeout(() => {
        if (!covering.current) return;
        covering.current = false;
        setPhase("idle");
      }, PHASE_MS + 2500);
    }
    // Capture phase: next/link calls preventDefault() when it takes the click over,
    // and a bubble listener on document runs after that.
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      clearTimeout(safety.current);
    };
  }, []);

  // Open it again once the new page has committed and its loading fallback is gone.
  // Back/forward and programmatic navigations never closed it, so they pass through.
  useEffect(() => {
    if (firstPath.current) {
      firstPath.current = false;
      return;
    }
    if (!covering.current) return;
    covering.current = false;
    clearTimeout(safety.current);

    const wait = Math.max(0, coverEndsAt.current - Date.now());
    let ready = false;
    let revealed = false;

    const open = () => {
      if (!ready || revealed) return;
      revealed = true;
      observer.disconnect();
      setPhase("reveal");
      timers.current.push(
        window.setTimeout(() => setPhase("idle"), PHASE_MS)
      );
    };
    const check = () => {
      if (!document.querySelector("[data-route-loading]")) open();
    };

    const observer = new MutationObserver(check);
    observer.observe(document.body, { childList: true, subtree: true });

    timers.current.push(
      window.setTimeout(() => {
        ready = true;
        check();
      }, wait),
      window.setTimeout(() => {
        ready = true;
        open();
      }, wait + HOLD_MAX_MS)
    );

    return () => {
      observer.disconnect();
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
  }, [pathname]);

  return (
    <div
      aria-hidden
      data-phase={phase}
      className="page-curtain pointer-events-none fixed inset-0 z-[10000]"
    >
      <div className="absolute inset-0 flex flex-col">
        {Array.from({ length: SLATS }, (_, i) => (
          <div
            key={i}
            className="page-curtain-slat flex-1 bg-white"
            style={{ "--i": i, "--r": SLATS - 1 - i } as CSSProperties}
          />
        ))}
      </div>
    </div>
  );
}

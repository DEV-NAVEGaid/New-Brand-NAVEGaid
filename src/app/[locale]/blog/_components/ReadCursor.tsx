"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";

/**
 * A "READ" label that replaces the mouse cursor over any element with `data-read-cursor`
 * (the blog cards). Mount it once per page that shows cards; touch screens never see it.
 */
export default function ReadCursor() {
  const t = useTranslations("BlogPage");
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  // Portalled to <body>: a transformed ancestor (page transitions, GSAP) would otherwise
  // turn `position: fixed` into "fixed to that ancestor" and the label would drift.
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    setEnabled(true);

    let frame = 0;
    const move = (e: PointerEvent) => {
      const over = e.target instanceof Element && e.target.closest("[data-read-cursor]") !== null;
      setVisible(over);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (ref.current) {
          ref.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
        }
      });
    };
    const hide = () => setVisible(false);

    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", hide);
    window.addEventListener("blur", hide);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", hide);
      window.removeEventListener("blur", hide);
    };
  }, []);

  if (!enabled) return null;

  return createPortal(
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed top-0 left-0 z-modal will-change-transform"
    >
      <span
        className={`block -translate-x-1/2 -translate-y-1/2 rounded-xs bg-bgDark px-3.5 py-2 font-geist-mono text-xs uppercase tracking-[0.16em] text-white shadow-lg transition-[opacity,scale] duration-200 ease-out ${
          visible ? "scale-100 opacity-100" : "scale-50 opacity-0"
        }`}
      >
        {t("readCursor")}
      </span>
    </div>,
    document.body
  );
}

"use client";

import type { ReactNode } from "react";
import FadeContent from "@/components/ui/FadeContent";

/**
 * The site-wide entrance for page sections: React Bits' Fade Content with the Mist effect,
 * tuned faster than the "Mist" preset (Soft ease, 0.8s, 0.1s stagger from the start,
 * threshold 0 so it starts as soon as the section enters the viewport, plays once).
 */
export default function SectionReveal({ children }: { children: ReactNode }) {
  return (
    <FadeContent
      effect="mist"
      ease="power2.out"
      duration={0.8}
      delay={0}
      stagger={0.1}
      staggerFrom="start"
      blur={0}
      initialOpacity={0}
      threshold={0}
      once
      exit={false}
      scrub={false}
      disappearAfter={0}
      disappearDuration={0.5}
      disappearEase="power2.in"
    >
      {/* A stable element for the mask: lazily loaded sections swap their placeholder for
          the real section, and a mask on the placeholder would be lost with it. */}
      <div data-section-slot>{children}</div>
    </FadeContent>
  );
}

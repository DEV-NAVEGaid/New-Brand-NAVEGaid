"use client";

import { lazy, Suspense, type ComponentProps, type ComponentType } from "react";
import { onFirstInteraction } from "@/lib/utils/firstInteraction";
// A lazy chunk's CSS arrives with its script, but the server HTML needs it from the first paint.
import "./ProblemPosition.module.css";

/*
 * The home sections below the hero. The server renders them in full; the browser downloads and
 * hydrates their code (GSAP included) on the first interaction, not during the page load.
 */

let gate: Promise<void> | undefined;

function openGate(): Promise<void> {
  return (gate ??= new Promise((open) => {
    // Rendered by a client navigation (no server HTML to show meanwhile) or opened further down.
    if (typeof window === "undefined" || !document.getElementById("the-problem") || location.hash || window.scrollY > 0) {
      return open();
    }
    onFirstInteraction(open);
    // A section can also be on screen without any interaction, e.g. in a very tall window.
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      open();
    });
    const watch = () => document.querySelectorAll("[data-section-slot]").forEach((slot) => observer.observe(slot));
    if (document.readyState === "complete") watch();
    else window.addEventListener("load", watch, { once: true });
  }));
}

/*
 * Nothing above these boundaries may change a React context before the gate opens: React then
 * gives up on the server HTML and shows the empty fallback until the code arrives.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function late<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  const Section = lazy(() => openGate().then(load));
  return function LateSection(props: ComponentProps<T>) {
    return (
      <Suspense fallback={null}>
        <Section {...props} />
      </Suspense>
    );
  };
}

export const ProblemPosition = late(() => import("./ProblemPosition"));
export const SectionReveal = late(() => import("@/components/ui/SectionReveal"));
export const WhoWeAre = late(() => import("./WhoWeAre"));
export const Services = late(() => import("./Services"));
export const WorkGallery = late(() => import("./WorkGallery"));
export const ProcessGrid = late(() => import("./ProcessGrid"));
export const CTA = late(() => import("@/components/layout/CTA"));

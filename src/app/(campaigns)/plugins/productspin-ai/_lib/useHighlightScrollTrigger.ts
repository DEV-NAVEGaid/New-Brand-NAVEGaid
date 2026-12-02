import { RefObject } from "react";
import { gsap, ScrollTrigger } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";

/**
 * Animates every `.text-highlight` mark within `sectionRef` as a
 * scroll-triggered marker sweep (background fills in on enter, empties on
 * scroll back up).
 */
export function useHighlightScrollTrigger(
  sectionRef: RefObject<HTMLElement | null>,
) {
  useGSAP(
    () => {
      const highlights = gsap.utils.toArray<HTMLElement>(".text-highlight");

      highlights.forEach((highlight) => {
        ScrollTrigger.create({
          trigger: highlight,
          start: "top 75%",
          onEnter: () => {
            gsap.to(highlight, {
              backgroundSize: "100% 100%",
              duration: 0.6,
              ease: "power3.out",
            });
          },
          onLeaveBack: () => {
            gsap.to(highlight, {
              backgroundSize: "0% 100%",
              duration: 0.6,
              ease: "power3.out",
            });
          },
        });
      });
    },
    { scope: sectionRef },
  );
}

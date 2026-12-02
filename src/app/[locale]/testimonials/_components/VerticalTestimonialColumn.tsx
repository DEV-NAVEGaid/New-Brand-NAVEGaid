"use client";

import { useRef } from "react";
import { gsap } from "@/lib/utils/animation";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { TestimonialCard } from "@/components/shared/TestimonialCard";
import type { Testimonial } from "@/lib/data/testimonials";
import { useTranslations } from "next-intl";
import { usePerformanceModeContext } from "@/contexts/PerformanceModeContext";

gsap.registerPlugin(ScrollTrigger);

interface VerticalTestimonialColumnProps {
  testimonials: Testimonial[];
  direction?: "up" | "down";
}

export const VerticalTestimonialColumn = ({
  testimonials,
  direction = "up",
}: VerticalTestimonialColumnProps) => {
  const tQuotes = useTranslations("TestimonialsPage.quotes");
  const containerRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { isLiteMode } = usePerformanceModeContext();

  // Duplicate testimonials for seamless loop (only needed in full mode)
  const doubledTestimonials = [...testimonials, ...testimonials];

  useGSAP(
    () => {
      const container = containerRef.current;
      const wrapper = wrapperRef.current;
      if (!container || !wrapper) return;

      if (isLiteMode) {
        // Scroll-driven parallax only — no continuous loop
        gsap.fromTo(
          container,
          { y: 0 },
          {
            y: direction === "up" ? -150 : 150,
            ease: "none",
            scrollTrigger: {
              trigger: wrapper,
              start: "top bottom",
              end: "bottom top",
              scrub: 1,
            },
          },
        );
        return;
      }

      // Base Marquee Animation
      // We use yPercent: -50 to move exactly one full height of the original set (since we have 2 sets)
      const yPercentStart = direction === "up" ? 0 : -50;
      const yPercentEnd = direction === "up" ? -50 : 0;

      gsap.fromTo(
        container,
        { yPercent: yPercentStart },
        {
          yPercent: yPercentEnd,
          ease: "none",
          duration: 20, // Adjust speed (seconds to scroll through one set)
          repeat: -1,
        },
      );

      // Boost magnitude (in pixels for safety/independence from percent loop)
      const boostAmount = 300;
      const boostY = direction === "up" ? -boostAmount : boostAmount;

      gsap.to(container, {
        y: boostY,
        ease: "none",
        scrollTrigger: {
          trigger: wrapper,
          start: "top bottom",
          end: "bottom top",
          scrub: 1, // Smooth interaction
        },
      });
    },
    { scope: wrapperRef, dependencies: [direction, testimonials.length, isLiteMode] },
  );

  if (!testimonials || testimonials.length === 0) {
    return null;
  }

  // Helper to get base ID for translation
  const getBaseId = (id: string | number) => {
    return id.toString().split("-")[0];
  };

  return (
    <div
      ref={wrapperRef}
      className="relative h-[600px] md:h-[700px] lg:h-[850px] overflow-hidden group"
    >
      {/* Gradient masks */}
      <div className="absolute inset-x-0 top-0 h-24 bg-linear-to-b from-white to-transparent z-10 pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-white to-transparent z-10 pointer-events-none" />

      {/* Container */}
      <div
        ref={containerRef}
        className="flex flex-col gap-6 will-change-transform"
      >
        {(isLiteMode ? testimonials : doubledTestimonials).map((testimonial, index) => (
          <div key={`${testimonial.id}-${index}`} className="shrink-0">
            <TestimonialCard
              quote={tQuotes(getBaseId(testimonial.id))}
              authorName={testimonial.authorName}
              authorRole={testimonial.authorRole}
              authorInitials={testimonial.authorInitials}
              avatarImage={testimonial.avatarImage}
              logo={testimonial.logo}
              logoBg={testimonial.logoBg}
              rating={testimonial.rating}
            />
          </div>
        ))}
      </div>
    </div>
  );
};

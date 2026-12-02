"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import { useTranslations } from "next-intl";
import { testimonials } from "@/lib/data/testimonials";
import { gsap, easeOut, offscreen, prefersReducedMotion, revealLines } from "./motion";
import { SectionalTestimonialSlider, type SliderReview } from "./SectionalTestimonialSlider";

/** The five distinct clients; ids above 6 are repeats used by the marquee elsewhere. */
export const uniqueTestimonials = testimonials.filter(
  (item) => typeof item.id === "number" && item.id <= 6,
);

export default function StoriesSlider() {
  const t = useTranslations("TestimonialsPage.stories");
  const tQuotes = useTranslations("TestimonialsPage.quotes");
  const sectionRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const reviews: SliderReview[] = uniqueTestimonials.map((item) => ({
    id: item.id,
    name: item.authorName,
    role: item.authorRole,
    services: t(`services.${item.id}`),
    quote: tQuotes(`${item.id}`),
    photo: item.avatarImage ?? "",
  }));

  useGSAP(
    () => {
      revealLines(titleRef.current);
      if (prefersReducedMotion()) return;
      const card = offscreen(cardRef.current);
      if (!card.length) return;
      gsap.from(card, {
        y: 60,
        opacity: 0,
        duration: 1.1,
        ease: easeOut(),
        scrollTrigger: { trigger: cardRef.current, start: "top 85%", once: true },
      });
    },
    { scope: sectionRef },
  );

  return (
    <section
      id="stories"
      data-no-cascade
      ref={sectionRef}
      className="scroll-mt-20 bg-white pb-10 pt-20 sm:py-24 lg:py-32"
    >
      <div className="px-page-9">
        <h2
          ref={titleRef}
          className="section-title mx-auto mb-12 max-w-[22ch] text-center tracking-[-0.02em] text-titleInk sm:mb-16"
        >
          {t("sliderTitleLine1")}
          <br />
          {t("sliderTitleLine2")}
        </h2>
        <div ref={cardRef} className="mx-auto max-w-[1180px]">
          <SectionalTestimonialSlider reviews={reviews} />
        </div>
      </div>
    </section>
  );
}

"use client";

import { useRef } from "react";
import Image from "next/image";
import { useGSAP } from "@gsap/react";
import { useTranslations } from "next-intl";
import { gsap, easeOut, offscreen, prefersReducedMotion, revealLines } from "./motion";
import { ArrowButton } from "./ArrowButton";

export default function StoriesCta() {
  const t = useTranslations("TestimonialsPage.stories");
  const sectionRef = useRef<HTMLElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const fadeRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      revealLines(titleRef.current);
      if (prefersReducedMotion()) return;
      // "Parallax": the photo drifts slower than the page.
      gsap.fromTo(
        bgRef.current,
        { yPercent: -12 },
        {
          yPercent: 12,
          ease: "none",
          scrollTrigger: { trigger: sectionRef.current, start: "top bottom", end: "bottom top", scrub: true },
        },
      );
      const fades = offscreen(gsap.utils.toArray(".cta-fade", sectionRef.current));
      if (fades.length) {
        gsap.from(fades, {
          y: 24,
          opacity: 0,
          duration: 1,
          stagger: 0.15,
          ease: easeOut(),
          scrollTrigger: { trigger: fadeRef.current, start: "top 85%", once: true },
        });
      }
    },
    { scope: sectionRef },
  );

  return (
    <section ref={sectionRef} className="bg-white pt-20 pb-16 text-[#04070A] sm:pt-28 sm:pb-24">
      <div ref={fadeRef} className="flex flex-col items-center px-6 text-center">
        <p className="section-eyebrow cta-fade font-geist-mono max-w-[340px] text-eyebrow">
          {t("ctaEyebrow")}
        </p>
        <h2
          ref={titleRef}
          className="section-title mt-3 max-w-[13ch] tracking-[-0.02em] text-titleInk"
        >
          {t("ctaTitle")}
        </h2>
        <div className="cta-fade mt-8">
          <ArrowButton as="link" href="/booking" variant="dark">
            {t("ctaButton")}
          </ArrowButton>
        </div>
      </div>

      <div className="px-page-9 mt-14 sm:mt-20">
        <div className="relative h-[320px] overflow-hidden rounded-xs sm:h-[460px] lg:h-[560px]">
          <div ref={bgRef} className="absolute inset-x-0 -inset-y-[15%] will-change-transform">
            <Image
              src="/Pictures/navegaid-shopify-plus-experts.webp"
              alt=""
              fill
              sizes="100vw"
              className="object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

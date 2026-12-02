"use client";

import { useRef } from "react";
import Image from "next/image";
import { gsap } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useInView } from "react-intersection-observer";
import { useTranslations } from "next-intl";

export default function TestimonialsIntro({
  loading = "lazy",
}: {
  /** "eager" when the section is among a page's first two. */
  loading?: "eager" | "lazy";
} = {}) {
  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const descRef = useRef<HTMLParagraphElement>(null);
  const statsBoxRef = useRef<HTMLDivElement>(null);

  const { ref: inViewRef, inView } = useInView({
    threshold: 0.15,
    triggerOnce: true,
  });

  const t = useTranslations("TestimonialsPage.intro");

  // GSAP Animations
  useGSAP(
    () => {
      if (!inView) return;

      const tl = gsap.timeline();

      gsap.set([headingRef.current, descRef.current, statsBoxRef.current], {
        willChange: "transform, opacity",
      });

      tl.from(headingRef.current, {
        y: 60,
        opacity: 0,
        duration: 0.8,
        ease: "power3.out",
      })
        .from(
          descRef.current,
          {
            y: 40,
            opacity: 0,
            duration: 0.8,
            ease: "power3.out",
          },
          "-=0.5"
        )
        .from(
          statsBoxRef.current,
          {
            x: -40,
            opacity: 0,
            duration: 0.8,
            ease: "power2.out",
          },
          "-=0.6"
        )
        .add(() => {
          gsap.set([headingRef.current, descRef.current, statsBoxRef.current], {
            willChange: "auto",
          });
        });
    },
    { scope: sectionRef, dependencies: [inView] }
  );

  return (
    <section
      ref={(node) => {
        sectionRef.current = node;
        inViewRef(node);
      }}
      className="relative bg-white py-12 sm:py-16 md:py-20 lg:py-24"
    >
      {/* Container */}
      <div className="px-page-9">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-8 lg:gap-12">
          {/* Left Content */}
          <div className="flex-1">
            {/* Heading */}
            <h2
              ref={headingRef}
              className="section-title italic text-titleInk mb-4 sm:mb-6"
            >
              {t("title")}
            </h2>

            {/* Description */}
            <p
              ref={descRef}
              className="font-[Poppins] font-light text-black text-base sm:text-lg md:text-xl leading-relaxed max-w-[400px] sm:leading-7 md:leading-7"
            >
              {t("description")}
            </p>
          </div>

          {/* Right Stats Box */}
          <div ref={statsBoxRef} className="flex flex-col gap-4">
            {/* Stats Heading */}
            <div className="font-[Poppins] font-semibold italic text-black text-2xl sm:text-3xl md:text-4xl">
              {t("statsTitle")}
            </div>

            {/* Subtext */}
            <p className="font-[Poppins] font-light text-black text-xs leading-4 sm:text-[13px]">
              {t("statsDescription")}
            </p>

            {/* Client Logos & Stars */}
            <div className="flex items-center gap-3">
              {/* Logos */}
              <div className="flex -space-x-3">
                <div className="relative w-10 h-10 sm:w-[41px] sm:h-[41px] rounded-full border-2 border-white overflow-hidden bg-bgDark flex items-center justify-center p-1.5">
                  <Image
                    src="/website-logo/premlist-ecommerce-client-logo.webp"
                    alt="Premlist"
                    width={41}
                    height={41}
                    className="object-contain"
                    loading={loading}
                  />
                </div>
                <div className="relative w-10 h-10 sm:w-[41px] sm:h-[41px] rounded-full border-2 border-white overflow-hidden bg-bgDark flex items-center justify-center p-1.5">
                  <Image
                    src="/website-logo/galeri-labs-ecommerce-client-logo.webp"
                    alt="Galeri"
                    width={41}
                    height={41}
                    className="object-contain"
                    loading={loading}
                  />
                </div>
                <div className="relative w-10 h-10 sm:w-[41px] sm:h-[41px] rounded-full border-2 border-white overflow-hidden bg-white flex items-center justify-center p-1.5">
                  <Image
                    src="/website-logo/sol-eyewear-shopify-client-logo.avif"
                    alt="SOL Eyewear"
                    width={41}
                    height={41}
                    className="object-contain"
                    loading={loading}
                  />
                </div>
              </div>

              {/* Star Rating - Placeholder */}
              <div className="flex items-center gap-1">
                {[...Array(5)].map((_, index) => (
                  <svg
                    key={index}
                    className="w-4 h-4 sm:w-5 sm:h-5 text-accentYellow fill-accentYellow"
                    viewBox="0 0 24 24"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                  </svg>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

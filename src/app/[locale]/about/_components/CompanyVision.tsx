"use client";

import { useRef } from "react";
import { useInView } from "react-intersection-observer";
import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";

export default function CompanyVision() {
  const t = useTranslations("AboutPage.vision");
  const sectionRef = useRef<HTMLElement>(null);

  const { ref: inViewRef, inView } = useInView({
    threshold: 0.1,
    triggerOnce: true,
  });

  return (
    <section
      ref={(node) => {
        sectionRef.current = node;
        inViewRef(node);
      }}
      className="bg-white text-black px-page-9 py-10 md:py-12 lg:py-16"
    >
      <div className="max-w-[1440px] mx-auto">
        <div className="flex flex-col lg:flex-row items-center gap-8 lg:gap-12 xl:gap-16">
          {/* Left Side - Image with decorative arrow */}
          <div
            className={`relative w-full lg:w-[45%] transition-all duration-1000 ${
              inView ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
            }`}
          >
            {/* Image Container - Square aspect ratio */}
            <div className="relative aspect-square rounded-xs overflow-hidden">
              <Image
                src="/Pictures/navegaid-shopify-plus-experts.webp"
                alt="NAVEGaid e-commerce experts discussing Shopify Plus strategy"
                fill
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 45vw"
                loading="eager"
              />
            </div>

            {/* Decorative Arrow - Bottom Left */}
            <div className="absolute -bottom-4 -left-4 sm:-bottom-6 sm:-left-6 z-10">
              <div className="bg-accentBlue rounded-full p-3 sm:p-4 shadow-lg">
                <ArrowUpRight
                  className="w-6 h-6 sm:w-8 sm:h-8 text-white"
                  strokeWidth={2.5}
                />
              </div>
            </div>
          </div>

          {/* Right Side - Content */}
          <div
            className={`w-full lg:w-[55%] flex flex-col gap-6 lg:gap-8 transition-all duration-1000 delay-200 ${
              inView ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
            }`}
          >
            {/* Title with decorative arrow - Single line */}
            <div className="flex items-start gap-3">
              <h2 className="section-title tracking-tight">
                <span className="text-titleInk/45 italic">Company </span>
                <span className="text-titleInk italic">
                  Vision
                </span>
              </h2>
              <ArrowUpRight
                className="w-8 h-8 sm:w-10 sm:h-10 md:w-12 md:h-12 text-accentBlue mt-1 shrink-0"
                strokeWidth={2.5}
              />
            </div>

            {/* Mission Statement */}
            <p className="text-xl sm:text-2xl md:text-3xl lg:text-[32px] leading-[1.3] font-bold text-black max-w-[700px] sm:leading-8 md:leading-9">
              {t("statement")}
            </p>

            {/* Supporting Text */}
            <p className="text-base sm:text-lg md:text-xl leading-[1.7] font-medium text-black/80 max-w-[650px] sm:leading-7 md:leading-7">
              {t("supportingTextPlain")}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

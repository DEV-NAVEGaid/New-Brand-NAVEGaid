"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { enter } from "@/lib/utils/enter";

export default function AboutHero() {
  const t = useTranslations("AboutPage.hero");

  return (
    <section className="bg-bgDark text-white px-page-9 pt-24 pb-16 md:pt-32 md:pb-20 lg:pt-36 lg:pb-24">
      <div className="max-w-[1440px] mx-auto">
        {/* Header Section */}
        <div className="flex flex-col lg:flex-row items-center lg:items-center justify-between gap-6 lg:gap-10 mb-12 lg:mb-16">
          {/* Left: Title */}
          <div className="flex items-center justify-center lg:justify-start w-full lg:w-auto">
            <h1
              className="font-outfit font-light text-[32px] sm:text-h2 md:text-[64px] lg:text-hero xl:text-[88px] 2xl:text-[96px] leading-tight"
              style={{
                textShadow: "0 2px 8px rgba(0, 0, 0, 0.3)",
                clipPath: "polygon(0 0, 100% 0, 100% 100%, 0% 100%)",
              }}
            >
              {t("title")
                .split("")
                .map((char, index) => (
                  <span
                    key={index}
                    className="char enter-up inline-block"
                    style={enter(200 + index * 50, { y: "115px" })}
                  >
                    {char === " " ? "\u00A0" : char}
                  </span>
                ))}
            </h1>
          </div>

          {/* Right: Stats */}
          <div className="flex items-center flex-1 justify-center lg:justify-end">
            <p
              className="enter-up text-sm sm:text-base md:text-lg xl:text-xl leading-[1.45] max-w-[630px] font-medium text-center lg:text-left sm:leading-6 md:leading-7 xl:leading-7"
              style={enter(300)}
            >
              {t("stats")}
            </p>
          </div>
        </div>

        {/* Images and Description Section */}
        <div className="grid lg:grid-cols-[1fr_1.35fr] gap-6 lg:gap-10">
          {/* Left: Image and Description */}
          <div className="flex flex-col justify-between space-y-6">
            {/* Image - Height matches to align with button */}
            <div
              className="enter-up relative flex-1 min-h-[207px] overflow-hidden"
              style={enter(500, { x: "-50px", y: "0px" })}
            >
              <Image
                src="/Pictures/navegaid-shopify-partner-team-photo.webp"
                alt="NAVEGaid Shopify Plus partner development team"
                fill
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 40vw"
                priority
                fetchPriority="high"
              />
              {/* Gradient Overlay - Bottom */}
              <div className="absolute inset-0 bg-linear-to-t from-[#0D1F1F]/50 via-transparent to-transparent pointer-events-none" />
              {/* Gradient Overlay - Left fade */}
              <div className="absolute inset-0 hidden lg:block bg-linear-to-r from-[#0D1F1F]/40 to-transparent pointer-events-none" />
            </div>

            {/* Description and CTA */}
            <div className="space-y-6 md:space-y-8 text-center lg:text-left">
              <p
                className="enter-up text-sm md:text-base lg:text-lg leading-[1.75] max-w-[498px] mx-auto lg:mx-0 font-medium md:leading-6 lg:leading-7"
                style={enter(700)}
              >
                {t("description")}
              </p>
            </div>
          </div>

          {/* Right: Large Image */}
          <div
            className="enter-up relative aspect-video overflow-hidden"
            style={enter(600, { x: "50px", y: "0px" })}
          >
            <Image
              src="/Pictures/navegaid-web-development-team-photo.webp"
              alt="NAVEGaid web development team collaborating on e-commerce project"
              fill
              className="object-cover"
              sizes="(max-width: 1024px) 100vw, 60vw"
              loading="eager"
            />
            {/* Gradient Overlay - Bottom */}
            <div className="absolute inset-0 bg-linear-to-t from-[#0D1F1F]/50 via-transparent to-transparent pointer-events-none" />
            {/* Gradient Overlay - Right fade */}
            <div className="absolute inset-0 hidden lg:block bg-linear-to-l from-[#0D1F1F]/40 to-transparent pointer-events-none" />
          </div>
        </div>
      </div>
    </section>
  );
}

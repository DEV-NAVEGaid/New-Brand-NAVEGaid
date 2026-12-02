"use client";

import { useRef, ReactNode } from "react";
import { gsap, ScrollTrigger } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useInView } from "react-intersection-observer";
import TextHighlight from "@/components/ui/TextHighlight";

// Register ScrollTrigger plugin
if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

import { useTranslations } from "next-intl";

export default function OurStory() {
  const t = useTranslations("AboutPage.ourStory");
  const sectionRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const badgeRef = useRef<HTMLDivElement>(null);
  const content1Ref = useRef<HTMLParagraphElement>(null);
  const content2Ref = useRef<HTMLParagraphElement>(null);

  const { ref: inViewRef, inView } = useInView({
    threshold: 0.1,
    triggerOnce: true,
  });

  useGSAP(
    () => {
      if (!inView) return;

      const tl = gsap.timeline();

      tl.from(titleRef.current, {
        y: 100,
        opacity: 0,
        duration: 1,
        ease: "power3.out",
      })
        .from(
          badgeRef.current,
          {
            y: 50,
            opacity: 0,
            duration: 1,
            ease: "power3.out",
          },
          "-=0.6",
        )
        .from(
          [content1Ref.current, content2Ref.current],
          {
            y: 60,
            opacity: 0,
            duration: 1,
            ease: "power3.out",
            stagger: 0.15,
          },
          "-=0.6",
        );
    },
    { scope: sectionRef, dependencies: [inView] },
  );

  // ScrollTrigger for text highlights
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
              onComplete: () => {
                gsap.to(highlight, {
                  color: "#1a1a1a",
                  duration: 0.4,
                  ease: "power2.out",
                });
              },
            });
          },
          onLeaveBack: () => {
            gsap.to(highlight, {
              color: "inherit",
              duration: 0.4,
              ease: "power2.out",
              onComplete: () => {
                gsap.to(highlight, {
                  backgroundSize: "0% 100%",
                  duration: 0.6,
                  ease: "power3.out",
                });
              },
            });
          },
        });
      });
    },
    { scope: sectionRef },
  );

  return (
    <section
      ref={(node) => {
        sectionRef.current = node;
        inViewRef(node);
      }}
      className="bg-bgDark text-white px-page-9 py-12 md:py-16 lg:py-20 flex items-center"
    >
      <div className="max-w-[1440px] mx-auto w-full">
        <div className="space-y-16 lg:space-y-20">
          {/* Top row: Title and Badge on same line */}
          <div className="flex flex-col lg:flex-row lg:justify-between lg:items-start gap-8 lg:gap-16">
            {/* Left: Title */}
            <h2
              ref={titleRef}
              className="section-title tracking-tight whitespace-nowrap"
            >
              {t("title")}
            </h2>

            {/* Right: Badge Section */}
            <div
              ref={badgeRef}
              className="flex flex-col items-start lg:items-end lg:flex-1"
            >
              <div className="text-right">
                <div className="flex items-center justify-end gap-4 lg:gap-5">
                  <span className="text-base sm:text-lg md:text-xl font-semibold text-white">
                    {t("subtitle")}
                  </span>
                  <span className="w-12 lg:w-[45px] h-[2px] bg-accentYellow"></span>
                  <span className="text-base sm:text-lg md:text-xl font-semibold text-white/60">
                    {t("subtitle2")}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Main Content - Left aligned */}
          <div className="flex justify-start">
            <div className="w-full lg:w-[80%] space-y-10">
              <p
                ref={content1Ref}
                className="text-lg sm:text-xl md:text-2xl lg:text-3xl leading-[1.7] font-medium text-white text-left sm:leading-7 md:leading-8 lg:leading-9"
              >
                {t.rich("p1", {
                  highlight: (chunks: ReactNode) => (
                    <TextHighlight>{chunks}</TextHighlight>
                  ),
                })}{" "}
                {t.rich("p2", {
                  highlight: (chunks: ReactNode) => (
                    <TextHighlight>{chunks}</TextHighlight>
                  ),
                })}
              </p>

              <p
                ref={content2Ref}
                className="text-lg sm:text-xl md:text-2xl lg:text-3xl leading-[1.7] font-medium text-white text-left sm:leading-7 md:leading-8 lg:leading-9"
              >
                {t.rich("p3", {
                  highlight: (chunks: ReactNode) => (
                    <TextHighlight>{chunks}</TextHighlight>
                  ),
                })}{" "}
                {t.rich("p4", {
                  highlight: (chunks: ReactNode) => (
                    <TextHighlight>{chunks}</TextHighlight>
                  ),
                })}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

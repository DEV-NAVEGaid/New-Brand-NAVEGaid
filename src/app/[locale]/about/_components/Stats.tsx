"use client";

import { useRef, useState } from "react";
import { gsap, ScrollTrigger } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import TextHighlight from "@/components/ui/TextHighlight";

// Register ScrollTrigger plugin
if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

// Helper functions for number parsing
const parseStatNumber = (str: string): number => {
  return parseInt(str.replace(/[^0-9]/g, ""), 10);
};

const getStatSuffix = (str: string): string => {
  return str.replace(/[0-9]/g, "");
};

import { useTranslations } from "next-intl";

export default function Stats() {
  const t = useTranslations("AboutPage.stats");

  const stats = [
    {
      key: "revenue",
      number: t("revenue.number"),
      title: t("revenue.title"),
    },
    {
      key: "projects",
      number: t("projects.number"),
      title: t("projects.title"),
    },
    {
      key: "retention",
      number: t("retention.number"),
      title: t("retention.title"),
    },
  ];

  const sectionRef = useRef<HTMLElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const counterRefs = useRef<{ value: number }[]>([
    { value: 0 },
    { value: 0 },
    { value: 0 },
  ]);
  // The server HTML carries the real numbers, so crawlers, no-JS readers and
  // page screenshots never see "0%".
  const [displayNumbers, setDisplayNumbers] = useState<string[]>(
    stats.map((stat) => stat.number),
  );

  useGSAP(
    () => {
      if (!sectionRef.current || !containerRef.current) return;

      // Count up once when the section is reached, then keep the final numbers
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top 75%", // Start when section is about to enter viewport
          once: true,
        },
      });

      // Still below the fold: start from 0 so the count-up is what the visitor sees
      if (sectionRef.current.getBoundingClientRect().top > window.innerHeight * 0.75) {
        setDisplayNumbers(stats.map((stat) => `0${getStatSuffix(stat.number)}`));
      }

      // Animate each counter sequentially
      stats.forEach((stat, index) => {
        const target = parseStatNumber(stat.number);
        const suffix = getStatSuffix(stat.number);

        tl.fromTo(
          counterRefs.current[index],
          { value: 0 },
          {
            value: target,
            duration: 0.8, // Faster
            ease: "none",
            onUpdate: () => {
              const currentValue = Math.round(counterRefs.current[index].value);
              setDisplayNumbers((prev) => {
                const newNumbers = [...prev];
                newNumbers[index] = `${currentValue}${suffix}`;
                return newNumbers;
              });
            },
          },
          index * 0.05, // Much smaller stagger for nearly simultaneous counting
        );
      });
    },
    { scope: sectionRef, dependencies: [] },
  );

  // ScrollTrigger for text highlights
  useGSAP(
    () => {
      const highlights = gsap.utils.toArray<HTMLElement>(".text-highlight");

      highlights.forEach((highlight) => {
        ScrollTrigger.create({
          trigger: sectionRef.current,
          start: "top 75%", // Trigger earlier
          onEnter: () => {
            gsap.to(highlight, {
              backgroundSize: "100% 100%",
              duration: 0.6, // Faster
              ease: "power3.out",
              onComplete: () => {
                gsap.to(highlight, {
                  color: "#1a1a1a",
                  duration: 0.4, // Faster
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
                  duration: 0.6, // Faster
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
      ref={sectionRef}
      className="bg-bgDark text-white px-6 py-12 md:py-20 md:px-12 lg:px-24 relative"
    >
      <div ref={containerRef} className="w-full mx-auto max-w-[1400px]">
        {/* Title - Centered at Top */}
        <div className="text-center max-w-3xl mx-auto mb-12 md:mb-16">
          <h2 className="section-title text-white">
            {t("title")}
          </h2>
        </div>
        {/* Stats in One Row */}
        <div className="flex flex-col md:flex-row justify-center items-center gap-8 md:gap-12 lg:gap-16 mb-12 md:mb-16">
          {stats.map((stat, index) => (
            <div key={index} className="flex flex-col items-center text-center">
              {/* Count Number - White Background */}
              <div
                className="text-[15vw] sm:text-[12vw] md:text-[6vw] lg:text-[7vw] font-semibold leading-none tracking-tight mb-4"
                style={{
                  fontFamily: "'Poppins', sans-serif",
                  letterSpacing: "-0.01em",
                  lineHeight: "100%",
                  backgroundColor: "#FFFFFF",
                  color: "#1a1a1a",
                  display: "inline-block",
                  padding: "0.2em 0.4em",
                  minWidth: "2.5em",
                  textAlign: "center",
                }}
              >
                {displayNumbers[index]}
              </div>

              {/* Stat Title */}
              <h3
                className="text-xl sm:text-2xl md:text-2xl lg:text-3xl font-semibold text-white"
                style={{ fontFamily: "'Poppins', sans-serif" }}
              >
                {stat.title}
              </h3>
            </div>
          ))}
        </div>
        {/* Subtitle - Below Stats */}
        <div className="text-center max-w-3xl mx-auto">
          <p
            className="text-lg sm:text-xl md:text-2xl lg:text-3xl text-white/80 font-medium leading-relaxed sm:leading-7 md:leading-8 lg:leading-9"
            style={{ fontFamily: "'Poppins', sans-serif" }}
          >
            {t.rich("description", {
              highlight: (chunks: React.ReactNode) => (
                <TextHighlight>{chunks}</TextHighlight>
              ),
            })}
          </p>
        </div>
      </div>
    </section>
  );
}

"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import Image from "next/image";
import { gsap } from "@/lib/utils/animation";
import { enter } from "@/lib/utils/enter";
import { testimonials } from "@/lib/data/testimonials";

// The testimonials that have a website screenshot (SOL Eyewear, Galeri)
const featuredTestimonials = [
  testimonials[3],
  testimonials[2],
];

import { useTranslations } from "next-intl";

export default function TestimonialsHero({
  as: Heading = "h1",
  priority = true,
}: {
  /** Demote to h2 when this section is reused on a page that already has an h1. */
  as?: "h1" | "h2";
  /** Preload the slide images; turn off when the section sits below a page's first two sections. */
  priority?: boolean;
} = {}) {
  const t = useTranslations("TestimonialsPage.hero");
  const tQuotes = useTranslations("TestimonialsPage.quotes");

  const sectionRef = useRef<HTMLElement>(null);
  const imageContainerRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLHeadingElement>(null);
  const designationRef = useRef<HTMLParagraphElement>(null);
  const quoteRef = useRef<HTMLParagraphElement>(null);
  const avatarRef = useRef<HTMLDivElement>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [displayIndex, setDisplayIndex] = useState(0);

  // Add loading state for images
  const [isCarouselReady, setIsCarouselReady] = useState(false);
  const loadedImagesCount = useRef(0);

  // Helper to get quote key
  const getQuote = useCallback(
    (id: number | string) => {
      // Determine the base ID (1-6)
      const numericId =
        typeof id === "string" ? parseInt(id.toString().split("-")[0]) : id;
      const baseId = numericId > 6 ? numericId - 6 : numericId;
      return tQuotes(`${baseId}`);
    },
    [tQuotes],
  );

  // Handle image load
  const handleImageLoad = useCallback(() => {
    loadedImagesCount.current += 1;
    // All 3 images loaded
    if (loadedImagesCount.current === featuredTestimonials.length) {
      // Wait for layout to settle, then position cards BEFORE revealing
      setTimeout(() => {
        // Position cards first (without animation since carousel is hidden)
        if (!imageContainerRef.current) return;

        const containerWidth = imageContainerRef.current.offsetWidth;
        const gap = calculateGap(containerWidth);
        const maxStickUp = gap * 0.8;

        featuredTestimonials.forEach((_, index) => {
          const img = imageContainerRef.current?.querySelector(
            `[data-index="${index}"]`,
          ) as HTMLImageElement;
          if (!img) return;

          const offset =
            (index - 0 + featuredTestimonials.length) %
            featuredTestimonials.length;
          const zIndex = featuredTestimonials.length - Math.abs(offset);
          const opacity = index === 0 ? 1 : 1;
          const scale = index === 0 ? 1 : 0.85;

          let translateX, translateY, rotateY;
          if (offset === 0) {
            translateX = "0%";
            translateY = "0%";
            rotateY = 0;
          } else if (offset === 1 || offset === -2) {
            translateX = "20%";
            translateY = `-${(maxStickUp / img.offsetHeight) * 100}%`;
            rotateY = -15;
          } else {
            translateX = "-20%";
            translateY = `-${(maxStickUp / img.offsetHeight) * 100}%`;
            rotateY = 15;
          }

          // Set immediately without animation
          gsap.set(img, {
            zIndex: zIndex,
            opacity: opacity,
            scale: scale,
            x: translateX,
            y: translateY,
            rotateY: rotateY,
          });
        });

        // Now that cards are positioned, reveal the carousel
        setTimeout(() => {
          setIsCarouselReady(true);
        }, 100);
      }, 500);
    }
  }, []);

  // Calculate dynamic gap based on container width
  const calculateGap = (width: number): number => {
    const minWidth = 1024;
    const maxWidth = 1456;
    const minGap = 60;
    const maxGap = 86;

    if (width <= minWidth) return minGap;
    if (width >= maxWidth)
      return Math.max(minGap, maxGap + 0.06018 * (width - maxWidth));

    return (
      minGap + (maxGap - minGap) * ((width - minWidth) / (maxWidth - minWidth))
    );
  };

  // Animate words with stagger effect
  const animateWords = useCallback(() => {
    gsap.from(".testimonial-word", {
      opacity: 0,
      y: 10,
      stagger: 0.02,
      duration: 0.2,
      ease: "power2.out",
    });
  }, []);

  // Update testimonial with direction (1 for next, -1 for prev)
  const updateTestimonial = useCallback(
    (direction: number) => {
      setActiveIndex((prevIndex) => {
        const newIndex =
          (prevIndex + direction + featuredTestimonials.length) %
          featuredTestimonials.length;

        if (!imageContainerRef.current) return newIndex;

        const containerWidth = imageContainerRef.current.offsetWidth;
        const gap = calculateGap(containerWidth);
        const maxStickUp = gap * 0.8; // 80% of the calculated gap

        featuredTestimonials.forEach((testimonial, index) => {
          const img = imageContainerRef.current?.querySelector(
            `[data-index="${index}"]`,
          ) as HTMLImageElement;
          if (!img) return;

          const offset =
            (index - newIndex + featuredTestimonials.length) %
            featuredTestimonials.length;
          const zIndex = featuredTestimonials.length - Math.abs(offset);
          const opacity = index === newIndex ? 1 : 1;
          const scale = index === newIndex ? 1 : 0.85;

          let translateX, translateY, rotateY;
          if (offset === 0) {
            translateX = "0%";
            translateY = "0%";
            rotateY = 0;
          } else if (offset === 1 || offset === -2) {
            translateX = "20%";
            translateY = `-${(maxStickUp / img.offsetHeight) * 100}%`;
            rotateY = -15;
          } else {
            translateX = "-20%";
            translateY = `-${(maxStickUp / img.offsetHeight) * 100}%`;
            rotateY = 15;
          }

          gsap.to(img, {
            zIndex: zIndex,
            opacity: opacity,
            scale: scale,
            x: translateX,
            y: translateY,
            rotateY: rotateY,
            duration: 0.8,
            ease: "power3.out",
          });
        });

        // Animate name, designation, and avatar
        if (nameRef.current && designationRef.current && avatarRef.current) {
          gsap.to(
            [nameRef.current, designationRef.current, avatarRef.current],
            {
              opacity: 0,
              y: -20,
              duration: 0.3,
              ease: "power2.in",
              onComplete: () => {
                setDisplayIndex(newIndex);
                if (
                  nameRef.current &&
                  designationRef.current &&
                  avatarRef.current
                ) {
                  // Small delay to allow React to update the DOM
                  setTimeout(() => {
                    gsap.to(
                      [
                        nameRef.current,
                        designationRef.current,
                        avatarRef.current,
                      ],
                      {
                        opacity: 1,
                        y: 0,
                        duration: 0.3,
                        ease: "power2.out",
                      },
                    );
                  }, 50);
                }
              },
            },
          );
        }

        // Animate quote
        if (quoteRef.current) {
          gsap.to(quoteRef.current, {
            opacity: 0,
            y: -20,
            duration: 0.3,
            ease: "power2.in",
            onComplete: () => {
              if (quoteRef.current) {
                // Use helper to translate quote
                const translatedQuote = getQuote(
                  featuredTestimonials[newIndex].id,
                );
                quoteRef.current.textContent = "";
                  translatedQuote.split(" ").forEach((word, i) => {
                    if (i > 0) {
                      quoteRef.current!.appendChild(document.createTextNode(" "));
                    }
                    const span = document.createElement("span");
                    span.className = "testimonial-word inline-block";
                    span.textContent = word;
                    quoteRef.current!.appendChild(span);
                  });
                gsap.to(quoteRef.current, {
                  opacity: 1,
                  y: 0,
                  duration: 0.3,
                  ease: "power2.out",
                });
                animateWords();
              }
            },
          });
        }

        return newIndex;
      });
    },
    [animateWords, getQuote],
  );

  // Autoplay disabled - users can click to navigate manually

  // Handle window resize - reposition cards without animation
  useEffect(() => {
    if (isCarouselReady) {
      const handleResize = () => {
        if (!imageContainerRef.current) return;

        const containerWidth = imageContainerRef.current.offsetWidth;
        const gap = calculateGap(containerWidth);
        const maxStickUp = gap * 0.8;

        featuredTestimonials.forEach((_, index) => {
          const img = imageContainerRef.current?.querySelector(
            `[data-index="${index}"]`,
          ) as HTMLImageElement;
          if (!img) return;

          const offset =
            (index - activeIndex + featuredTestimonials.length) %
            featuredTestimonials.length;
          const zIndex = featuredTestimonials.length - Math.abs(offset);
          const opacity = index === activeIndex ? 1 : 1;
          const scale = index === activeIndex ? 1 : 0.85;

          let translateX, translateY, rotateY;
          if (offset === 0) {
            translateX = "0%";
            translateY = "0%";
            rotateY = 0;
          } else if (offset === 1 || offset === -2) {
            translateX = "20%";
            translateY = `-${(maxStickUp / img.offsetHeight) * 100}%`;
            rotateY = -15;
          } else {
            translateX = "-20%";
            translateY = `-${(maxStickUp / img.offsetHeight) * 100}%`;
            rotateY = 15;
          }

          gsap.set(img, {
            zIndex: zIndex,
            opacity: opacity,
            scale: scale,
            x: translateX,
            y: translateY,
            rotateY: rotateY,
          });
        });
      };

      window.addEventListener("resize", handleResize);
      return () => window.removeEventListener("resize", handleResize);
    }
  }, [activeIndex, isCarouselReady]);

  // Handle card click to advance to next testimonial
  const handleCardClick = () => {
    if (!isCarouselReady) return;
    updateTestimonial(1);
  };

  // Animate carousel fade-in when ready
  useEffect(() => {
    if (isCarouselReady && imageContainerRef.current) {
      gsap.to(imageContainerRef.current, {
        opacity: 1,
        duration: 1,
        ease: "power2.out",
      });
    }
  }, [isCarouselReady]);

  return (
    <section
      ref={sectionRef}
      className="relative bg-bgDark pt-24 pb-12 sm:pt-28 sm:pb-14 md:pt-32 md:pb-16 lg:pt-36"
      style={{ isolation: "isolate", overflow: "visible" }}
    >
      {/* Container */}
      <div
        className="px-page-9"
        style={{ overflow: "visible" }}
      >
        <div
          className="grid grid-cols-1 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-6 md:gap-8 lg:gap-12"
          style={{ overflow: "visible" }}
        >
          {/* Left Column: Static Header + Testimonial Content */}
          <div
            className="relative flex flex-col justify-start"
            style={{ zIndex: 9998, overflow: "visible" }}
          >
            {/* Static Header */}
            <div
              className="relative mb-8 sm:mb-12 lg:mb-16 text-center md:text-left"
              style={{ zIndex: 9999 }}
            >
              <Heading
                className="section-title text-white mb-4"
                style={{
                  textShadow: "0 2px 8px rgba(0, 0, 0, 0.3)",
                  clipPath: "polygon(0 0, 200% 0, 200% 100%, 0% 100%)",
                  position: "relative",
                  zIndex: 9999,
                  whiteSpace: "nowrap",
                }}
                aria-label={t("title")}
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
              </Heading>
              <p
                className="enter-up font-medium italic text-[#cccccc] text-base sm:text-lg md:text-xl xl:text-2xl leading-relaxed max-w-md mx-auto md:mx-0 font-geist sm:leading-7 md:leading-7 xl:leading-8"
                style={{ textShadow: "0 1px 4px rgba(0, 0, 0, 0.3)", ...enter(300) }}
              >
                {t("description")}
              </p>
            </div>

            {/* Testimonial Content Card */}
            <div className="relative z-20 flex flex-col justify-between flex-1">
              <div
                className="enter-up bg-white rounded-xs sm:rounded-xs p-6 sm:p-8 lg:p-10 shadow-lg hover:shadow-xl transition-shadow duration-300 select-none"
                style={enter(500)}
              >
                {/* Star Rating */}
                <div className="flex items-center gap-1 mb-6">
                  {[...Array(5)].map((_, index) => (
                    <svg
                      key={index}
                      className="w-5 h-5 sm:w-6 sm:h-6 text-accentYellow fill-accentYellow"
                      viewBox="0 0 24 24"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                    </svg>
                  ))}
                </div>

                {/* Quote */}
                <p
                  ref={quoteRef}
                  className="text-lg sm:text-xl lg:text-2xl text-gray-900 leading-relaxed font-geist mb-8 sm:leading-7 lg:leading-8"
                >
                  {getQuote(featuredTestimonials[displayIndex].id)}
                </p>

                {/* Author Info */}
                <div className="flex items-center gap-4">
                  {/* Avatar/Logo Area */}
                  <div
                    ref={avatarRef}
                    className="shrink-0 w-16 h-16 sm:w-20 sm:h-20 rounded-full flex items-center justify-center border border-bgDark overflow-hidden relative"
                    style={{
                      backgroundColor:
                        featuredTestimonials[displayIndex].logoBg || "#0d1f1f",
                    }}
                  >
                    {featuredTestimonials[displayIndex].logo ? (
                      <div className="relative w-full h-full p-2">
                        <Image
                          src={featuredTestimonials[displayIndex].logo}
                          alt={`${featuredTestimonials[displayIndex].authorRole} logo`}
                          fill
                          className="object-contain"
                          sizes="80px"
                          loading={priority ? "eager" : "lazy"}
                        />
                      </div>
                    ) : (
                      <div className="w-full h-full bg-[#2C5F5F] flex items-center justify-center">
                        <span className="text-white font-light text-sm sm:text-base font-outfit">
                          {featuredTestimonials[displayIndex].authorName
                            .split(" ")
                            .map((n) => n[0])
                            .join("")}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Name and Role */}
                  <div>
                    <h2
                      ref={nameRef}
                      className="text-lg sm:text-xl font-light text-gray-900 font-outfit"
                    >
                      {featuredTestimonials[displayIndex].authorName}
                    </h2>
                    <p
                      ref={designationRef}
                      className="text-sm sm:text-base text-gray-600 font-geist"
                    >
                      {featuredTestimonials[displayIndex].authorRole}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Image Container with 3D Stack Effect */}
          <div className="flex items-center">
            <div
              ref={imageContainerRef}
              onClick={handleCardClick}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleCardClick();
                }
              }}
              className="relative w-full aspect-card cursor-pointer select-none group"
              style={{
                opacity: 0, // Hidden until images load
                zIndex: 1,
              }}
              aria-label="Click to see next testimonial"
            >
              {featuredTestimonials.map((testimonial, index) => (
                <div
                  key={testimonial.id}
                  data-index={index}
                  className="absolute inset-0 w-full h-full shadow-[0_10px_30px_rgba(0,0,0,0.2)] overflow-hidden transition-shadow duration-300 group-hover:shadow-[0_15px_40px_rgba(0,0,0,0.3)] border border-white/10"
                  style={{
                    backgroundColor: testimonial.websiteScreenshot
                      ? "transparent"
                      : testimonial.logoBg || "#0d1f1f",
                  }}
                >
                  {testimonial.websiteScreenshot ? (
                    <div className="relative w-full h-full">
                      <Image
                        src={testimonial.websiteScreenshot}
                        alt={t("screenshotAlt", { company: testimonial.authorRole })}
                        fill
                        className="object-cover object-top pointer-events-none"
                        sizes="(max-width: 768px) 100vw, 50vw"
                        priority={priority}
                        fetchPriority={priority && index === 0 ? "high" : undefined}
                        onLoad={handleImageLoad}
                      />
                    </div>
                  ) : testimonial.logo ? (
                    <div className="relative w-full h-full p-12 sm:p-16 flex items-center justify-center">
                      <Image
                        src={testimonial.logo}
                        alt={testimonial.authorRole}
                        fill
                        className="object-contain pointer-events-none"
                        sizes="(max-width: 768px) 100vw, 50vw"
                        priority={priority}
                        fetchPriority={priority && index === 0 ? "high" : undefined}
                        onLoad={handleImageLoad}
                      />
                    </div>
                  ) : (
                    testimonial.avatarImage && (
                      <Image
                        src={testimonial.avatarImage}
                        alt={testimonial.authorName}
                        fill
                        className="object-cover pointer-events-none"
                        sizes="(max-width: 768px) 100vw, 50vw"
                        priority={priority}
                        fetchPriority={priority && index === 0 ? "high" : undefined}
                        onLoad={handleImageLoad}
                      />
                    )
                  )}
                </div>
              ))}

              {/* Click indicator overlay */}
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors duration-300 pointer-events-none" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

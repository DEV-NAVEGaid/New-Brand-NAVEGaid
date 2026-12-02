"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Image from "next/image";
import { gsap, Flip } from "@/lib/utils/animation-flip";
import { testimonials } from "@/lib/data/testimonials";

// Hook to get responsive values based on screen size (debounced)
function useResponsiveValues() {
  const [values, setValues] = useState({
    maxLength: 400,
    cardOffset: 18,
    isMobile: false,
  });

  const updateValues = useCallback(() => {
    const width = window.innerWidth;
    if (width < 640) {
      setValues({
        maxLength: 150,
        cardOffset: 10,
        isMobile: true,
      });
    } else if (width < 768) {
      setValues({
        maxLength: 200,
        cardOffset: 14,
        isMobile: false,
      });
    } else if (width < 1024) {
      setValues({
        maxLength: 280,
        cardOffset: 16,
        isMobile: false,
      });
    } else {
      setValues({
        maxLength: 350,
        cardOffset: 18,
        isMobile: false,
      });
    }
  }, []);

  useEffect(() => {
    updateValues();
    let timeoutId: ReturnType<typeof setTimeout>;
    const debouncedUpdate = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(updateValues, 150);
    };
    window.addEventListener("resize", debouncedUpdate);
    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener("resize", debouncedUpdate);
    };
  }, [updateValues]);

  return values;
}

interface FeaturedTestimonial {
  id: number | string;
  image: string;
  logo?: string;
  logoBg?: string;
  rating: number;
  quote: string;
  name: string;
  role: string;
}

// All 5 unique testimonials - Semir (longest) first to show in front
const allTestimonials: FeaturedTestimonial[] = [
  {
    id: testimonials[1].id,
    image: testimonials[1].avatarImage!,
    logo: testimonials[1].logo,
    logoBg: testimonials[1].logoBg,
    rating: testimonials[1].rating,
    quote: testimonials[1].quote,
    name: testimonials[1].authorName,
    role: testimonials[1].authorRole,
  },
  {
    id: testimonials[0].id,
    image: testimonials[0].avatarImage!,
    logo: testimonials[0].logo,
    logoBg: testimonials[0].logoBg,
    rating: testimonials[0].rating,
    quote: testimonials[0].quote,
    name: testimonials[0].authorName,
    role: testimonials[0].authorRole,
  },
  {
    id: testimonials[2].id,
    image: testimonials[2].avatarImage!,
    logo: testimonials[2].logo,
    logoBg: testimonials[2].logoBg,
    rating: testimonials[2].rating,
    quote: testimonials[2].quote,
    name: testimonials[2].authorName,
    role: testimonials[2].authorRole,
  },
  {
    id: testimonials[3].id,
    image: testimonials[3].avatarImage!,
    logo: testimonials[3].logo,
    logoBg: testimonials[3].logoBg,
    rating: testimonials[3].rating,
    quote: testimonials[3].quote,
    name: testimonials[3].authorName,
    role: testimonials[3].authorRole,
  },
  {
    id: testimonials[4].id,
    image: testimonials[4].avatarImage!,
    logo: testimonials[4].logo,
    logoBg: testimonials[4].logoBg,
    rating: testimonials[4].rating,
    quote: testimonials[4].quote,
    name: testimonials[4].authorName,
    role: testimonials[4].authorRole,
  },
];

import { useTranslations } from "next-intl";

// Helper to truncate text at word boundary
const truncateText = (text: string, maxLength: number = 400) => {
  if (text.length <= maxLength) return { text, isTruncated: false };
  const truncated = text.slice(0, maxLength).replace(/\s+\S*$/, "");
  return { text: truncated + "...", isTruncated: true };
};

export default function FeaturedTestimonialsSection() {
  const t = useTranslations("TestimonialsPage.featured");
  const tQuotes = useTranslations("TestimonialsPage.quotes");

  const [cards, setCards] = useState(allTestimonials);
  const [expandedCardId, setExpandedCardId] = useState<number | string | null>(
    null,
  );
  const sliderRef = useRef<HTMLDivElement>(null);
  const isAnimatingRef = useRef(false);
  const { maxLength, cardOffset, isMobile } = useResponsiveValues();

  const moveCard = () => {
    if (!sliderRef.current || isAnimatingRef.current) return;

    isAnimatingRef.current = true;
    setExpandedCardId(null); // Reset expansion when cards rotate

    const items = sliderRef.current.querySelectorAll(".testimonial-item");
    const state = Flip.getState(items);

    // Move last card to front
    setCards((prev) => {
      const newCards = [...prev];
      const lastCard = newCards.pop()!;
      newCards.unshift(lastCard);
      return newCards;
    });

    // Wait for React to update DOM, then animate
    requestAnimationFrame(() => {
      Flip.from(state, {
        targets: ".testimonial-item",
        duration: 0.3,
        ease: "sine.inOut",
        absolute: true,
        onEnter: (elements) => {
          gsap.fromTo(
            elements,
            { yPercent: 20, opacity: 0 },
            { yPercent: 0, opacity: 1, duration: 0.3, ease: "expo.out" },
          );
        },
        onLeave: (elements) => {
          gsap.to(elements, {
            duration: 0.3,
            yPercent: 5,
            xPercent: -5,
            opacity: 0,
            ease: "expo.out",
          });
        },
        onComplete: () => {
          isAnimatingRef.current = false;
        },
      });
    });
  };

  useEffect(() => {
    return () => {
      gsap.killTweensOf(".testimonial-item");
    };
  }, []);

  // Calculate position for each card (stack from top-right)
  const getCardStyle = (index: number) => {
    const offset = index * cardOffset;
    // On mobile, center the stack more; on desktop keep original positioning
    const baseLeft = isMobile ? 25 : 30;
    return {
      left: `${baseLeft - offset}px`,
      top: `${offset}px`,
    };
  };

  return (
    <section className="bg-bgDark pt-8 md:pt-12 lg:pt-14 pb-20 md:pb-28 lg:pb-32">
      <div className="px-page-9">
        <header className="mb-12 md:mb-14 text-center">
          <p className="section-eyebrow font-geist-mono text-white mb-3">
            {t("label")}
          </p>
          <h2 className="section-title text-white max-w-[600px] mx-auto mb-2">
            {t("title")}
          </h2>
        </header>

        {/* Card Slider */}
        <div className="flex justify-center items-center py-2 overflow-visible px-2 sm:px-0">
          <div
            ref={sliderRef}
            className="relative w-[min(calc(100vw-3rem),280px)] min-h-[360px] sm:w-[440px] sm:min-h-[400px] md:w-[560px] md:min-h-[420px] lg:w-[620px] lg:min-h-[440px]"
          >
            {cards.map((testimonial, index) => {
              const fullQuote = tQuotes(`${testimonial.id}`);
              const isExpanded = expandedCardId === testimonial.id;
              const { text: displayText, isTruncated } = truncateText(
                fullQuote,
                maxLength,
              );

              // The cards carry no z-index, so DOM order decides paint order:
              // the LAST card is the one drawn on top. Interactivity has to sit
              // on that card, not on index 0 (which is buried at the back).
              const isFrontCard = index === cards.length - 1;

              return (
                <div
                  key={testimonial.id}
                  onClick={isFrontCard ? moveCard : undefined}
                  className={`testimonial-item absolute w-[min(calc(100vw-3rem),280px)] sm:w-[440px] md:w-[560px] lg:w-[620px] ${isFrontCard ? "cursor-pointer" : "pointer-events-none"}`}
                  style={{
                    ...getCardStyle(index),
                  }}
                >
                  <div className="w-full bg-bgDark border-2 border-white rounded-xs shadow-lg p-4 sm:p-6 md:p-8 flex flex-col h-[300px] sm:h-[340px] md:h-[360px] lg:h-[380px]">
                    {/* Star Rating */}
                    <div className="flex gap-1 mb-3 sm:mb-4 shrink-0">
                      {[...Array(5)].map((_, i) => (
                        <svg
                          key={i}
                          className="w-4 h-4 sm:w-5 sm:h-5 text-accentYellow fill-accentYellow"
                          viewBox="0 0 24 24"
                        >
                          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                        </svg>
                      ))}
                    </div>

                    {/* Quote - scrollable when expanded */}
                    <div
                      className={`mb-4 sm:mb-6 flex-1 min-h-0 ${isExpanded ? "overflow-y-auto pr-2" : "overflow-hidden"}`}
                      {...(isExpanded ? { "data-lenis-prevent": true } : {})}
                    >
                      <blockquote className="text-sm sm:text-base text-white font-geist leading-relaxed sm:leading-6">
                        &ldquo;{isExpanded ? fullQuote : displayText}&rdquo;
                      </blockquote>
                      {isTruncated && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedCardId(
                              isExpanded ? null : testimonial.id,
                            );
                          }}
                          className="mt-2 text-sm text-accentYellow hover:text-[#f5dc6a] font-geist transition-colors"
                        >
                          {isExpanded ? "Show less" : "Read more"}
                        </button>
                      )}
                    </div>

                    {/* Author Info */}
                    <div className="flex items-center gap-3 sm:gap-4 shrink-0">
                      <div
                        className="w-12 h-12 sm:w-14 sm:h-14 rounded-full overflow-hidden border border-[#1f3d3d] shrink-0 flex items-center justify-center relative p-2"
                        style={{
                          backgroundColor: testimonial.logoBg || "#0d1f1f",
                        }}
                      >
                        {testimonial.logo ? (
                          <div className="relative w-full h-full">
                            <Image
                              src={testimonial.logo}
                              alt={`${testimonial.role} logo`}
                              fill
                              sizes="40px"
                              className="object-contain"
                            />
                          </div>
                        ) : testimonial.image ? (
                          <Image
                            src={testimonial.image}
                            alt=""
                            width={56}
                            height={56}
                            className="object-cover w-full h-full"
                          />
                        ) : (
                          <div className="w-full h-full bg-bgDark flex items-center justify-center">
                            <span className="text-white font-outfit font-light text-xs sm:text-sm">
                              {testimonial.name
                                .split(" ")
                                .map((n) => n[0])
                                .join("")}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-geist text-white text-sm sm:text-base leading-tight sm:leading-6">
                          {testimonial.name}
                        </p>
                        <p className="font-geist text-gray-300 text-xs sm:text-sm leading-tight sm:leading-5">
                          {testimonial.role}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

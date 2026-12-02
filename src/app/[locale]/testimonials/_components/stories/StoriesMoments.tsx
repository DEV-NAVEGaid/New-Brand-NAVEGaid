"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import { useGSAP } from "@gsap/react";
import { useTranslations } from "next-intl";
import { gsap, easeOut, offscreen, prefersReducedMotion, revealLines, ScrollTrigger } from "./motion";
import { uniqueTestimonials } from "./StoriesSlider";

const INITIAL = 4;

function Spinner() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-4 animate-[spin_3s_linear_infinite]" fill="none" stroke="currentColor" strokeWidth={1.5}>
      {Array.from({ length: 8 }).map((_, i) => (
        <line key={i} x1="12" y1="3" x2="12" y2="7" transform={`rotate(${i * 45} 12 12)`} opacity={0.3 + i * 0.09} />
      ))}
    </svg>
  );
}

export default function StoriesMoments() {
  const t = useTranslations("TestimonialsPage.stories");
  const tQuotes = useTranslations("TestimonialsPage.quotes");
  const sectionRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [visible, setVisible] = useState(INITIAL);
  const prevVisible = useRef(INITIAL);

  const items = uniqueTestimonials;

  // Cards rise in as they scroll into view.
  useGSAP(
    () => {
      revealLines(titleRef.current);
      if (prefersReducedMotion()) return;
      const cards = offscreen<HTMLElement>(gsap.utils.toArray(".moment-card", sectionRef.current));
      cards.forEach((card) => {
        gsap.from(card, {
          y: 50,
          opacity: 0,
          duration: 1,
          ease: easeOut(),
          scrollTrigger: { trigger: card, start: "top 90%", once: true },
        });
      });
    },
    { scope: sectionRef },
  );

  // Newly loaded cards stagger in, then the page re-measures for the taller section.
  useLayoutEffect(() => {
    if (visible === prevVisible.current) return;
    const fresh = gsap.utils
      .toArray<HTMLElement>(".moment-card", sectionRef.current)
      .slice(prevVisible.current);
    prevVisible.current = visible;
    if (!prefersReducedMotion()) {
      gsap.from(fresh, { y: 40, opacity: 0, duration: 0.9, stagger: 0.08, ease: easeOut() });
    }
    ScrollTrigger.refresh();
  }, [visible]);

  return (
    // data-no-cascade: CascadeLinks would otherwise rewrite "Load More" before hydration.
    <section ref={sectionRef} data-no-cascade className="bg-white pb-20 pt-10 text-[#242424] sm:py-24 lg:py-32">
      <div className="px-page-9">
        <h2
          ref={titleRef}
          className="section-title mx-auto mb-12 max-w-[20ch] text-center tracking-[-0.02em] text-titleInk sm:mb-16"
        >
          {t("momentsTitleLine1")}
          <br />
          {t("momentsTitleLine2")}
        </h2>

        <div className="columns-1 gap-4 md:columns-2 lg:gap-5">
          {items.slice(0, visible).map((item) => (
            <article
              key={item.id}
              className="moment-card mb-4 break-inside-avoid rounded-xs bg-[#f4f4f4] p-5 transition-shadow duration-500 hover:shadow-[0_20px_40px_-24px_rgba(0,0,0,0.25)] sm:p-6 lg:mb-5"
            >
              <p className="font-geist text-[15px] leading-[1.45] tracking-[-0.01em] sm:text-base">
                &ldquo;{tQuotes(`${item.id}`)}&rdquo;
              </p>
              <div className="mt-6 flex items-center gap-3 rounded-xs bg-[#ebebeb] p-3">
                <div className="relative size-10 shrink-0 overflow-hidden rounded-full bg-white">
                  {item.avatarImage ? (
                    <Image src={item.avatarImage} alt="" fill sizes="40px" className="object-cover" />
                  ) : (
                    <span className="flex size-full items-center justify-center text-sm">{item.authorInitials}</span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="font-geist text-[13px] font-medium leading-tight">{item.authorName}</p>
                  <p className="font-geist text-[12px] leading-tight text-black/55">{item.authorRole}</p>
                </div>
              </div>
            </article>
          ))}
        </div>

        {visible < items.length && (
          <button
            type="button"
            onClick={() => setVisible(items.length)}
            className="font-geist mt-6 flex w-full items-center justify-between rounded-xs bg-[#f4f4f4] px-5 py-5 text-[13px] font-medium transition-colors duration-300 hover:bg-[#ebebeb]"
          >
            <Spinner />
            {t("loadMore")}
            <Spinner />
          </button>
        )}
      </div>
    </section>
  );
}

"use client";

import { useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import { useTranslations } from "next-intl";
import { gsap, easeQuart, prefersReducedMotion, revealLines } from "./motion";
import { ArrowButton } from "./ArrowButton";
import { PriceCopy } from "@/components/currency/Price";

interface Faq {
  q: string;
  a: string;
}

/**
 * Accordion timing from the reference: height and the plus icon run .6s outQuart;
 * the answer fades in and rises from 20% after a .1s delay, and reverses on close.
 */
function FaqItem({ item, open, onToggle, id }: { item: Faq; open: boolean; onToggle: () => void; id: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);
  const iconRef = useRef<HTMLSpanElement>(null);
  const first = useRef(true);

  useGSAP(
    () => {
      const wrap = wrapRef.current;
      const text = textRef.current;
      const icon = iconRef.current;
      if (!wrap || !text || !icon) return;
      if (first.current) {
        first.current = false;
        gsap.set(wrap, { height: open ? "auto" : 0 });
        gsap.set(text, { opacity: open ? 1 : 0, yPercent: open ? 0 : 20 });
        gsap.set(icon, { rotate: open ? 45 : 0 });
        return;
      }
      const d = prefersReducedMotion() ? 0 : 0.6;
      gsap.to(icon, { rotate: open ? 45 : 0, duration: d, ease: easeQuart });
      gsap.to(wrap, { height: open ? "auto" : 0, duration: d, ease: easeQuart });
      gsap.to(text, {
        opacity: open ? 1 : 0,
        yPercent: open ? 0 : 20,
        duration: d,
        delay: d ? 0.1 : 0,
        ease: easeQuart,
      });
    },
    { dependencies: [open] },
  );

  return (
    <div className="border-b border-black/10 py-3">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={id}
        className="font-geist flex w-full items-center justify-between gap-6 py-2 text-left text-[15px] leading-snug sm:text-base"
      >
        <span>{item.q}</span>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xs bg-[#f1f1f1] transition-colors duration-300 hover:bg-[#e4e4e4]">
          <span ref={iconRef} className="relative block size-3.5">
            <span className="absolute top-1/2 left-0 h-px w-full -translate-y-1/2 bg-current" />
            <span className="absolute top-0 left-1/2 h-full w-px -translate-x-1/2 bg-current" />
          </span>
        </span>
      </button>
      <div ref={wrapRef} id={id} className="overflow-hidden" style={{ height: 0 }}>
        <p ref={textRef} className="font-geist max-w-[52ch] pt-2 pb-3 text-[14px] leading-relaxed text-black/65 sm:text-[15px]">
          <PriceCopy>{item.a}</PriceCopy>
        </p>
      </div>
    </div>
  );
}

interface StoriesFaqProps {
  /** Defaults to the testimonials page's own FAQ. */
  title?: string;
  items?: Faq[];
  idPrefix?: string;
  className?: string;
}

export default function StoriesFaq({
  title,
  items,
  idPrefix = "stories-faq",
  className = "bg-white pb-24 sm:pb-32",
}: StoriesFaqProps = {}) {
  const t = useTranslations("TestimonialsPage.stories");
  const faqs = items ?? (t.raw("faq") as Faq[]);
  const [open, setOpen] = useState<number | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useGSAP(() => revealLines(titleRef.current), { scope: sectionRef });

  return (
    // data-no-cascade: CascadeLinks would otherwise rewrite the contact link before hydration.
    <section ref={sectionRef} data-no-cascade className={`text-[#242424] ${className}`}>
      <div className="px-page-9">
        <div className="grid gap-12 border-t border-black/10 pt-16 lg:grid-cols-2 lg:gap-16 lg:pt-24">
          <div className="flex flex-col lg:sticky lg:top-28 lg:self-start">
            <h2
              ref={titleRef}
              className="section-title max-w-[14ch] tracking-[-0.02em] text-titleInk"
            >
              {title ?? t("faqTitle")}
            </h2>
            <div className="mt-6">
              <p className="font-geist text-[13px] font-medium">{t("faqHelp")}</p>
              <p className="font-geist mb-4 text-[13px] text-black/60">{t("faqHelpSub")}</p>
              <ArrowButton as="link" href="/contact" variant="dark">
                {t("faqContact")}
              </ArrowButton>
            </div>
          </div>
          <div>
            {faqs.map((item, i) => (
              <FaqItem
                key={i}
                id={`${idPrefix}-${i}`}
                item={item}
                open={open === i}
                onToggle={() => setOpen((o) => (o === i ? null : i))}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

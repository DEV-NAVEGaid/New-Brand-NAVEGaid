"use client";

import { useState } from "react";
import { useAccordion } from "@/lib/hooks/useAccordion";
import { parseInline } from "@/lib/utils/parseMarkdown";

export interface FAQEntry {
  question: string;
  answer: string;
}

function FAQItem({
  question,
  answer,
  isOpen,
  onToggle,
}: FAQEntry & { isOpen: boolean; onToggle: () => void }) {
  const accordion = useAccordion({
    isOpen,
    onToggle,
    duration: 200,
    easing: "linear",
  });

  return (
    <div className="rounded-xs border-b border-[#C3C3C3] bg-white py-2">
      <button
        {...accordion.buttonProps}
        className="group flex w-full cursor-pointer items-center justify-between gap-6 px-4 py-4 text-left md:px-6 md:py-6"
      >
        <span className="font-geist text-[15px] font-bold text-[#171717] md:text-lg md:font-semibold">
          {question}
        </span>
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden
          className="shrink-0 text-black/70 transition-transform duration-200"
          style={{ transform: isOpen ? "rotate(180deg)" : "rotate(0deg)" }}
        >
          <path
            d="M4 6l4 4 4-4"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <div ref={accordion.contentRef} {...accordion.contentProps}>
        <p className="px-4 pb-4 font-geist text-[13px] leading-5 text-[#4B5563] md:px-6 md:pb-6 md:pr-14 md:text-base md:leading-6 md:text-[#787878]">
          {parseInline(answer)}
        </p>
      </div>
    </div>
  );
}

/**
 * Props-driven FAQ accordion built on `useAccordion`.
 *
 * ponytail: three near-identical FAQItem copies already exist (ContactFAQ,
 * PricingFAQ, productspin-ai/FAQ). This is the extracted version; migrating
 * those three is a separate diff.
 */
export function FAQAccordion({
  items,
  defaultOpenIndex = 0,
  className = "",
}: {
  items: FAQEntry[];
  /** Pass `null` to start with every item collapsed. */
  defaultOpenIndex?: number | null;
  className?: string;
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(defaultOpenIndex);

  return (
    <div className={`flex flex-col gap-3 md:gap-0 ${className}`}>
      {items.map((item, i) => (
        <FAQItem
          key={item.question}
          {...item}
          isOpen={openIndex === i}
          onToggle={() => setOpenIndex(openIndex === i ? null : i)}
        />
      ))}
    </div>
  );
}

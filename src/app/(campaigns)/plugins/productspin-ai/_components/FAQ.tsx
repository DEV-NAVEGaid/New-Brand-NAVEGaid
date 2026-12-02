"use client";

import { useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { gsap, offscreen } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useInView } from "react-intersection-observer";
import { useAccordion } from "@/lib/hooks/useAccordion";

const faqs = [
  {
    question: "What is ProductSpin AI?",
    answer:
      "ProductSpin AI is a Shopify app that uses artificial intelligence to generate professional product images, lifestyle photos, transparent backgrounds, and interactive 360° product spins from a single product photo.",
  },
  {
    question: "How do AI product spins work?",
    answer:
      "Simply upload one product image. ProductSpin AI generates multiple angles and combines them into an interactive 360° product viewer that customers can rotate directly on your Shopify store.",
  },
  {
    question: "Do I need photography skills?",
    answer:
      "No. ProductSpin AI is designed for anyone. Simply upload a product image and our AI creates professional-quality images and 360° spins in minutes.",
  },
  {
    question: "Does ProductSpin AI work with all Shopify themes?",
    answer:
      "Yes. ProductSpin AI integrates with virtually all modern Shopify themes without requiring any coding.",
  },
  {
    question: "Will ProductSpin AI slow down my Shopify store?",
    answer:
      "No. Generated images are automatically optimized using modern image formats and delivered through a global CDN to maintain fast loading speeds.",
  },
  {
    question: "Can I replace my existing product images?",
    answer:
      "Yes. You can keep your current images or replace them with AI-generated images, lifestyle images, transparent backgrounds, or interactive 360° product spins.",
  },
  {
    question: "How many images can I generate?",
    answer:
      "The number of images depends on your plan and available AI tokens. Additional token packs can be purchased anytime.",
  },
  {
    question: "Can I edit generated images?",
    answer:
      "Yes. You can regenerate, create different styles, backgrounds, and multiple variations whenever needed.",
  },
  {
    question: "Do I own the generated images?",
    answer:
      "Yes. All generated images can be used for your Shopify store and marketing materials.",
  },
  {
    question: "Can I use ProductSpin AI for any product category?",
    answer:
      "Yes. ProductSpin AI works for fashion, jewelry, beauty, electronics, home goods, automotive products, pet products, and many other ecommerce categories.",
  },
];

function FAQItem({
  question,
  answer,
  isOpen,
  onToggle,
}: {
  question: string;
  answer: string;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const accordion = useAccordion({
    isOpen,
    onToggle,
    duration: 300,
    easing: "ease-out",
  });

  return (
    <div data-faq-item>
      <button
        {...accordion.buttonProps}
        className="w-full flex items-center justify-between gap-6 py-5 md:py-6 text-left cursor-pointer group"
      >
        <span
          className="font-geist text-base md:text-lg text-bgDark"
          style={{ fontWeight: 600 }}
        >
          {question}
        </span>
        <ChevronDown
          className="shrink-0 w-5 h-5 text-bgDark/50 transition-transform duration-300"
          style={{ transform: isOpen ? "rotate(180deg)" : "rotate(0deg)" }}
        />
      </button>
      <div ref={accordion.contentRef} {...accordion.contentProps}>
        <p
          className="font-geist text-sm md:text-base text-gray-600 leading-relaxed pb-6 pr-10 md:leading-6"
          style={{ fontWeight: 400 }}
        >
          {answer}
        </p>
      </div>
    </div>
  );
}

export default function ProdspinFAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const sectionRef = useRef<HTMLElement>(null);
  const { ref: inViewRef, inView } = useInView({ threshold: 0.15, triggerOnce: true });

  useGSAP(
    () => {
      if (!inView || !sectionRef.current) return;

      gsap.from(offscreen("[data-faq-heading]"), {
        opacity: 0, y: 30, duration: 0.6, ease: "power3.out",
      });

      const items = gsap.utils.toArray<HTMLElement>("[data-faq-item]");
      gsap.from(offscreen(items), {
        opacity: 0, y: 20, duration: 0.5, stagger: 0.06, delay: 0.15, ease: "power3.out",
      });
    },
    { scope: sectionRef, dependencies: [inView] },
  );

  return (
    <section
      id="faq"
      className="py-12 md:py-20 bg-white"
      ref={(el) => { sectionRef.current = el; inViewRef(el); }}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <div data-faq-heading className="text-center mb-16">
          <h2
            className="section-title text-titleInk"
          >
            Frequently Asked Questions
          </h2>
        </div>

        <div className="max-w-3xl mx-auto bg-white rounded-xs shadow-xs border border-gray-100 px-6 md:px-10 divide-y divide-gray-100">
          {faqs.map((faq, index) => (
            <FAQItem
              key={index}
              question={faq.question}
              answer={faq.answer}
              isOpen={openIndex === index}
              onToggle={() => setOpenIndex(openIndex === index ? null : index)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

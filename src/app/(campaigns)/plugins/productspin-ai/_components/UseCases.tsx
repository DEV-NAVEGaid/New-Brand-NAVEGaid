"use client";

import { useRef } from "react";
import { Shirt, Sofa, Watch, Gem } from "lucide-react";
import { gsap, offscreen } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useInView } from "react-intersection-observer";
import TextHighlight from "@/components/ui/TextHighlight";
import { useHighlightScrollTrigger } from "../_lib/useHighlightScrollTrigger";

const useCases = [
  {
    icon: Shirt,
    title: "Fashion & Apparel",
    description: "Let shoppers spin garments 360° to see fit and detail from every angle.",
    gradient: "linear-gradient(135deg, #10b981, #14b8a6)",
  },
  {
    icon: Sofa,
    title: "Furniture & Home Goods",
    description: "Show scale and craftsmanship with interactive spins instead of static photos.",
    gradient: "linear-gradient(135deg, #3b82f6, #06b6d4)",
  },
  {
    icon: Watch,
    title: "Electronics & Gadgets",
    description: "Highlight ports, buttons, and design details customers care about.",
    gradient: "linear-gradient(135deg, #6366f1, #8b5cf6)",
  },
  {
    icon: Gem,
    title: "Jewelry & Accessories",
    description: "Generate polished AI product shots without a professional photo studio.",
    gradient: "linear-gradient(135deg, #f97316, #ef4444)",
  },
];

export default function ProdspinUseCases() {
  const sectionRef = useRef<HTMLElement>(null);
  const { ref: inViewRef, inView } = useInView({ threshold: 0.15, triggerOnce: true });

  useGSAP(
    () => {
      if (!inView || !sectionRef.current) return;

      gsap.from(offscreen("[data-uc-heading]"), {
        opacity: 0, y: 30, duration: 0.6, ease: "power3.out",
      });

      const cards = gsap.utils.toArray<HTMLElement>("[data-uc-card]");
      gsap.from(offscreen(cards), {
        opacity: 0, y: 40, duration: 0.6, stagger: 0.12, ease: "power3.out", delay: 0.15,
      });
    },
    { scope: sectionRef, dependencies: [inView] },
  );

  useHighlightScrollTrigger(sectionRef);

  return (
    <section
      className="py-12 md:py-20 bg-white"
      ref={(el) => { sectionRef.current = el; inViewRef(el); }}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <div data-uc-heading className="text-center mb-16">
          <h2
            className="section-title mb-4 text-titleInk"
          >
            Who is ProductSpin AI for?
          </h2>
          <p
            className="section-desc text-gray-600 max-w-2xl mx-auto font-geist"
            style={{ fontWeight: 400 }}
          >
            Whether you sell fashion, furniture, electronics, or accessories
            — product pages with multiple high-quality images generate up to{" "}
            <TextHighlight color="#99f6e4" bold>
              *95% more organic traffic
            </TextHighlight>{" "}
            and{" "}
            <TextHighlight color="#99f6e4" bold>
              9x more keyword visibility
            </TextHighlight>
            .
          </p>
        </div>

        <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4 md:gap-6">
          {useCases.map((useCase, index) => (
            <div
              key={index}
              data-uc-card
              className="bg-gray-50 rounded-xs p-8 border border-gray-200 hover:bg-gray-100 transition-colors duration-300 text-center md:text-left"
            >
              <div
                className="inline-flex items-center justify-center w-14 h-14 rounded-xs mb-5"
                style={{ background: useCase.gradient }}
              >
                <useCase.icon className="w-7 h-7" color="white" strokeWidth={1.5} />
              </div>
              <h3
                className="text-lg text-bgDark mb-3 font-geist"
                style={{ fontWeight: 600 }}
              >
                {useCase.title}
              </h3>
              <p
                className="text-gray-600 text-sm font-geist"
                style={{ fontWeight: 400 }}
              >
                {useCase.description}
              </p>
            </div>
          ))}
        </div>

        <p
          className="mt-8 text-xs text-gray-400 font-geist"
          style={{ fontWeight: 400 }}
        >
          *BigCommerce
        </p>
      </div>
    </section>
  );
}

"use client";

import { useRef } from "react";
import { Package, Building2, Briefcase, ShoppingCart } from "lucide-react";
import { gsap, offscreen } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useInView } from "@/lib/hooks/useInView";

const useCases = [
  {
    icon: Package,
    title: "Custom product sellers",
    description: "Collect customer personalization inputs and uploads.",
    gradient: "linear-gradient(135deg, #10b981, #14b8a6)",
  },
  {
    icon: Building2,
    title: "B2B & wholesale",
    description: "Create wholesale order forms and onboarding flows.",
    gradient: "linear-gradient(135deg, #3b82f6, #06b6d4)",
  },
  {
    icon: Briefcase,
    title: "Service providers",
    description: "Capture booking information and structured requests.",
    gradient: "linear-gradient(135deg, #8b5cf6, #a855f7)",
  },
  {
    icon: ShoppingCart,
    title: "Any Shopify store",
    description: "Replace basic contact forms with forms that collect exactly what you need.",
    gradient: "linear-gradient(135deg, #f97316, #ef4444)",
  },
];

export default function MetaflowUseCases() {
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

  return (
    <section
      className="py-20 bg-gray-50"
      ref={(el) => { sectionRef.current = el; inViewRef(el); }}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <div data-uc-heading className="text-center mb-16">
          <h2
            className="section-title mb-4 text-titleInk"
          >
            Who is Metaflow for?
          </h2>
        </div>

        <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-6">
          {useCases.map((useCase, index) => (
            <div
              key={index}
              data-uc-card
              className="bg-white rounded-xs p-8 shadow-xs hover:shadow-lg transition-shadow duration-300 border border-gray-100"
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
      </div>
    </section>
  );
}

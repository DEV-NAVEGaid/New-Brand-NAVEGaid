"use client";

import { useRef } from "react";
import { FileEdit, Store, Database } from "lucide-react";
import { gsap, offscreen } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useInView } from "react-intersection-observer";

const steps = [
  {
    icon: FileEdit,
    title: "Create Your Form",
    description: "Build forms using text inputs, dropdowns, checkboxes, and file uploads.",
  },
  {
    icon: Store,
    title: "Add to Your Store",
    description: "Embed forms on product pages, contact pages, or anywhere in your Shopify theme.",
  },
  {
    icon: Database,
    title: "Collect Structured Data",
    description: "All submissions are automatically saved to Shopify metafields.",
  },
];

export default function MetaflowHowItWorks() {
  const sectionRef = useRef<HTMLElement>(null);
  const { ref: inViewRef, inView } = useInView({ threshold: 0.15, triggerOnce: true });

  useGSAP(
    () => {
      if (!inView || !sectionRef.current) return;

      gsap.from(offscreen("[data-hiw-heading]"), {
        opacity: 0, y: 30, duration: 0.6, ease: "power3.out",
      });

      const cards = gsap.utils.toArray<HTMLElement>("[data-hiw-card]");
      gsap.from(offscreen(cards), {
        opacity: 0, y: 50, duration: 0.7, stagger: 0.15, ease: "power3.out", delay: 0.2,
      });

      const icons = gsap.utils.toArray<HTMLElement>("[data-hiw-icon]");
      gsap.from(offscreen(icons), {
        scale: 0.5, opacity: 0, duration: 0.5, stagger: 0.15, delay: 0.35, ease: "back.out(1.5)",
      });
    },
    { scope: sectionRef, dependencies: [inView] },
  );

  return (
    <section
      id="how-it-works"
      className="py-20 bg-white"
      ref={(el) => { sectionRef.current = el; inViewRef(el); }}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <div data-hiw-heading className="text-center mb-16">
          <h2
            className="section-title mb-4 text-titleInk"
          >
            Get started in 3 simple steps
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {steps.map((step, index) => (
            <div key={index} data-hiw-card className="text-center">
              <div data-hiw-icon className="inline-flex items-center justify-center w-16 h-16 bg-linear-to-br from-bgDark to-[#0d2a2a] rounded-xs mb-6">
                <step.icon className="w-8 h-8 text-white" />
              </div>
              <h3
                className="text-xl text-bgDark mb-3 font-geist"
                style={{ fontWeight: 600 }}
              >
                {step.title}
              </h3>
              <p className="text-gray-600 font-geist" style={{ fontWeight: 400 }}>
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

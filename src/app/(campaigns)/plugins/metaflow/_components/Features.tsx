"use client";

import { useRef } from "react";
import { Sparkles, GitBranch, Database, MapPin, BarChart3, Palette } from "lucide-react";
import { gsap, offscreen } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useInView } from "react-intersection-observer";

const features = [
  {
    icon: Sparkles,
    title: "Easy Form Builder",
    description: "Drag and drop interface to create forms in minutes without any technical knowledge.",
  },
  {
    icon: GitBranch,
    title: "Conditional Logic",
    description: "Show or hide fields based on customer responses for dynamic form experiences.",
  },
  {
    icon: Database,
    title: "Metafield Integration",
    description: "Automatically save form data to Shopify metafields for seamless data management.",
  },
  {
    icon: MapPin,
    title: "Place Anywhere",
    description: "Embed forms on any page - product pages, checkout, contact pages, or custom locations.",
  },
  {
    icon: BarChart3,
    title: "Submission Dashboard",
    description: "View and manage all form submissions in one centralized, easy-to-use dashboard.",
  },
  {
    icon: Palette,
    title: "Fully Customizable",
    description: "Match your brand with custom styling, colors, fonts, and layout options.",
  },
];

export default function MetaflowFeatures() {
  const sectionRef = useRef<HTMLElement>(null);
  const { ref: inViewRef, inView } = useInView({ threshold: 0.15, triggerOnce: true });

  useGSAP(
    () => {
      if (!inView || !sectionRef.current) return;

      gsap.from(offscreen("[data-feat-heading]"), {
        opacity: 0, y: 30, duration: 0.6, ease: "power3.out",
      });

      const cards = gsap.utils.toArray<HTMLElement>("[data-feat-card]");
      gsap.from(offscreen(cards), {
        opacity: 0, y: 40, duration: 0.6, stagger: 0.08, ease: "power3.out", delay: 0.15,
      });
    },
    { scope: sectionRef, dependencies: [inView] },
  );

  return (
    <section
      id="features"
      className="py-20 bg-linear-to-br from-bgDark via-[#0d2a2a] to-bgDark"
      ref={(el) => { sectionRef.current = el; inViewRef(el); }}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <div data-feat-heading className="text-center mb-16">
          <h2
            className="section-title mb-4 text-white"
          >
            Everything you need to collect structured data
          </h2>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature, index) => (
            <div
              key={index}
              data-feat-card
              className="bg-white/5 border border-white/10 rounded-xs p-8 hover:bg-white/10 transition-colors duration-300"
            >
              <div className="inline-flex items-center justify-center w-12 h-12 bg-white/10 rounded-xs mb-4">
                <feature.icon className="w-6 h-6 text-emerald-400" />
              </div>
              <h3
                className="text-lg text-white mb-3 font-geist"
                style={{ fontWeight: 600 }}
              >
                {feature.title}
              </h3>
              <p
                className="text-gray-300 text-sm font-geist"
                style={{ fontWeight: 400 }}
              >
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

"use client";

import { useRef } from "react";
import { Puzzle, Upload, Sparkles, Rocket } from "lucide-react";
import { gsap, offscreen } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useInView } from "@/lib/hooks/useInView";
import { useTx } from "../_lib/locale";

const steps = [
  {
    icon: Puzzle,
    title: { en: "Enable it in your theme", de: "Im Theme aktivieren" },
    description: { en: "Turn on ProductSpin AI as an app embed in your Online Store 2.0 theme.", de: "Schalten Sie ProductSpin AI als App-Einbettung in Ihrem Online-Store-2.0-Theme ein." },
  },
  {
    icon: Upload,
    title: { en: "Add your product", de: "Produkt hinzufügen" },
    description: { en: "Select a product from your Shopify store to set up a 360° spin or AI images.", de: "Wählen Sie ein Produkt aus Ihrem Shopify-Shop, um eine 360°-Ansicht oder KI-Bilder einzurichten." },
  },
  {
    icon: Sparkles,
    title: { en: "Upload or generate", de: "Hochladen oder generieren" },
    description: { en: "Upload your existing photos for a 360° spin, or use tokens to generate images with AI.", de: "Laden Sie vorhandene Fotos für eine 360°-Ansicht hoch oder generieren Sie Bilder per KI mit Token." },
  },
  {
    icon: Rocket,
    title: { en: "Publish to your storefront", de: "Im Shop veröffentlichen" },
    description: { en: "Once you're happy with the result, publish it directly to your product page.", de: "Gefällt Ihnen das Ergebnis, veröffentlichen Sie es direkt auf Ihrer Produktseite." },
  },
];

export default function ProdspinHowItWorks() {
  const tx = useTx();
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
      className="py-12 md:py-20 bg-white"
      ref={(el) => { sectionRef.current = el; inViewRef(el); }}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <div data-hiw-heading className="text-center mb-16">
          <h2
            className="section-title mb-4 text-titleInk"
          >
            {tx({ en: "Get started in 4 steps", de: "In 4 Schritten startklar" })}
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8">
          {steps.map((step, index) => (
            <div key={index} data-hiw-card className="text-center">
              <div data-hiw-icon className="inline-flex items-center justify-center w-16 h-16 bg-teal-50 rounded-xs mb-6">
                <step.icon className="w-8 h-8 text-teal-600" />
              </div>
              <h3
                className="text-xl text-bgDark mb-3 font-geist"
                style={{ fontWeight: 600 }}
              >
                {tx(step.title)}
              </h3>
              <p className="text-gray-600 font-geist" style={{ fontWeight: 400 }}>
                {tx(step.description)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

"use client";

import { useRef } from "react";
import { ImageIcon, RotateCw, Layers, BarChart3, Puzzle, Coins } from "lucide-react";
import { gsap, offscreen } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useInView } from "@/lib/hooks/useInView";
import TextHighlight from "@/components/ui/TextHighlight";
import { useHighlightScrollTrigger } from "../_lib/useHighlightScrollTrigger";
import { useTx } from "../_lib/locale";

const features = [
  {
    icon: ImageIcon,
    title: { en: "AI image generation", de: "KI-Bildgenerierung" },
    description: {
      en: (
      <>
        AI-enhanced product images drive{" "}
        <TextHighlight color="#99f6e4" bold>
          *23% higher conversion rates
        </TextHighlight>{" "}
        — and ProductSpin generates them in minutes. No photography needed.
      </>
      ),
      de: (
      <>
        Mit KI verbesserte Produktbilder erzielen{" "}
        <TextHighlight color="#99f6e4" bold>
          *23 % höhere Conversion-Rates
        </TextHighlight>{" "}
        – und ProductSpin erstellt sie in wenigen Minuten. Kein Fotoshooting nötig.
      </>
      ),
    },
  },
  {
    icon: RotateCw,
    title: { en: "360° product spin", de: "360°-Produktansicht" },
    description: { en: "Upload your product images and create interactive 360° spin views in minutes.", de: "Laden Sie Ihre Produktbilder hoch und erstellen Sie in wenigen Minuten interaktive 360°-Ansichten." },
  },
  {
    icon: Layers,
    title: { en: "Unlimited products", de: "Unbegrenzt viele Produkte" },
    description: { en: "Add 360° spins and AI-generated images to as many products as you need.", de: "Fügen Sie beliebig vielen Produkten 360°-Ansichten und KI-Bilder hinzu." },
  },
  {
    icon: BarChart3,
    title: { en: "Analytics dashboard", de: "Analytics-Dashboard" },
    description: {
      en: (
      <>
        <TextHighlight color="#99f6e4" bold>
          *67% of shoppers
        </TextHighlight>{" "}
        look at product images first. Track spin views and engagement.
      </>
      ),
      de: (
      <>
        <TextHighlight color="#99f6e4" bold>
          *67 % der Käufer
        </TextHighlight>{" "}
        sehen sich zuerst die Produktbilder an. Verfolgen Sie Aufrufe und Interaktionen Ihrer 360°-Ansichten.
      </>
      ),
    },
  },
  {
    icon: Puzzle,
    title: { en: "Easy theme integration", de: "Einfache Theme-Integration" },
    description: { en: "Enable ProductSpin AI as an app embed in your Online Store 2.0 theme — no code required.", de: "Aktivieren Sie ProductSpin AI als App-Einbettung in Ihrem Online-Store-2.0-Theme, ganz ohne Code." },
  },
  {
    icon: Coins,
    title: { en: "Flexible tokens", de: "Flexible Token" },
    description: { en: "Top up anytime with token add-on packs when you need more AI generations.", de: "Brauchen Sie mehr KI-Bilder, stocken Sie jederzeit mit Token-Paketen auf." },
  },
];

export default function ProdspinFeatures() {
  const tx = useTx();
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

  useHighlightScrollTrigger(sectionRef);

  return (
    <section
      id="features"
      className="py-12 md:py-20 bg-white"
      ref={(el) => { sectionRef.current = el; inViewRef(el); }}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <div data-feat-heading className="text-center mb-16">
          <h2
            className="section-title mb-4 text-titleInk"
          >
            {tx({ en: "Everything you need to turn views into sales", de: "Alles, was aus Aufrufen Verkäufe macht" })}
          </h2>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          {features.map((feature, index) => (
            <div
              key={index}
              data-feat-card
              className="bg-gray-50 border border-gray-200 rounded-xs p-8 hover:bg-gray-100 transition-colors duration-300 text-center md:text-left"
            >
              <div className="inline-flex items-center justify-center w-12 h-12 bg-white border border-gray-200 rounded-xs mb-4">
                <feature.icon className="w-6 h-6 text-teal-600" />
              </div>
              <h3
                className="text-lg text-bgDark mb-3 font-geist"
                style={{ fontWeight: 600 }}
              >
                {tx(feature.title)}
              </h3>
              <p
                className="text-gray-600 text-sm font-geist"
                style={{ fontWeight: 400 }}
              >
                {tx<React.ReactNode>(feature.description)}
              </p>
            </div>
          ))}
        </div>

        <p
          className="mt-8 text-xs text-gray-400 font-geist"
          style={{ fontWeight: 400 }}
        >
          *Rewarx / eMarketer / Baymard Institute
        </p>
      </div>
    </section>
  );
}

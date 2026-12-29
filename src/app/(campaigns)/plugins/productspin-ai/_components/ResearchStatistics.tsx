"use client";

import { useRef } from "react";
import { gsap, offscreen } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useInView } from "@/lib/hooks/useInView";
import { useProductSpinLocale, useTx, type ProductSpinLocale } from "../_lib/locale";

const stats = [
  {
    numericValue: 47,
    prefix: "+",
    decimals: 0,
    label: { en: "Higher conversions with 360° views", de: "Mehr Conversions mit 360°-Ansichten" },
    context:
      { en: "Brands implementing interactive 360° product tours see conversion increases of 30–47%.", de: "Marken mit interaktiven 360°-Produktansichten steigern ihre Conversions um 30–47 %." },
    source: "Business Dasher, 2025",
  },
  {
    numericValue: -25,
    prefix: "",
    decimals: 0,
    label: { en: "Fewer returns", de: "Weniger Retouren" },
    context:
      { en: "Customers who can inspect products from every angle return less — reducing return rates by 15–25%.", de: "Wer Produkte aus jedem Winkel prüfen kann, schickt weniger zurück: Die Retourenquote sinkt um 15–25 %." },
    source: "Business Dasher, 2025",
  },
  {
    numericValue: 90,
    prefix: "",
    decimals: 0,
    label: { en: "Say image quality is their #1 purchase factor", de: "Nennen die Bildqualität als wichtigsten Kaufgrund" },
    context:
      { en: "9 out of 10 online shoppers consider high-quality product photos the most important factor when buying.", de: "Für 9 von 10 Online-Käufern sind hochwertige Produktfotos der wichtigste Faktor beim Kauf." },
    source: "Etsy / Baymard Institute",
  },
  {
    numericValue: 8.4,
    prefix: "",
    decimals: 1,
    label: { en: "More conversions per 0.1s of speed gained", de: "Mehr Conversions pro 0,1 Sekunden schnellerer Ladezeit" },
    context:
      { en: "Every tenth of a second faster your product page loads, retail conversions increase by 8.4%.", de: "Mit jeder Zehntelsekunde, die Ihre Produktseite schneller lädt, steigen die Conversions im Handel um 8,4 %." },
    source: "Google / Deloitte",
  },
];

function formatStatValue(stat: (typeof stats)[number], val: number, locale: ProductSpinLocale) {
  const number = `${stat.prefix}${val.toFixed(stat.decimals)}`;
  return locale === "de" ? `${number.replace(".", ",")}\u00a0%` : `${number}%`;
}

export default function ProdspinResearchStatistics() {
  const tx = useTx();
  const locale = useProductSpinLocale();
  const sectionRef = useRef<HTMLElement>(null);
  const { ref: inViewRef, inView } = useInView({ threshold: 0.15, triggerOnce: true });

  useGSAP(
    () => {
      if (!inView || !sectionRef.current) return;

      gsap.from(offscreen("[data-stats-eyebrow]"), {
        opacity: 0, y: 16, duration: 0.5, ease: "power3.out",
      });
      gsap.from(offscreen("[data-stats-heading]"), {
        opacity: 0, y: 30, duration: 0.6, delay: 0.05, ease: "power3.out",
      });

      const cards = gsap.utils.toArray<HTMLElement>("[data-stats-card]");
      gsap.from(offscreen(cards), {
        opacity: 0, y: 30, duration: 0.6, stagger: 0.12, delay: 0.2, ease: "power3.out",
      });

      // Big numbers pop in, then count up from 0 to their target value
      const values = gsap.utils.toArray<HTMLElement>("[data-stats-value]");
      const toAnimate = offscreen(values);
      values.forEach((el, i) => {
        if (!toAnimate.includes(el)) return;
        const stat = stats[i];
        gsap.from(el, {
          opacity: 0, scale: 0.7, duration: 0.5, delay: 0.35 + i * 0.12, ease: "back.out(1.6)",
        });

        const counter = { val: 0 };
        gsap.to(counter, {
          val: stat.numericValue,
          duration: 1.4,
          delay: 0.35 + i * 0.12,
          ease: "power2.out",
          onUpdate: () => {
            el.textContent = formatStatValue(stat, counter.val, locale);
          },
        });
      });

      // Background orb slow pulse
      const orbs = gsap.utils.toArray<HTMLElement>("[data-stats-orb]");
      gsap.to(orbs, {
        scale: 1.15,
        duration: 5,
        ease: "sine.inOut",
        yoyo: true,
        repeat: -1,
        stagger: 0.6,
      });
    },
    { scope: sectionRef, dependencies: [inView] },
  );

  return (
    <section
      id="research"
      className="relative overflow-hidden py-12 md:py-20 bg-linear-to-br from-bgDark via-[#0d2a2a] to-bgDark"
      ref={(el) => { sectionRef.current = el; inViewRef(el); }}
    >
      {/* Ambient glow orbs */}
      <div className="absolute inset-0 opacity-10 pointer-events-none">
        <div
          data-stats-orb
          className="absolute -top-10 -left-10 w-72 h-72 bg-teal-500 rounded-full blur-3xl"
        />
        <div
          data-stats-orb
          className="absolute bottom-0 right-0 w-96 h-96 bg-cyan-500 rounded-full blur-3xl"
        />
      </div>

      <div className="relative max-w-7xl mx-auto px-3 sm:px-6">
        <div className="text-center mb-16">
          <div
            data-stats-eyebrow
            className="inline-flex items-center gap-2 px-4 py-1.5 mb-3 rounded-xs bg-teal-400/10 border border-teal-400/20"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-teal-400" />
            <span
              className="section-eyebrow text-teal-400 uppercase tracking-wider"
              style={{ fontWeight: 600 }}
            >
              {tx({ en: "Backed by research", de: "Durch Studien belegt" })}
            </span>
          </div>
          <h2
            data-stats-heading
            className="section-title text-white"
          >
            {tx({ en: "The numbers behind better product pages", de: "Die Zahlen hinter besseren Produktseiten" })}
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {stats.map((stat, index) => (
            <div
              key={index}
              data-stats-card
              className="flex flex-col h-full bg-white/5 border border-white/10 rounded-xs p-8 hover:bg-white/10 transition-colors duration-300 text-center sm:text-left"
            >
              <div
                data-stats-value
                className="text-5xl md:text-6xl mb-3 font-geist bg-linear-to-br from-teal-300 to-cyan-400 bg-clip-text text-transparent"
                style={{ fontWeight: 800 }}
              >
                {/* Real value in the server HTML (crawlers, screenshots); the reveal counts up from 0 */}
                {formatStatValue(stat, stat.numericValue, locale)}
              </div>

              <h3
                className="text-base text-white mb-3 font-geist"
                style={{ fontWeight: 600 }}
              >
                {tx(stat.label)}
              </h3>

              <p
                className="text-gray-400 text-sm font-geist mb-5"
                style={{ fontWeight: 400 }}
              >
                {tx(stat.context)}
              </p>

              <p
                className="text-teal-400/60 text-xs uppercase tracking-wide font-geist mt-auto"
                style={{ fontWeight: 600 }}
              >
                {stat.source}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

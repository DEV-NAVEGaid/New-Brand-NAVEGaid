"use client";

import { useRef } from "react";
import Image from "next/image";
import { CircleCheck } from "lucide-react";
import { gsap, offscreen } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useInView } from "@/lib/hooks/useInView";
import { useTx } from "../_lib/locale";

const plans = [
  {
    name: "Free",
    price: { en: "$0", de: "0 $" },
    period: { en: "per month", de: "pro Monat" },
    features: [
      { en: "10 tokens for first-time users", de: "10 Token für neue Nutzer" },
      { en: "Generate one 360° spin with AI", de: "Eine 360°-Ansicht mit KI generieren" },
      { en: "Up to 3 products", de: "Bis zu 3 Produkte" },
      { en: "Manual upload spins for up to 3 products", de: "360°-Ansichten aus eigenen Fotos für bis zu 3 Produkte" },
      { en: "Top up anytime with token add-on packs", de: "Jederzeit mit Token-Paketen aufstocken" },
    ],
    cta: { en: "Install free on Shopify", de: "Kostenlos installieren" },
    featured: false,
  },
  {
    name: "Starter",
    price: { en: "$19.99", de: "19,99 $" },
    period: { en: "per month", de: "pro Monat" },
    features: [
      { en: "75 tokens/month", de: "75 Token/Monat" },
      { en: "Generate up to 9 360° spins with AI", de: "Bis zu neun 360°-Ansichten mit KI generieren" },
      { en: "Unlimited products and manual spins", de: "Unbegrenzt viele Produkte und eigene 360°-Ansichten" },
      { en: "Top up anytime with token add-on packs", de: "Jederzeit mit Token-Paketen aufstocken" },
    ],
    cta: { en: "Get started", de: "Jetzt starten" },
    featured: true,
  },
  {
    name: "Pro",
    price: { en: "$49.99", de: "49,99 $" },
    period: { en: "per month", de: "pro Monat" },
    features: [
      { en: "200 tokens/month", de: "200 Token/Monat" },
      { en: "Generate up to 25 360° spins with AI", de: "Bis zu 25 360°-Ansichten mit KI generieren" },
      { en: "Analytics dashboard", de: "Analytics-Dashboard" },
      { en: "Unlimited products and manual spins", de: "Unbegrenzt viele Produkte und eigene 360°-Ansichten" },
      { en: "Top up anytime with token add-on packs", de: "Jederzeit mit Token-Paketen aufstocken" },
    ],
    cta: { en: "Get started", de: "Jetzt starten" },
    featured: false,
  },
];

export default function ProdspinPricing() {
  const tx = useTx();
  const sectionRef = useRef<HTMLElement>(null);
  const { ref: inViewRef, inView } = useInView({
    threshold: 0.15,
    triggerOnce: true,
  });

  useGSAP(
    () => {
      if (!inView || !sectionRef.current) return;

      gsap.from(offscreen("[data-pricing-heading]"), {
        opacity: 0,
        y: 30,
        duration: 0.6,
        ease: "power3.out",
      });

      const cards = gsap.utils.toArray<HTMLElement>("[data-pricing-card]");
      gsap.from(offscreen(cards), {
        opacity: 0,
        y: 40,
        duration: 0.7,
        stagger: 0.15,
        ease: "power3.out",
        delay: 0.15,
      });

      gsap.from(offscreen("[data-pricing-featured]"), {
        scale: 0.97,
        duration: 0.5,
        delay: 0.5,
        ease: "power2.out",
      });
    },
    { scope: sectionRef, dependencies: [inView] },
  );

  return (
    <section
      id="pricing"
      className="py-12 md:py-20 bg-gray-50"
      ref={(el) => {
        sectionRef.current = el;
        inViewRef(el);
      }}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <div data-pricing-heading className="text-center mb-16">
          <h2
            className="section-title mb-4 text-titleInk"
          >
            {tx({ en: "ProductSpin AI starts free", de: "ProductSpin AI: kostenlos starten" })}
          </h2>
          <p
            className="section-desc text-gray-600 max-w-xl mx-auto font-geist"
            style={{ fontWeight: 400 }}
          >
            {tx({ en: "Traditional product photography costs $150–500 per SKU.", de: "Klassische Produktfotografie kostet 150–500 $ pro Produkt." })}{" "}
            <span className="text-bgDark" style={{ fontWeight: 700 }}>
              <br />
              {tx({ en: "Simple, transparent pricing.", de: "Einfache, transparente Preise." })}
            </span>
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 md:gap-8 max-w-6xl mx-auto">
          {plans.map((plan, index) => (
            <div
              key={index}
              data-pricing-card
              {...(plan.featured ? { "data-pricing-featured": true } : {})}
              className={`flex flex-col h-full bg-white rounded-xs p-8 shadow-xs border-2 transition-shadow duration-300 ${
                plan.featured
                  ? "border-bgDark shadow-xl ring-2 ring-bgDark"
                  : "border-gray-200 hover:border-gray-300"
              }`}
            >
              <div className="flex items-center justify-center gap-2 mb-2">
                <h3
                  className="text-2xl text-bgDark font-geist"
                  style={{ fontWeight: 700 }}
                >
                  {plan.name}
                </h3>
                {plan.featured && (
                  <span
                    className="text-[10px] text-bgDark bg-teal-50 px-2 py-0.5 rounded-xs whitespace-nowrap font-geist border border-teal-100"
                    style={{ fontWeight: 600 }}
                  >
                    {tx({ en: "Most popular", de: "Am beliebtesten" })}
                  </span>
                )}
              </div>

              <div className="mb-6 text-center">
                <span
                  className="text-4xl md:text-5xl text-bgDark font-geist"
                  style={{ fontWeight: 700 }}
                >
                  {tx(plan.price)}
                </span>
                <span
                  className="text-gray-600 ml-2 font-geist"
                  style={{ fontWeight: 400 }}
                >
                  {tx(plan.period)}
                </span>
              </div>

              <ul className="space-y-4 mb-8 flex-1">
                {plan.features.map((feature, featureIndex) => (
                  <li key={featureIndex} className="flex items-start gap-3">
                    <CircleCheck
                      className="shrink-0 w-5 h-5 mt-0.5"
                      color="#059669"
                      strokeWidth={1.5}
                    />
                    <span
                      className="text-gray-700 font-geist"
                      style={{ fontWeight: 400 }}
                    >
                      {tx(feature)}
                    </span>
                  </li>
                ))}
              </ul>

              <a
                href="https://apps.shopify.com/prodspin"
                target="_blank"
                rel="noopener noreferrer"
                className={`flex items-center justify-center gap-2 w-full py-4 rounded-xs transition-colors text-center font-geist ${
                  plan.featured
                    ? "bg-bgDark text-white hover:bg-[#0d2a2a]"
                    : "bg-gray-100 text-bgDark hover:bg-gray-200"
                }`}
                style={{ fontWeight: 600 }}
              >
                <Image
                  src="/prodspin-pictures/shopify-black-icon.webp"
                  alt=""
                  width={16}
                  height={16}
                  className={`w-4 h-4 ${plan.featured ? "invert" : ""}`}
                />
                {tx(plan.cta)}
              </a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

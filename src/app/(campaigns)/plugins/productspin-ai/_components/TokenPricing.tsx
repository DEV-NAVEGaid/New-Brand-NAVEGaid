"use client";

import { useRef } from "react";
import Image from "next/image";
import { HelpCircle, RefreshCw, Gift, ShieldCheck } from "lucide-react";
import { gsap, offscreen } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useInView } from "@/lib/hooks/useInView";
import { useTx, type Copy } from "../_lib/locale";

interface Preset {
  label: string;
  amount: number;
  pricePerToken: number;
  savePct: number;
  bullet1: Copy;
  bullet2: Copy;
  tagline: Copy;
  badge?: Copy;
}

const PRESETS: Preset[] = [
  {
    label: "Lite",
    amount: 10,
    pricePerToken: 0.159,
    savePct: 0,
    bullet1: { en: "Generate 1 full 360° spin", de: "1 komplette 360°-Ansicht generieren" },
    bullet2: { en: "Or regenerate up to 10 individual frames", de: "Oder bis zu 10 einzelne Bilder neu generieren" },
    tagline: { en: "Perfect for trying ProductSpin AI on your bestseller", de: "Ideal, um ProductSpin AI an Ihrem Bestseller zu testen" },
  },
  {
    label: "Plus",
    amount: 50,
    pricePerToken: 0.149,
    savePct: 6,
    bullet1: { en: "Generate up to 5 full 360° spins", de: "Bis zu 5 komplette 360°-Ansichten generieren" },
    bullet2: { en: "Or regenerate up to 50 individual frames", de: "Oder bis zu 50 einzelne Bilder neu generieren" },
    tagline: { en: "Ideal for small catalogs and seasonal launches", de: "Ideal für kleine Sortimente und saisonale Produktstarts" },
  },
  {
    label: "Pro",
    amount: 100,
    pricePerToken: 0.133,
    savePct: 16,
    bullet1: { en: "Generate up to 10 full 360° spins", de: "Bis zu 10 komplette 360°-Ansichten generieren" },
    bullet2: { en: "Or regenerate up to 100 individual frames", de: "Oder bis zu 100 einzelne Bilder neu generieren" },
    tagline: { en: "Built for growing stores rolling out 360° across categories", de: "Für wachsende Shops, die 360° in mehreren Kategorien einführen" },
    badge: { en: "Most popular", de: "Am beliebtesten" },
  },
  {
    label: "Max",
    amount: 150,
    pricePerToken: 0.12,
    savePct: 25,
    bullet1: { en: "Generate up to 15 full 360° spins", de: "Bis zu 15 komplette 360°-Ansichten generieren" },
    bullet2: { en: "Or regenerate up to 150 individual frames", de: "Oder bis zu 150 einzelne Bilder neu generieren" },
    tagline: { en: "Best for high-volume merchants and multi-store agencies", de: "Für Händler mit großem Sortiment und Agenturen mit mehreren Shops" },
  },
];

const FAQ_ITEMS = [
  {
    icon: HelpCircle,
    question: { en: "How many tokens do I need?", de: "Wie viele Token brauche ich?" },
    answer:
      { en: "As a guide: generating one full 360° spin uses 10 tokens, and regenerating a single frame uses 1 token. Estimate based on how many products you plan to spin each month.", de: "Als Richtwert: Eine komplette 360°-Ansicht kostet 10 Token, ein einzelnes neu generiertes Bild 1 Token. Rechnen Sie mit der Zahl der Produkte, die Sie pro Monat umsetzen möchten." },
  },
  {
    icon: Gift,
    question: { en: "Do I get free tokens?", de: "Bekomme ich kostenlose Token?" },
    answer:
      { en: "Every store starts with 10 free tokens on install, no credit card required — enough to try your first 360° spin.", de: "Jeder Shop erhält bei der Installation 10 kostenlose Token, ohne Kreditkarte. Das reicht für Ihre erste 360°-Ansicht." },
  },
  {
    icon: RefreshCw,
    question: { en: "Do plan tokens carry over?", de: "Werden Token aus dem Plan übertragen?" },
    answer:
      { en: "Monthly tokens included in the Starter (75) and Pro (200) plans reset each billing cycle and do not carry over.", de: "Die monatlichen Token der Pläne Starter (75) und Pro (200) werden mit jedem Abrechnungszeitraum zurückgesetzt und nicht übertragen." },
  },
  {
    icon: ShieldCheck,
    question: { en: "Do purchased token packs expire?", de: "Verfallen gekaufte Token-Pakete?" },
    answer:
      { en: "No — token top-up packs never expire. They remain in your account until you use them, on top of any plan.", de: "Nein, gekaufte Token-Pakete verfallen nie. Sie bleiben zusätzlich zu Ihrem Plan im Konto, bis Sie sie nutzen." },
  },
];

export default function ProdspinTokenPricing() {
  const tx = useTx();
  const sectionRef = useRef<HTMLElement>(null);
  const { ref: inViewRef, inView } = useInView({
    threshold: 0.15,
    triggerOnce: true,
  });

  useGSAP(
    () => {
      if (!inView || !sectionRef.current) return;

      gsap.from(offscreen("[data-token-heading]"), {
        opacity: 0,
        y: 30,
        duration: 0.6,
        ease: "power3.out",
      });

      const cards = gsap.utils.toArray<HTMLElement>("[data-token-card]");
      gsap.from(offscreen(cards), {
        opacity: 0,
        y: 40,
        duration: 0.7,
        stagger: 0.1,
        ease: "power3.out",
        delay: 0.15,
      });

      gsap.from(offscreen("[data-token-faq]"), {
        opacity: 0,
        y: 30,
        duration: 0.6,
        delay: 0.5,
        ease: "power3.out",
      });
    },
    { scope: sectionRef, dependencies: [inView] },
  );

  return (
    <section
      id="token-pricing"
      className="py-12 md:py-20 bg-gray-50"
      ref={(el) => {
        sectionRef.current = el;
        inViewRef(el);
      }}
    >
      <div className="max-w-3xl mx-auto px-3 sm:px-6">
        <div data-token-heading className="text-center mb-12">
          <h2
            className="section-title mb-4 text-titleInk"
          >
            {tx({ en: "Running low on tokens?", de: "Gehen Ihnen die Token aus?" })}
          </h2>
          <p className="section-desc text-gray-600 font-geist" style={{ fontWeight: 400 }}>
            {tx({ en: "Add tokens anytime to keep generating 360° spins without interruption.", de: "Kaufen Sie jederzeit Token nach und erstellen Sie 360°-Ansichten ohne Unterbrechung." })}
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 sm:gap-6 mb-10">
          {PRESETS.map((preset) => {
            const totalPrice = (preset.amount * preset.pricePerToken).toFixed(
              2,
            );

            return (
              <div
                key={preset.label}
                data-token-card
                className={`bg-white rounded-xs p-6 shadow-xs border-2 transition-shadow duration-300 text-center flex flex-col items-center ${
                  preset.badge
                    ? "border-bgDark shadow-xl ring-2 ring-bgDark"
                    : "border-gray-200 hover:border-gray-300"
                }`}
              >
                <div className="flex items-center justify-center gap-2 mb-2">
                  <span
                    className="text-sm text-gray-700 font-geist"
                    style={{ fontWeight: 600 }}
                  >
                    {preset.label}
                  </span>
                  {preset.badge && (
                    <span
                      className="text-[10px] text-bgDark bg-teal-50 px-2 py-0.5 rounded-xs whitespace-nowrap font-geist"
                      style={{ fontWeight: 600 }}
                    >
                      {tx(preset.badge)}
                    </span>
                  )}
                </div>

                <div
                  className="text-3xl md:text-4xl text-bgDark mb-4 font-geist"
                  style={{ fontWeight: 800 }}
                >
                  {tx({ en: `$${totalPrice}`, de: `${totalPrice.replace(".", ",")} $` })}
                </div>

                <div className="inline-flex items-center justify-center gap-2 bg-gray-50 rounded-xs px-4 py-2.5">
                  <span className="text-base leading-none">🪙</span>
                  <span
                    className="text-sm text-bgDark font-geist"
                    style={{ fontWeight: 600 }}
                  >
                    {preset.amount} {tx({ en: "Tokens", de: "Token" })}
                  </span>
                  {preset.savePct > 0 && (
                    <span
                      className="text-xs font-geist"
                      style={{ fontWeight: 600, color: "#059669" }}
                    >
                      {tx({ en: `Save ${preset.savePct}%`, de: `${preset.savePct} % sparen` })}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div
          data-token-faq
          className="bg-white rounded-xs border-2 border-gray-200 p-6"
        >
          {FAQ_ITEMS.map((item, i) => (
            <div key={item.question.en}>
              <div className="flex items-start gap-4 py-4">
                <div className="shrink-0 w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center">
                  <item.icon
                    className="w-4 h-4 text-gray-500"
                    strokeWidth={1.75}
                  />
                </div>
                <div>
                  <p
                    className="text-bgDark mb-1 font-geist"
                    style={{ fontWeight: 600 }}
                  >
                    {tx(item.question)}
                  </p>
                  <p
                    className="text-gray-500 text-sm font-geist"
                    style={{ fontWeight: 400 }}
                  >
                    {tx(item.answer)}
                  </p>
                </div>
              </div>
              {i < FAQ_ITEMS.length - 1 && <hr className="border-gray-100" />}
            </div>
          ))}
        </div>

        <div className="text-center mt-10">
          <a
            href="https://apps.shopify.com/prodspin"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-8 py-4 bg-bgDark text-white rounded-xs hover:bg-[#0d2a2a] transition-colors font-geist"
            style={{ fontWeight: 600 }}
          >
            <Image
              src="/prodspin-pictures/shopify-black-icon.webp"
              alt=""
              width={16}
              height={16}
              className="w-4 h-4 invert"
            />
            {tx({ en: "Get started on Shopify", de: "Jetzt bei Shopify starten" })}
          </a>
        </div>
      </div>
    </section>
  );
}

"use client";

import { useRef } from "react";
import Image from "next/image";
import { HelpCircle, RefreshCw, Gift, ShieldCheck } from "lucide-react";
import { gsap, offscreen } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useInView } from "react-intersection-observer";

interface Preset {
  label: string;
  amount: number;
  pricePerToken: number;
  savePct: number;
  bullet1: string;
  bullet2: string;
  tagline: string;
  badge?: string;
}

const PRESETS: Preset[] = [
  {
    label: "Lite",
    amount: 10,
    pricePerToken: 0.159,
    savePct: 0,
    bullet1: "Generate 1 full 360° spin",
    bullet2: "Or regenerate up to 10 individual frames",
    tagline: "Perfect for trying ProdSpin AI on your bestseller",
  },
  {
    label: "Plus",
    amount: 50,
    pricePerToken: 0.149,
    savePct: 6,
    bullet1: "Generate up to 5 full 360° spins",
    bullet2: "Or regenerate up to 50 individual frames",
    tagline: "Ideal for small catalogs and seasonal launches",
  },
  {
    label: "Pro",
    amount: 100,
    pricePerToken: 0.133,
    savePct: 16,
    bullet1: "Generate up to 10 full 360° spins",
    bullet2: "Or regenerate up to 100 individual frames",
    tagline: "Built for growing stores rolling out 360° across categories",
    badge: "Most Popular",
  },
  {
    label: "Max",
    amount: 150,
    pricePerToken: 0.12,
    savePct: 25,
    bullet1: "Generate up to 15 full 360° spins",
    bullet2: "Or regenerate up to 150 individual frames",
    tagline: "Best for high-volume merchants and multi-store agencies",
  },
];

const FAQ_ITEMS = [
  {
    icon: HelpCircle,
    question: "How many tokens do I need?",
    answer:
      "As a guide: generating one full 360° spin uses 10 tokens, and regenerating a single frame uses 1 token. Estimate based on how many products you plan to spin each month.",
  },
  {
    icon: Gift,
    question: "Do I get free tokens?",
    answer:
      "Every store starts with 10 free tokens on install, no credit card required — enough to try your first 360° spin.",
  },
  {
    icon: RefreshCw,
    question: "Do plan tokens carry over?",
    answer:
      "Monthly tokens included in the Starter (75) and Pro (200) plans reset each billing cycle and do not carry over.",
  },
  {
    icon: ShieldCheck,
    question: "Do purchased token packs expire?",
    answer:
      "No — token top-up packs never expire. They remain in your account until you use them, on top of any plan.",
  },
];

export default function ProdspinTokenPricing() {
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
            Running low on tokens?
          </h2>
          <p className="section-desc text-gray-600 font-geist" style={{ fontWeight: 400 }}>
            Add tokens anytime to keep generating 360° spins without
            interruption.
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
                      {preset.badge}
                    </span>
                  )}
                </div>

                <div
                  className="text-3xl md:text-4xl text-bgDark mb-4 font-geist"
                  style={{ fontWeight: 800 }}
                >
                  ${totalPrice}
                </div>

                <div className="inline-flex items-center justify-center gap-2 bg-gray-50 rounded-xs px-4 py-2.5">
                  <span className="text-base leading-none">🪙</span>
                  <span
                    className="text-sm text-bgDark font-geist"
                    style={{ fontWeight: 600 }}
                  >
                    {preset.amount} Tokens
                  </span>
                  {preset.savePct > 0 && (
                    <span
                      className="text-xs font-geist"
                      style={{ fontWeight: 600, color: "#059669" }}
                    >
                      Save {preset.savePct}%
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
            <div key={item.question}>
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
                    {item.question}
                  </p>
                  <p
                    className="text-gray-500 text-sm font-geist"
                    style={{ fontWeight: 400 }}
                  >
                    {item.answer}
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
            Get Started on Shopify
          </a>
        </div>
      </div>
    </section>
  );
}

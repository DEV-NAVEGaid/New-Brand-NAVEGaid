"use client";

import Image from "next/image";
import { Zap, Rocket, Sparkles, MousePointerClick } from "lucide-react";
import { enter } from "@/lib/utils/enter";
import { useIsDesktop } from "@/lib/hooks/useIsDesktop";
import { ProductDemo } from "./ProductDemo";
import { useTx } from "../_lib/locale";

export default function ProdspinHero() {
  const tx = useTx();
  // Only mount ProductDemo in the slot matching the real viewport — both
  // slots render one <video autoPlay> internally, so mounting both slots
  // at once means two copies of the clip loading and decoding together.
  const isDesktop = useIsDesktop();
  const showMobileSlot = isDesktop !== true;
  const showDesktopSlot = isDesktop !== false;

  return (
    <div
      className="relative bg-linear-to-br from-bgDark via-[#0d2a2a] to-bgDark text-white"
    >
      {/* Background decorative elements */}
      <div className="absolute inset-0 opacity-10">
        <div
          className="absolute top-20 left-10 w-72 h-72 rounded-full"
          style={{
            background: "radial-gradient(circle, #10b981 0%, transparent 70%)",
          }}
        />
        <div
          className="absolute bottom-20 right-10 w-96 h-96 rounded-full"
          style={{
            background: "radial-gradient(circle, #14b8a6 0%, transparent 70%)",
          }}
        />
      </div>

      <div className="relative max-w-7xl mx-auto px-3 sm:px-6 pt-28 pb-12 md:py-28">
        <div className="flex flex-col lg:flex-row items-start gap-10 lg:gap-8">
          {/* Text content */}
          <div
            className="flex-1 lg:max-w-[44%] text-center lg:text-left"
            style={{ margin: "0 auto" }}
          >
            {/* Badge */}
            <div
              className="enter-up inline-flex items-center gap-2 mb-6 px-4 py-2 rounded-xs bg-white shadow-lg"
              style={enter(0)}
            >
              <Image
                src="/prodspin-pictures/shopify-black-icon.webp"
                alt="Shopify"
                width={16}
                height={16}
                className="w-4 h-4"
              />
              <span
                className="text-bgDark text-xs"
                style={{ fontWeight: 700, letterSpacing: "0.05em" }}
              >
                {tx({ en: "AVAILABLE ON SHOPIFY", de: "FÜR SHOPIFY VERFÜGBAR" })}
              </span>
            </div>

            {/* Main Headline */}
            <h1
              className="enter-up text-3xl md:text-4xl xl:text-5xl mb-6 tracking-tight font-geist"
              style={{ fontWeight: 700, lineHeight: 1.1, ...enter(150) }}
            >
              {tx({ en: "Sell up to", de: "Bis zu" })}
              <span style={{ color: "#2dd4bf" }}> {tx({ en: "47% more", de: "47 % mehr" })}</span>{" "}
              {tx({ en: "with AI images", de: "verkaufen mit KI-\u2060Bildern" })}
              <br className="hidden sm:block" /> {tx({ en: "and 360° spins", de: "und 360°-Ansichten" })}
            </h1>

            {/* Product demo (before/after) - mobile only, shown between headline and subheadline */}
            <div className="lg:hidden w-full mb-8">
              {showMobileSlot && <ProductDemo />}
            </div>

            {/* Subheadline */}
            <p
              className="enter-up section-desc text-gray-300 mb-10 max-w-xl mx-auto lg:mx-0 font-geist"
              style={{ fontWeight: 400, ...enter(350) }}
            >
              {tx({ en: "Upload your product photos and let ProductSpin AI generate professional product images and interactive 360° spin views that turn more browsers into buyers. No photography studio needed.", de: "Laden Sie Ihre Produktfotos hoch. ProductSpin AI erstellt daraus professionelle Produktbilder und interaktive 360°-Ansichten, die mehr Besucher zu Käufern machen. Ganz ohne Fotostudio." })}
            </p>

            {/* CTA Buttons */}
            <div
              className="enter-up flex flex-col sm:flex-row gap-4 justify-center lg:justify-start items-center mb-10"
              style={enter(550)}
            >
              <a
                href="https://apps.shopify.com/prodspin"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 px-8 py-4 bg-white text-bgDark rounded-xs hover:bg-gray-100 transition-colors shadow-lg w-full sm:w-auto text-center font-geist"
                style={{ fontWeight: 600 }}
              >
                <Image
                  src="/prodspin-pictures/shopify-black-icon.webp"
                  alt=""
                  width={16}
                  height={16}
                  className="w-4 h-4"
                />
                {tx({ en: "Install free on Shopify", de: "Kostenlos installieren" })}
              </a>
              <a
                href="#demo"
                className="px-8 py-4 bg-transparent border-2 border-white text-white rounded-xs hover:bg-white/10 transition-colors w-full sm:w-auto text-center font-geist"
                style={{ fontWeight: 600 }}
              >
                {tx({ en: "See how it works", de: "Demo ansehen" })}
              </a>
            </div>

            {/* Trust Indicators */}
            <div
              className="enter-up flex flex-wrap justify-center lg:justify-start items-center gap-6 text-sm text-gray-300 font-geist"
              style={enter(750)}
            >
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-teal-400" />
                <span>{tx({ en: "No photography needed", de: "Kein Fotoshooting nötig" })}</span>
              </div>
              <div className="flex items-center gap-2">
                <MousePointerClick className="w-4 h-4 text-teal-400" />
                <span>{tx({ en: "No coding required", de: "Kein Code nötig" })}</span>
              </div>
              <div className="flex items-center gap-2">
                <Rocket className="w-4 h-4 text-teal-400" />
                <span>{tx({ en: "Works with Online Store 2.0", de: "Für Online Store 2.0" })}</span>
              </div>
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-teal-400" />
                <span>{tx({ en: "Free plan available", de: "Kostenloser Plan verfügbar" })}</span>
              </div>
            </div>

            {/* Source note */}
            <p
              className="mt-6 text-[11px] text-gray-500 font-geist text-center lg:text-left"
              style={{ fontWeight: 400 }}
            >
              *Business Dasher, 2025 / Etsy Seller Handbook
            </p>
          </div>

          {/* Product demo (before/after) - desktop only, mobile version rendered above */}
          <div className="hidden lg:flex flex-1 w-full lg:max-w-full items-center justify-center mt-8 lg:mt-[54px]">
            <div className="w-full" style={{ maxWidth: 1200 }}>
              {showDesktopSlot && <ProductDemo />}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

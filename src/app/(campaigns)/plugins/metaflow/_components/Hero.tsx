"use client";

import { ShoppingBag, Code2, Layers } from "lucide-react";
import { enter } from "@/lib/utils/enter";
import { HeroIllustration } from "./HeroIllustration";

export default function MetaflowHero() {
  return (
    <div className="relative bg-linear-to-br from-bgDark via-[#0d2a2a] to-bgDark text-white">
      {/* Background decorative elements */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute top-20 left-10 w-72 h-72 rounded-full" style={{ background: "radial-gradient(circle, #10b981 0%, transparent 70%)" }} />
        <div className="absolute bottom-20 right-10 w-96 h-96 rounded-full" style={{ background: "radial-gradient(circle, #14b8a6 0%, transparent 70%)" }} />
      </div>

      <div className="relative max-w-7xl mx-auto px-3 sm:px-6 py-20 md:py-28">
        <div className="flex flex-col lg:flex-row items-center gap-12 lg:gap-8">
          {/* Left: Text content */}
          <div className="flex-1 lg:max-w-[52%] text-center lg:text-left">
            {/* Badge */}
            <div
              className="enter-up inline-flex items-center gap-2 mb-6 px-3 py-1.5 rounded-xs"
              style={{
                background: "rgba(20,184,166,0.12)",
                border: "1px solid rgba(20,184,166,0.3)",
                ...enter(0),
              }}
            >
              <div
                className="w-1.5 h-1.5 rounded-full bg-teal-400"
                style={{ boxShadow: "0 0 6px #2dd4bf" }}
              />
              <span
                className="text-teal-300 text-xs"
                style={{ fontWeight: 600, letterSpacing: "0.05em" }}
              >
                SHOPIFY APP
              </span>
            </div>

            {/* Main Headline */}
            <h1
              className="enter-up text-4xl md:text-5xl xl:text-6xl mb-6 tracking-tight font-geist"
              style={{ fontWeight: 700, lineHeight: 1.1, ...enter(150) }}
            >
              Build Custom{" "}<br />
              Shopify Forms{" "}<br />
              <span style={{ color: "#2dd4bf" }}>Without Coding</span>
            </h1>

            {/* Subheadline */}
            <p
              className="enter-up section-desc text-gray-300 mb-10 max-w-xl mx-auto lg:mx-0 font-geist"
              style={{ fontWeight: 400, ...enter(350) }}
            >
              Create product personalization forms, B2B order forms, and data
              collection workflows that save directly to Shopify metafields.
            </p>

            {/* CTA Buttons */}
            <div className="enter-up flex flex-col sm:flex-row gap-4 justify-center lg:justify-start items-center mb-10" style={enter(550)}>
              <a
                href="https://apps.shopify.com/customizable-dynamic-fields"
                target="_blank"
                rel="noopener noreferrer"
                className="px-8 py-4 bg-white text-bgDark rounded-xs hover:bg-gray-100 transition-colors shadow-lg w-full sm:w-auto text-center font-geist"
                style={{ fontWeight: 600 }}
              >
                Install Free on Shopify
              </a>
              <a
                href="https://dmf-demo.myshopify.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="px-8 py-4 bg-transparent border-2 border-white text-white rounded-xs hover:bg-white/10 transition-colors w-full sm:w-auto text-center font-geist"
                style={{ fontWeight: 600 }}
              >
                View Live Demo
              </a>
            </div>

            {/* Trust Indicators */}
            <div className="enter-up flex flex-wrap justify-center lg:justify-start items-center gap-6 text-sm text-gray-300 font-geist" style={enter(750)}>
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-teal-400" />
                <span>Built for Shopify</span>
              </div>
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4 text-teal-400" />
                <span>No coding required</span>
              </div>
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-teal-400" />
                <span>Works with Online Store 2.0</span>
              </div>
            </div>
          </div>

          {/* Right: Illustration */}
          <div className="hidden lg:flex flex-1 w-full lg:max-w-[48%] items-center justify-center">
            <div className="w-full" style={{ maxWidth: 540 }}>
              <HeroIllustration />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useRef } from "react";
import Image from "next/image";
import { gsap } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useTx } from "../_lib/locale";

const stores = [
  {
    name: "Anime Pass",
    src: "/prodspin-pictures/anime-pass-ecommerce-client-logo.webp",
    width: 400,
    height: 120,
  },
  {
    name: "Distylled",
    src: "/prodspin-pictures/distylled-ecommerce-client-logo.webp",
    width: 400,
    height: 120,
  },
  {
    name: "Morgenfreude",
    src: "/prodspin-pictures/morgenfreude-ecommerce-client-logo.webp",
    width: 300,
    height: 100,
  },
  {
    name: "Zyndicat",
    src: "/prodspin-pictures/zyndicat-ecommerce-client-logo.webp",
    width: 400,
    height: 120,
  },
];

// Repeat the current store set to keep the marquee dense while more logos
// are added later, then duplicate once more so the -50% loop is seamless.
const oneLap = [...stores, ...stores, ...stores];
const loopStores = [...oneLap, ...oneLap];

export default function ProdspinTrustedBy() {
  const tx = useTx();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const tweenRef = useRef<gsap.core.Tween | null>(null);

  useGSAP(
    () => {
      if (!trackRef.current) return;

      tweenRef.current = gsap.fromTo(
        trackRef.current,
        { xPercent: 0 },
        {
          xPercent: -50,
          ease: "none",
          duration: 30,
          repeat: -1,
        },
      );
    },
    { scope: wrapperRef },
  );

  const handleMouseEnter = () => {
    if (tweenRef.current) {
      gsap.to(tweenRef.current, { timeScale: 0.45, duration: 0.5, ease: "power2.out" });
    }
  };

  const handleMouseLeave = () => {
    if (tweenRef.current) {
      gsap.to(tweenRef.current, { timeScale: 1, duration: 0.5, ease: "power2.out" });
    }
  };

  return (
    <section className="py-12 md:py-20 bg-white border-y border-gray-100">
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <div className="text-center mb-16">
          <h2
            className="section-title mb-4 text-titleInk"
          >
            {tx({ en: "Trusted by growing Shopify stores", de: "Wachsende Shopify-Shops vertrauen uns" })}
          </h2>
        </div>

        <div
          ref={wrapperRef}
          className="relative overflow-hidden"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          {/* Edge fade masks */}
          <div className="absolute inset-y-0 left-0 w-16 md:w-24 bg-linear-to-r from-white to-transparent z-10 pointer-events-none" />
          <div className="absolute inset-y-0 right-0 w-16 md:w-24 bg-linear-to-l from-white to-transparent z-10 pointer-events-none" />

          <div
            ref={trackRef}
            className="flex items-center gap-16 md:gap-24 w-max will-change-transform"
          >
            {loopStores.map((store, index) => (
              <div
                key={`${store.name}-${index}`}
                className="shrink-0 flex items-center justify-center opacity-70 transition-opacity duration-300 ease-out hover:opacity-100"
              >
                <Image
                  src={store.src}
                  alt={store.name}
                  width={store.width}
                  height={store.height}
                  className="h-8 md:h-10 w-auto object-contain"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

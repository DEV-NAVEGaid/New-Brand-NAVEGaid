"use client";

import { useRef } from "react";
import Image from "next/image";
import { gsap, offscreen } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useInView } from "react-intersection-observer";

export default function ProdspinFinalCTA() {
  const sectionRef = useRef<HTMLElement>(null);
  const { ref: inViewRef, inView } = useInView({
    threshold: 0.2,
    triggerOnce: true,
  });

  useGSAP(
    () => {
      if (!inView || !sectionRef.current) return;

      gsap.from(offscreen("[data-cta-heading]"), {
        opacity: 0,
        y: 30,
        duration: 0.7,
        ease: "power3.out",
      });
      gsap.from(offscreen("[data-cta-subtitle]"), {
        opacity: 0,
        y: 20,
        duration: 0.6,
        delay: 0.15,
        ease: "power3.out",
      });
      gsap.from(offscreen("[data-cta-buttons]"), {
        opacity: 0,
        y: 20,
        duration: 0.6,
        delay: 0.3,
        ease: "power3.out",
      });

      // Background orb slow pulse
      const orbs = gsap.utils.toArray<HTMLElement>("[data-cta-orb]");
      gsap.to(orbs, {
        scale: 1.1,
        duration: 4,
        ease: "sine.inOut",
        yoyo: true,
        repeat: -1,
        stagger: 0.5,
      });
    },
    { scope: sectionRef, dependencies: [inView] },
  );

  return (
    <section
      className="relative overflow-hidden bg-linear-to-br from-bgDark via-[#0d2a2a] to-bgDark text-white"
      ref={(el) => {
        sectionRef.current = el;
        inViewRef(el);
      }}
    >
      {/* Background decorative elements */}
      <div className="absolute inset-0 opacity-10">
        <div
          data-cta-orb
          className="absolute top-10 left-20 w-64 h-64 bg-emerald-500 rounded-full blur-3xl"
        />
        <div
          data-cta-orb
          className="absolute bottom-10 right-20 w-80 h-80 bg-teal-500 rounded-full blur-3xl"
        />
      </div>

      <div className="relative max-w-7xl mx-auto px-3 sm:px-6 py-16 md:py-24">
        <div className="max-w-3xl mx-auto text-center">
          <h2
            data-cta-heading
            className="section-title mb-6"
          >
            Ready to sell more with every product page?
          </h2>

          <p
            data-cta-subtitle
            className="section-desc text-gray-300 mb-10 font-geist"
            style={{ fontWeight: 400 }}
          >
            Install ProductSpin AI free and start with 10 tokens. No credit card
            required.
          </p>

          <div
            data-cta-buttons
            className="flex flex-col sm:flex-row gap-4 justify-center items-center"
          >
            <a
              href="https://apps.shopify.com/prodspin"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-8 py-4 bg-white text-bgDark rounded-xs hover:bg-gray-100 transition-colors shadow-lg font-geist"
              style={{ fontWeight: 600 }}
            >
              <Image
                src="/prodspin-pictures/shopify-black-icon.webp"
                alt=""
                width={16}
                height={16}
                className="w-4 h-4"
              />
              Install Free on Shopify
            </a>
            <a
              href="#pricing"
              className="px-8 py-4 bg-transparent border-2 border-white text-white rounded-xs hover:bg-white/10 transition-colors font-geist"
              style={{ fontWeight: 600 }}
            >
              View Pricing
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

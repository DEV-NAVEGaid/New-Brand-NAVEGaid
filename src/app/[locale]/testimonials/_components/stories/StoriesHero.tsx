"use client";

import { useRef } from "react";
import Image from "next/image";
import { useGSAP } from "@gsap/react";
import { useTranslations } from "next-intl";
import { enter } from "@/lib/utils/enter";
import { gsap, prefersReducedMotion } from "./motion";

const clientLogos = [
  { name: "House of G.EVE", src: "/website-logo/house-of-geve-shopify-client-logo.webp" },
  { name: "Galeri Labs", src: "/website-logo/galeri-labs-ecommerce-client-logo.webp" },
  // Logos with a solid background can't be flattened to black; blend them instead.
  { name: "MR Zeitarbeit", src: "/website-logo/mister-zeitarbeit-client-logo.webp", solidBg: true },
  { name: "Premlist", src: "/website-logo/premlist-ecommerce-client-logo.webp" },
  { name: "Atelier of Faith", src: "/website-logo/atelier-of-faith-ecommerce-client-logo.webp" },
  { name: "MORGENFREUDE", src: "/website-logo/morgenfreude-ecommerce-client-logo.avif" },
  { name: "SOL", src: "/website-logo/sol-eyewear-shopify-client-logo.avif", solidBg: true },
  { name: "Hair Deux", src: "/website-logo/hair-deux-ecommerce-client-logo.webp" },
  { name: "Lieferbiene", src: "/website-logo/lieferbiene-ecommerce-client-logo.avif" },
];

const cell = "flex h-[84px] items-center justify-center bg-white px-5 sm:h-[100px]";

export default function StoriesHero() {
  const t = useTranslations("TestimonialsPage.stories");
  const sectionRef = useRef<HTMLElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);

  // On a white hero there is no photo to zoom, so the copy itself drifts up and
  // eases back as the hero scrolls away.
  useGSAP(
    () => {
      if (prefersReducedMotion() || !copyRef.current) return;
      gsap.to(copyRef.current, {
        yPercent: -18,
        opacity: 0.2,
        ease: "none",
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top top",
          end: "bottom top",
          scrub: true,
        },
      });
    },
    { scope: sectionRef },
  );

  const words = t("heroTitle").split(" ");

  return (
    <section
      ref={sectionRef}
      className="relative isolate flex min-h-svh flex-col overflow-hidden bg-white text-[#04070A]"
    >

      {/* Centre copy */}
      <div ref={copyRef} className="flex flex-1 flex-col items-center justify-center px-6 pt-32 pb-12 text-center">
        <h1
          className="font-outfit max-w-[15ch] text-[40px] font-medium leading-[1.02] tracking-[-0.02em] sm:text-[56px] lg:text-[72px]"
          aria-label={t("heroTitle")}
        >
          {words.map((word, i) => (
            <span key={i} aria-hidden className="inline-block overflow-hidden pb-[0.08em] align-top">
              <span
                className="enter-up inline-block"
                style={enter(150 + i * 45, { y: "105%" })}
              >
                {word}
                {i < words.length - 1 ? " " : ""}
              </span>
            </span>
          ))}
        </h1>

        <p
          className="enter-up section-desc font-geist mt-6 max-w-[440px] text-black/65"
          style={enter(150 + words.length * 45 + 100)}
        >
          {t("heroDescription")}
        </p>
      </div>

      {/* Client logo grid: 6 columns on desktop with the label spanning two cells in row one */}
      <div
        className="enter-up mx-auto w-full max-w-[1200px] px-3 pb-10 sm:px-6"
        style={enter(150 + words.length * 45 + 400)}
      >
        <div className="grid grid-cols-2 gap-px bg-black/10 sm:grid-cols-3 lg:grid-cols-6">
          <div
            className={`${cell} col-span-2 sm:col-span-3 lg:col-span-2 lg:col-start-3 lg:row-start-1`}
          >
            <span className="font-geist text-center text-xs font-medium uppercase tracking-[0.08em] text-black/60 sm:text-sm">
              {t("heroTrusted")}
            </span>
          </div>
          {clientLogos.map((logo, i) => (
            <div key={logo.name} className={`${cell} group`}>
              <div className="relative h-[40px] w-full max-w-[140px] sm:h-[48px]">
                <Image
                  src={logo.src}
                  alt={`${logo.name} logo`}
                  fill
                  sizes="140px"
                  priority={i < 4}
                  className={`object-contain transition-opacity duration-300 ${
                    "solidBg" in logo
                      ? "opacity-60 grayscale mix-blend-multiply group-hover:opacity-100"
                      : "opacity-45 brightness-0 group-hover:opacity-85"
                  }`}
                />
              </div>
            </div>
          ))}
          <div className={`${cell} sm:col-span-3 lg:col-span-1`}>
            <span className="font-geist text-center text-xs text-black/55 sm:text-sm">
              {t("heroMorePartners")}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

"use client";

import { useRef } from "react";
import Image from "next/image";
import { gsap } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useInView } from "react-intersection-observer";
import { useTranslations } from "next-intl";

interface BrandLogo {
  id: number;
  name: string;
  logo: string;
  url?: string;
  /** CSS filter to apply on dark bg (default: none) */
  darkFilter?: string;
}

const brandLogos: BrandLogo[] = [
  {
    id: 1,
    name: "House of G.EVE",
    logo: "/website-logo/house-of-geve-shopify-client-logo.webp",
    url: "https://houseofgeve.com/",
  },
  {
    id: 3,
    name: "Galeri Labs",
    logo: "/website-logo/galeri-labs-ecommerce-client-logo.webp",
    url: "https://galeri.world/",
    darkFilter: "brightness(0) invert(1)",
  },
  {
    id: 4,
    name: "MR Zeitarbeit",
    logo: "/website-logo/mister-zeitarbeit-client-logo.webp",
    url: "https://misterzeitarbeit.de/",
  },
  {
    id: 5,
    name: "Premlist",
    logo: "/website-logo/premlist-ecommerce-client-logo.webp",
    url: "https://www.premlist.com/",
  },
  {
    id: 6,
    name: "Atelier of Faith",
    logo: "/website-logo/atelier-of-faith-ecommerce-client-logo.webp",
    url: "https://www.atelieroffaith.com/",
  },
  {
    id: 7,
    name: "MORGENFREUDE",
    logo: "/website-logo/morgenfreude-ecommerce-client-logo.avif",
    url: "https://morgenfreude.com/",
  },
  {
    id: 8,
    name: "SOL",
    logo: "/website-logo/sol-eyewear-shopify-client-logo.avif",
    url: "https://mysolstyle.com/",
  },
  {
    id: 9,
    name: "Hair Deux",
    logo: "/website-logo/hair-deux-ecommerce-client-logo.webp",
    url: "https://usehairdeux.com/",
  },
  {
    id: 10,
    name: "Lieferbiene",
    logo: "/website-logo/lieferbiene-ecommerce-client-logo.avif",
    url: "https://lieferbiene.com/",
  },
];

function BrandLogoCard({ brand }: { brand: BrandLogo }) {
  const logoContent = (
    <div
      className="relative w-[100px] h-[50px] sm:w-[130px] sm:h-[65px] md:w-[160px] md:h-[80px] transition-all duration-300 hover:scale-105 active:scale-105"
      style={brand.darkFilter ? { filter: brand.darkFilter } : undefined}
      onMouseEnter={(e) => {
        if (brand.darkFilter) e.currentTarget.style.filter = "none";
      }}
      onMouseLeave={(e) => {
        if (brand.darkFilter) e.currentTarget.style.filter = brand.darkFilter;
      }}
    >
      <Image
        src={brand.logo}
        alt={`${brand.name} logo`}
        fill
        sizes="(max-width: 640px) 100px, (max-width: 768px) 130px, 160px"
        className={`object-contain cursor-pointer ${!brand.darkFilter ? "grayscale hover:grayscale-0 active:grayscale-0 focus:grayscale-0" : ""}`}
      />
    </div>
  );

  return (
    <div className="brand-logo-card flex items-center justify-center h-[60px] sm:h-[80px] md:h-[100px] px-1 sm:px-4 transform-gpu">
      {brand.url ? (
        <a
          href={brand.url}
          target="_blank"
          rel="noopener noreferrer"
          className="cursor-pointer"
          aria-label={`Visit ${brand.name} website`}
        >
          {logoContent}
        </a>
      ) : (
        logoContent
      )}
    </div>
  );
}

export default function TrustedBrandsSection() {
  const t = useTranslations("TestimonialsPage.trustedBrands");
  const sectionRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLParagraphElement>(null);
  const logosRef = useRef<(HTMLDivElement | null)[]>([]);

  const { ref: inViewRef, inView } = useInView({
    threshold: 0.15,
    triggerOnce: true,
  });

  // GSAP Entrance Animations
  useGSAP(
    () => {
      if (!inView) return;

      const logos = logosRef.current.filter((logo) => logo !== null);

      gsap.set([titleRef.current, ...logos], {
        willChange: "transform, opacity",
      });

      const tl = gsap.timeline();

      tl.from(titleRef.current, {
        y: 40,
        opacity: 0,
        duration: 0.8,
        ease: "power3.out",
      })
        .from(
          logos,
          {
            y: 30,
            opacity: 0,
            duration: 0.5,
            stagger: 0.05,
            ease: "power2.out",
          },
          "-=0.4",
        )
        .add(() => {
          gsap.set([titleRef.current, ...logos], {
            willChange: "auto",
          });
        });
    },
    { scope: sectionRef, dependencies: [inView] },
  );

  return (
    <section
      ref={(node) => {
        sectionRef.current = node;
        inViewRef(node);
      }}
      className="relative bg-bgDark py-8 sm:py-12 md:py-16 lg:py-20 z-10"
    >
      {/* Static Container */}
      <div className="px-page-9">
        {/* Title */}
        <p
          ref={titleRef}
          className="font-[Poppins] font-normal text-white text-base sm:text-lg md:text-xl lg:text-2xl text-center mb-6 sm:mb-8 md:mb-12"
        >
          {t("title")}
        </p>

        {/* Brand Logos - 2-column grid on mobile, 4-column on larger screens */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-6 md:gap-8 lg:gap-10">
          {brandLogos.map((brand, index) => (
            <div
              key={brand.id}
              ref={(el) => {
                logosRef.current[index] = el;
              }}
              className="flex justify-center items-center"
            >
              <BrandLogoCard brand={brand} />
            </div>
          ))}
          {/* Desktop: inline in last 2 columns | Mobile: hidden */}
          <div className="hidden sm:flex col-span-2 items-center justify-center">
            <span className="font-[Poppins] text-white/70 text-base md:text-lg lg:text-xl italic">
              ... and 200+ more partners
            </span>
          </div>
        </div>
        {/* Mobile only: 200+ partners text below the grid */}
        <div className="flex sm:hidden items-center justify-center pt-6">
          <span className="font-[Poppins] text-white/70 text-sm italic">
            ... and 200+ more partners
          </span>
        </div>
      </div>
    </section>
  );
}

"use client";

import Image from "next/image";
import { Link } from "@/i18n/routing";
import { useTranslations } from "next-intl";

const brands = [
  { name: "Shopify", logo: "/logos/shopify-partner-web-development-logo.svg" },
  { name: "WordPress", logo: "/logos/wordpress-ecommerce-web-development-logo.svg" },
  { name: "Wix", logo: "/logos/wix-web-development-platform-logo.svg" },
  { name: "Webflow", logo: "/logos/webflow-web-development-platform-logo.svg" },
];

/** Platforms strip pinned to the bottom of the dark contact panel. */
export default function TrustedBrands() {
  const t = useTranslations("ContactPage.trustedBrands");
  const tA = useTranslations("A11y");

  return (
    <div>
      <p className="px-6 pb-4 font-geist text-[11px] uppercase tracking-[0.18em] text-white/45 sm:px-10 lg:px-12 xl:px-16">
        {t("title")}
      </p>
      <div className="grid grid-cols-2 border-t border-white/10 sm:grid-cols-4">
        {brands.map((brand, i) => (
          <Link
            key={brand.name}
            href="/booking?source=contact-platforms&type=logo"
            aria-label={tA("scheduleCallFor", { name: brand.name })}
            className={`group flex h-20 items-center justify-center border-white/10 px-6 transition-colors hover:bg-white/[0.04] lg:h-24 ${
              i % 2 === 0 ? "border-r" : "sm:border-r"
            } ${i < 2 ? "border-b sm:border-b-0" : ""} ${i === brands.length - 1 ? "sm:border-r-0" : ""}`}
          >
            <span
              className={`relative block w-full opacity-60 transition-opacity group-hover:opacity-100 ${
                brand.name === "Wix" ? "h-10 lg:h-12" : "h-7 lg:h-8"
              }`}
            >
              <Image
                src={brand.logo}
                alt={brand.name}
                fill
                className="object-contain"
                sizes="160px"
              />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

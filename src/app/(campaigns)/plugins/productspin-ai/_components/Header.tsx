"use client";

import { useState, useCallback } from "react";
import { Menu, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useTx } from "../_lib/locale";

const PAGE_PATHS = { en: "/plugins/productspin-ai", de: "/de/plugins/productspin-ai" };

const NAV_LINKS = [
  { href: "#preview", label: { en: "Product", de: "Produkt" } },
  { href: "#features", label: { en: "Features", de: "Funktionen" } },
  { href: "#pricing", label: { en: "Pricing", de: "Preise" } },
  { href: "#demo", label: { en: "How it works", de: "So funktioniert es" } },
  {
    href: "https://doc.navegaid.com/productspin-ai-360",
    label: { en: "Documentation", de: "Dokumentation" },
    external: true,
  },
];

/** Each language is its own root layout, so the switch is a full page load. */
function LanguageLink({ className }: { className: string }) {
  const tx = useTx();
  const other = tx({ en: "de", de: "en" } as const);
  return (
    <a href={PAGE_PATHS[other]} hrefLang={other} lang={other} className={className}>
      {tx({ en: "Deutsch", de: "English" })}
    </a>
  );
}

export default function ProdspinHeader() {
  const tx = useTx();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
      e.preventDefault();
      const target = document.querySelector(href);
      if (target) {
        const headerOffset = 80;
        const top =
          target.getBoundingClientRect().top + window.scrollY - headerOffset;
        window.scrollTo({ top, behavior: "smooth" });
      }
      setMobileOpen(false);
    },
    [],
  );

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 flex justify-center w-full pt-3 px-4 font-outfit">
      <div className="w-full max-w-[1200px] bg-white/97 rounded-xs shadow-xs border border-gray-200 px-4 sm:px-6 py-3 flex items-center justify-between">
        {/* Logo */}
        <Link
          href={tx(PAGE_PATHS)}
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="flex items-center gap-2.5 shrink-0"
        >
          <Image
            src="/prodspin-pictures/prodspin-logo.webp"
            alt="ProductSpin AI"
            width={28}
            height={28}
            className="rounded-xs"
          />
          <span className="text-xl font-bold tracking-tight text-black">
            ProductSpin AI
          </span>
        </Link>

        {/* Mobile toggle */}
        <button
          type="button"
          className="lg:hidden text-black ml-auto"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-expanded={mobileOpen}
          aria-label={tx({ en: "Toggle menu", de: "Menü öffnen oder schließen" })}
        >
          {mobileOpen ? (
            <X className="w-6 h-6" />
          ) : (
            <Menu className="w-6 h-6" />
          )}
        </button>

        {/* Centered Desktop links */}
        <div className="hidden lg:flex flex-1 items-center justify-center gap-8 lg:gap-10">
          {NAV_LINKS.map((link) =>
            link.external ? (
              <a
                key={link.href}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-medium text-gray-600 transition-colors duration-200 hover:text-black font-geist"
              >
                {tx(link.label)}
              </a>
            ) : (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => handleNavClick(e, link.href)}
                className="text-sm font-medium text-gray-600 transition-colors duration-200 hover:text-black font-geist"
              >
                {tx(link.label)}
              </a>
            ),
          )}
        </div>

        {/* Right Desktop CTA */}
        <div className="hidden lg:flex shrink-0 items-center gap-5">
          <LanguageLink className="text-sm font-medium text-gray-600 transition-colors duration-200 hover:text-black font-geist" />
          <a
            href="https://apps.shopify.com/prodspin"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 bg-bgDark hover:bg-[#0d2a2a] transition-colors duration-300 text-white font-bold text-sm px-6 py-2.5 rounded-xs tracking-wide"
          >
            <Image
              src="/prodspin-pictures/shopify-black-icon.webp"
              alt=""
              width={14}
              height={14}
              className="w-3.5 h-3.5 invert"
            />
            {tx({ en: "Get started", de: "Jetzt starten" })}
          </a>
        </div>
      </div>

      {/* Mobile dropdown */}
      {mobileOpen && (
        <div className="absolute top-full left-4 right-4 mt-2 bg-white rounded-xs shadow-lg border border-gray-200 p-4 lg:hidden">
          {NAV_LINKS.map((link) =>
            link.external ? (
              <a
                key={link.href}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileOpen(false)}
                className="block py-3 px-4 text-gray-700 hover:bg-gray-100 rounded-xs font-geist"
              >
                {tx(link.label)}
              </a>
            ) : (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => handleNavClick(e, link.href)}
                className="block py-3 px-4 text-gray-700 hover:bg-gray-100 rounded-xs font-geist"
              >
                {tx(link.label)}
              </a>
            ),
          )}
          <LanguageLink className="block py-3 px-4 text-gray-700 hover:bg-gray-100 rounded-xs font-geist" />
          <a
            href="https://apps.shopify.com/prodspin"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 flex items-center justify-center gap-2 w-full bg-bgDark text-white font-bold py-2.5 rounded-xs text-center font-geist"
          >
            <Image
              src="/prodspin-pictures/shopify-black-icon.webp"
              alt=""
              width={14}
              height={14}
              className="w-3.5 h-3.5 invert"
            />
            {tx({ en: "Get started", de: "Jetzt starten" })}
          </a>
        </div>
      )}
    </nav>
  );
}

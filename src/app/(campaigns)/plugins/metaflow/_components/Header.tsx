"use client";

import { useState, useCallback } from "react";
import { Menu, X } from "lucide-react";
import Image from "next/image";

const NAV_LINKS = [
  { href: "#how-it-works", label: "How it Works" },
  { href: "#features", label: "Features" },
  { href: "#preview", label: "Product" },
  { href: "#pricing", label: "Pricing" },
  {
    href: "https://doc.navegaid.com/metaflow",
    label: "Documentation",
    external: true,
  },
];

export default function MetaflowHeader() {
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
      <div className="w-full max-w-[1200px] bg-white/97 rounded-xs shadow-xs border border-mfBorder px-4 sm:px-6 py-3 flex items-center justify-between">
        {/* Logo */}
        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="flex items-center gap-2.5 shrink-0"
        >
          <Image
            src="/metaflow-pictures/metaflow-shopify-plugin-logo.webp"
            alt="Metaflow"
            width={28}
            height={28}
            className="rounded-xs"
          />
          <span className="text-xl font-bold tracking-tight text-black">
            Metaflow
          </span>
        </a>

        {/* Mobile toggle */}
        <button
          type="button"
          className="lg:hidden text-black ml-auto"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-expanded={mobileOpen}
          aria-label="Toggle menu"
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
                className="text-sm font-medium text-mfGray transition-colors duration-200 hover:text-black font-geist"
              >
                {link.label}
              </a>
            ) : (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => handleNavClick(e, link.href)}
                className="text-sm font-medium text-mfGray transition-colors duration-200 hover:text-black font-geist"
              >
                {link.label}
              </a>
            ),
          )}
        </div>

        {/* Right Desktop CTA */}
        <div className="hidden lg:flex shrink-0">
          <a
            href="https://apps.shopify.com/customizable-dynamic-fields"
            target="_blank"
            rel="noopener noreferrer"
            className="bg-mfDark hover:bg-mfDark/90 transition-colors duration-300 text-white font-bold text-sm px-6 py-2.5 rounded-xs tracking-wide"
          >
            Get started
          </a>
        </div>
      </div>

      {/* Mobile dropdown */}
      {mobileOpen && (
        <div className="absolute top-full left-4 right-4 mt-2 bg-white rounded-xs shadow-lg border border-mfBorder p-6 lg:hidden">
          <div className="grid gap-y-2">
            {NAV_LINKS.map((link) =>
              link.external ? (
                <a
                  key={link.href}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center px-4 py-3 text-[15px] font-medium text-mfGray transition-colors duration-200 rounded-xs hover:bg-gray-50 hover:text-black font-geist"
                >
                  {link.label}
                </a>
              ) : (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={(e) => handleNavClick(e, link.href)}
                  className="flex items-center px-4 py-3 text-[15px] font-medium text-mfGray transition-colors duration-200 rounded-xs hover:bg-gray-50 hover:text-black font-geist"
                >
                  {link.label}
                </a>
              ),
            )}
            <a
              href="https://apps.shopify.com/customizable-dynamic-fields"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 w-full bg-mfDark hover:bg-mfDark/90 transition-colors duration-300 text-white font-bold text-[15px] py-3 rounded-xs tracking-wide text-center block"
            >
              Get started
            </a>
          </div>
        </div>
      )}
    </nav>
  );
}

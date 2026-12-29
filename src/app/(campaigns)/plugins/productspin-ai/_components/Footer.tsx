"use client";

import Image from "next/image";
import { Mail, ExternalLink } from "lucide-react";
import { useProductSpinLocale, useTx, type Copy } from "../_lib/locale";

const navigation = {
  product: [
    { name: { en: "Features", de: "Funktionen" }, href: "#features" },
    { name: { en: "Pricing", de: "Preise" }, href: "#pricing" },
    { name: { en: "Shopify App Store", de: "Shopify App Store" }, href: "https://apps.shopify.com/prodspin", external: true },
  ],
  resources: [
    { name: { en: "Documentation", de: "Dokumentation" }, href: "https://doc.navegaid.com/productspin-ai-360", external: true },
    { name: { en: "Contact us", de: "Kontakt" }, href: "https://www.navegaid.com/{locale}/contact", external: true },
    { name: { en: "NAVEGaid", de: "NAVEGaid" }, href: "https://www.navegaid.com/{locale}", external: true },
  ],
  legal: [
    { name: { en: "Privacy policy", de: "Datenschutzerklärung" }, href: "https://www.navegaid.com/{locale}/productspin-ai/privacy-policy", external: true },
    { name: { en: "Terms of service", de: "AGB" }, href: "https://www.navegaid.com/{locale}/terms", external: true },
  ],
};

export default function ProdspinFooter() {
  const tx = useTx();
  return (
    <footer className="bg-bgDark text-white">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-16">
        {/* Main Footer Content */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8 mb-12">
          {/* Brand Column */}
          <div className="sm:col-span-2 md:col-span-1">
            <div className="flex items-center gap-2.5 mb-4">
              <Image
                src="/prodspin-pictures/prodspin-logo.webp"
                alt="ProductSpin AI"
                width={28}
                height={28}
                className="rounded-xs"
              />
              <h3
                className="text-2xl font-geist"
                style={{ fontWeight: 700 }}
              >
                ProductSpin AI
              </h3>
            </div>
            <p
              className="text-gray-400 text-sm mb-4 font-geist"
              style={{ fontWeight: 400 }}
            >
              {tx({ en: "AI product images & 360° spins for Shopify", de: "KI-Produktbilder & 360°-Ansichten für Shopify" })}
            </p>
            <a
              href="mailto:dev@navegaid.com"
              className="flex items-center gap-2 text-emerald-400 hover:text-emerald-300 text-sm font-geist"
            >
              <Mail className="w-4 h-4" />
              dev@navegaid.com
            </a>
          </div>

          {/* Navigation Links */}
          <FooterColumn title={tx({ en: "Product", de: "Produkt" })} links={navigation.product} />
          <FooterColumn title={tx({ en: "Resources", de: "Ressourcen" })} links={navigation.resources} />
          <FooterColumn title={tx({ en: "Legal", de: "Rechtliches" })} links={navigation.legal} />
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-white/10 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
          <p
            className="text-gray-400 text-sm font-geist"
            style={{ fontWeight: 400 }}
          >
            &copy; {new Date().getFullYear()} NAVEGaid. {tx({ en: "All rights reserved.", de: "Alle Rechte vorbehalten." })}
          </p>

          <a
            href="https://apps.shopify.com/prodspin"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-emerald-400 hover:text-emerald-300 text-sm transition-colors font-geist"
            style={{ fontWeight: 500 }}
          >
            {tx({ en: "View on Shopify App Store", de: "Im Shopify App Store ansehen" })}
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: { name: Copy; href: string; external?: boolean }[];
}) {
  const tx = useTx();
  const locale = useProductSpinLocale();
  return (
    <div>
      <h4
        className="text-white mb-4 font-geist"
        style={{ fontWeight: 600 }}
      >
        {title}
      </h4>
      <ul className="space-y-3">
        {links.map((link, index) => (
          <li key={index}>
            <a
              href={link.href.replace("{locale}", locale)}
              target={link.external ? "_blank" : undefined}
              rel={link.external ? "noopener noreferrer" : undefined}
              onClick={undefined}
              className="text-gray-400 hover:text-white transition-colors text-sm font-geist flex items-center gap-1"
            >
              {tx(link.name)}
              {link.external && <ExternalLink className="w-3 h-3" />}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

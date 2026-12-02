"use client";

import Image from "next/image";
import { Mail, ExternalLink } from "lucide-react";

const navigation = {
  product: [
    { name: "Features", href: "#features" },
    { name: "Pricing", href: "#pricing" },
    { name: "Shopify App Store", href: "https://apps.shopify.com/prodspin", external: true },
  ],
  resources: [
    { name: "Documentation", href: "https://doc.navegaid.com/productspin-ai-360", external: true },
    { name: "Contact Us", href: "https://www.navegaid.com/en/contact", external: true },
    { name: "NAVEGaid", href: "https://www.navegaid.com/en", external: true },
  ],
  legal: [
    { name: "Privacy Policy", href: "https://www.navegaid.com/en/productspin-ai/privacy-policy", external: true },
    { name: "Terms of Service", href: "https://www.navegaid.com/en/terms", external: true },
  ],
};

export default function ProdspinFooter() {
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
              AI product images & 360° spins for Shopify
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
          <FooterColumn title="Product" links={navigation.product} />
          <FooterColumn title="Resources" links={navigation.resources} />
          <FooterColumn title="Legal" links={navigation.legal} />
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-white/10 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
          <p
            className="text-gray-400 text-sm font-geist"
            style={{ fontWeight: 400 }}
          >
            &copy; {new Date().getFullYear()} NAVEGaid. All rights reserved.
          </p>

          <a
            href="https://apps.shopify.com/prodspin"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-emerald-400 hover:text-emerald-300 text-sm transition-colors font-geist"
            style={{ fontWeight: 500 }}
          >
            View on Shopify App Store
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
  links: { name: string; href: string; external?: boolean }[];
}) {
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
              href={link.href}
              target={link.external ? "_blank" : undefined}
              rel={link.external ? "noopener noreferrer" : undefined}
              onClick={undefined}
              className="text-gray-400 hover:text-white transition-colors text-sm font-geist flex items-center gap-1"
            >
              {link.name}
              {link.external && <ExternalLink className="w-3 h-3" />}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

"use client";

import { Mail, ExternalLink } from "lucide-react";
import Image from "next/image";

const navigation = {
  product: [
    { name: "Features", href: "#features" },
    { name: "Pricing", href: "#pricing" },
    { name: "Shopify App Store", href: "https://apps.shopify.com/customizable-dynamic-fields", external: true },
  ],
  resources: [
    { name: "Documentation", href: "https://doc.navegaid.com/", external: true },
    { name: "Contact Us", href: "https://navegaid.com/contact", external: true },
    { name: "NAVEGaid", href: "https://navegaid.com", external: true },
  ],
  legal: [
    { name: "Privacy Policy", href: "https://navegaid.com/privacy", external: true },
    { name: "Terms of Service", href: "https://navegaid.com/terms", external: true },
  ],
};

export default function MetaflowFooter() {
  return (
    <footer className="bg-bgDark text-white">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-16">
        {/* Main Footer Content */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8 mb-12">
          {/* Brand Column */}
          <div className="sm:col-span-2 md:col-span-1">
            <div className="flex items-center gap-2.5 mb-4">
              <Image
                src="/metaflow-pictures/metaflow-shopify-plugin-logo.webp"
                alt="Metaflow"
                width={28}
                height={28}
                className="rounded-xs"
              />
              <h3
                className="text-2xl font-geist"
                style={{ fontWeight: 700 }}
              >
                Metaflow
              </h3>
            </div>
            <p
              className="text-gray-400 text-sm mb-4 font-geist"
              style={{ fontWeight: 400 }}
            >
              Custom forms for Shopify stores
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
            href="https://apps.shopify.com/customizable-dynamic-fields"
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
        className="mb-4 font-geist"
        style={{ fontWeight: 600 }}
      >
        {title}
      </h4>
      <ul className="space-y-3">
        {links.map((item) => (
          <li key={item.name}>
            <a
              href={item.href}
              target={item.external ? "_blank" : undefined}
              rel={item.external ? "noopener noreferrer" : undefined}
              onClick={
                  !item.external
                    ? (e: React.MouseEvent<HTMLAnchorElement>) => {
                        e.preventDefault();
                        const target = document.querySelector(item.href);
                        if (target) {
                          const headerOffset = 80;
                          const top =
                            target.getBoundingClientRect().top +
                            window.scrollY -
                            headerOffset;
                          window.scrollTo({ top, behavior: "smooth" });
                        }
                      }
                    : undefined
              }
              className="text-gray-400 hover:text-white text-sm transition-colors font-geist"
              style={{ fontWeight: 400 }}
            >
              {item.name}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

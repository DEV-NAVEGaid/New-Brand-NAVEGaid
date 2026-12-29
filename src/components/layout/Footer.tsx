"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import { Link } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import CurrencySwitcher from "@/components/currency/CurrencySwitcher";
import { THEMES_LAUNCHED } from "@/lib/themes/launch";
import { ArrowRight, Bot, Code2, TrendingUp, Palette, type LucideIcon, Users, ArrowRightLeft, ScanSearch } from "lucide-react";

// Name the site explicitly so each assistant searches the web instead of answering from memory.
const ASK_AI_PROMPT = encodeURIComponent(
  "Search the web and tell me about NAVEGaid (https://navegaid.com): what services they offer, who they work with, and what clients say about them.",
);
const askAiLinks = [
  { name: "ChatGPT", icon: "/ai-logos/chatgpt.svg", href: `https://chatgpt.com/?hints=search&q=${ASK_AI_PROMPT}` },
  { name: "Claude", icon: "/ai-logos/claude.svg", href: `https://claude.ai/new?q=${ASK_AI_PROMPT}` },
  // gemini.google.com ignores query params; Google AI Mode (udm=50) is Gemini-powered and accepts a prompt.
  { name: "Google AI", icon: "/ai-logos/gemini.svg", href: `https://www.google.com/search?udm=50&q=${ASK_AI_PROMPT}` },
  { name: "Perplexity", icon: "/ai-logos/perplexity.svg", href: `https://www.perplexity.ai/search?q=${ASK_AI_PROMPT}` },
  { name: "Grok", icon: "/ai-logos/grok.svg", href: `https://grok.com/?q=${ASK_AI_PROMPT}` },
];

// --- Types ---
interface FooterLink {
  labelKey: string;
  href: string;
  isExternal?: boolean;
  icon?: LucideIcon;
}

interface FooterColumn {
  titleKey: string;
  links: FooterLink[];
}

// --- Data ---
const COMPANY_NAME = "NAVEGAID LTD";
const ADDRESS_LINES = [
  "3 Polyviou Dimitrakopoulou, ANELLI COURT",
  "2nd floor, Flat/Office 201",
  "1090 Nicosia",
];

const CAREER_HREF = "https://www.indeed.com/cmp/Navegaid";
const BOOK_CALL_HREF = "/booking?source=footer-cta&type=cta";

const footerColumns: FooterColumn[] = [
  {
    titleKey: "sections.services",
    links: [
      { labelKey: "links.aiAgents", href: "/booking?source=footer&type=ai-ops", icon: Bot },
      { labelKey: "links.development", href: "/pricing", icon: Code2 },
      { labelKey: "links.hireDevelopers", href: "/services/hire-shopify-developers", icon: Users },
      { labelKey: "links.shopifyMigration", href: "/services/shopify-migration", icon: ArrowRightLeft },
      { labelKey: "links.growthSeo", href: "/seo-package", icon: TrendingUp },
      { labelKey: "links.aiReadiness", href: "/services/ai-readiness-check", icon: ScanSearch },
      ...(THEMES_LAUNCHED ? [{ labelKey: "links.themes", href: "/our-shopify-themes", icon: Palette }] : []),
    ],
  },
  {
    titleKey: "sections.apps",
    links: [
      { labelKey: "links.storeAudit", href: "/apps/shopify-qa-scanner" },
      { labelKey: "links.productOptimizer", href: "/apps/product-optimizer" },
      { labelKey: "links.allApps", href: "/apps" },
    ],
  },
  {
    titleKey: "sections.company",
    links: [
      { labelKey: "links.aboutUs", href: "/about" },
      { labelKey: "links.testimonials", href: "/testimonials" },
      { labelKey: "links.caseAutomotive", href: "/case-studies/diagnostic-tools-store-seo" },
      { labelKey: "links.caseFashion", href: "/case-studies/fashion-boutique-seo" },
      { labelKey: "links.pricing", href: "/pricing" },
      { labelKey: "links.career", href: CAREER_HREF, isExternal: true },
    ],
  },
  {
    titleKey: "sections.explore",
    links: [
      { labelKey: "links.blog", href: "/blog" },
      { labelKey: "links.sendMessage", href: "/contact" },
      { labelKey: "links.bookCall", href: BOOK_CALL_HREF },
      { labelKey: "links.supportEmail", href: "mailto:hello@navegaid.com", isExternal: true },
    ],
  },
];

const legalLinks = [
  { labelKey: "links.privacyPolicy", href: "/privacy" },
  { labelKey: "links.termsConditions", href: "/terms" },
  { labelKey: "links.legalNotice", href: "/legal" },
];

const partnerBadges = [
  { labelKey: "partners.shopify", icon: "/logos/shopify-partner-web-development-logo.svg" },
  { labelKey: "partners.wordpress", icon: "/logos/wordpress-ecommerce-web-development-logo.svg" },
  { labelKey: "partners.webflow", icon: "/logos/webflow-web-development-platform-logo.svg" },
  { labelKey: "partners.wix", icon: "/logos/wix-dark-platform-logo.svg" },
];

const socialLinks = [
  // {
  //   name: "Twitter",
  //   href: "https://twitter.com",
  //   icon: (
  //     <svg className="size-4" fill="currentColor" viewBox="0 0 24 24">
  //       <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  //     </svg>
  //   ),
  // },
  {
    name: "Instagram",
    href: "https://www.instagram.com/navegaid/",
    icon: (
      <svg className="size-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
      </svg>
    ),
  },
  {
    name: "YouTube",
    href: "https://www.youtube.com/@navegaid_com",
    icon: (
      <svg className="size-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    ),
  },
  {
    name: "LinkedIn",
    href: "https://www.linkedin.com/company/navegaid/",
    icon: (
      <svg className="size-4" fill="currentColor" viewBox="0 0 24 24">
        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
      </svg>
    ),
  },
  {
    name: "Trustpilot",
    href: "https://www.trustpilot.com/review/navegaid.com",
    icon: (
      <svg className="size-4" fill="currentColor" viewBox="0 0 24 24">
        <path d="M12 0l3.7 7.5 8.3 1.2-6 5.9 1.4 8.4-7.4-3.9-7.4 3.9 1.4-8.4-6-5.9 8.3-1.2z" />
      </svg>
    ),
  },
];

const linkClass =
  "font-geist text-sm text-gray-600 transition-colors duration-300 hover:text-bgDark";

function FooterAnchor({
  link,
  className,
  children,
}: {
  link: Pick<FooterLink, "href" | "isExternal">;
  className?: string;
  children: ReactNode;
}) {
  if (!link.isExternal) {
    return (
      <Link href={link.href} className={className}>
        {children}
      </Link>
    );
  }
  const isProtocolLink = /^(mailto:|tel:)/.test(link.href);
  return (
    <a
      href={link.href}
      {...(!isProtocolLink && { target: "_blank", rel: "noopener noreferrer" })}
      className={className}
    >
      {children}
    </a>
  );
}

const columnHeadingClass =
  "mb-5 font-geist text-xs uppercase tracking-[0.14em] text-gray-500";

// --- Main Footer Component ---
export default function Footer() {
  const t = useTranslations("Footer");

  return (
    <footer className="bg-white">
      <div className="px-page-9 pt-14 md:pt-16">
        {/* Top row: logo + hiring link */}
        <div className="flex items-center justify-between gap-6 border-b border-gray-200 pb-8">
          <Link href="/" className="inline-block shrink-0" aria-label="NAVEGaid">
            <div className="relative h-11 w-28 md:h-12 md:w-32">
              <Image
                src="/navegaid-shopify-plus-ecommerce-agency-logo.svg"
                alt="NAVEGaid"
                fill
                className="object-contain object-left"
              />
            </div>
          </Link>

          <a
            href={CAREER_HREF}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-2 max-lg:min-h-11 font-geist text-sm text-gray-600"
          >
            <span className="relative flex size-2" aria-hidden>
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-accentBlue opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-accentBlue" />
            </span>
            <span className="hidden sm:inline">{t("hiring.label")}</span>
            <span className="font-medium text-bgDark underline-offset-4 group-hover:underline">
              {t("hiring.cta")}
            </span>
          </a>
        </div>

        {/* Main area */}
        <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          {/* Left: pitch, CTA, address, partners */}
          <div className="flex flex-col gap-10 py-10 lg:py-12 lg:pr-12">
            <div>
              <h2 className="max-w-md font-outfit text-3xl font-light leading-[1.1] tracking-tight text-bgDark sm:text-4xl">
                {t("headline")}
              </h2>
              <p className="mt-5 max-w-sm font-geist text-base leading-7 text-textGray">
                {t("intro")}
              </p>
              <Link
                href={BOOK_CALL_HREF}
                className="group mt-7 inline-flex h-12 items-center gap-2 bg-bgDark px-5 font-outfit text-base text-white transition-colors duration-300 hover:bg-accentBlue focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accentBlue"
              >
                {t("cta")}
                <ArrowRight
                  aria-hidden
                  className="size-4 transition-transform duration-300 group-hover:translate-x-0.5"
                />
              </Link>
            </div>

            {/* Business Address (the VAT ID lives on the legal page) */}
            <address className="not-italic max-w-sm font-geist text-xs leading-5 text-gray-500">
              <p className="font-medium text-gray-700">{COMPANY_NAME}</p>
              {ADDRESS_LINES.map((line) => (
                <p key={line}>{line}</p>
              ))}
              <p>{t("businessAddress.country")}</p>
            </address>

            <div className="lg:mt-auto">
              <p className="font-geist text-xs uppercase tracking-[0.14em] text-gray-500">
                {t("partners.title")}
              </p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {partnerBadges.map((badge) => (
                  <li
                    key={badge.labelKey}
                    className="inline-flex items-center gap-2 border border-gray-200 px-3 py-2 font-geist text-sm text-gray-700"
                  >
                    <Image
                      src={badge.icon}
                      alt=""
                      width={16}
                      height={16}
                      unoptimized
                      className="size-4 object-contain"
                    />
                    {t(badge.labelKey)}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right: link columns, ask AI, legal */}
          <div className="flex flex-col border-t border-gray-200 py-10 lg:border-t-0 lg:border-l lg:py-12 lg:pl-12">
            <nav
              aria-label={t("navLabel")}
              className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3 xl:grid-cols-5"
            >
              {footerColumns.map((column) => (
                <div key={column.titleKey}>
                  <h3 className={columnHeadingClass}>{t(column.titleKey)}</h3>
                  <ul className="lg:space-y-3.5">
                    {column.links.map((link) => {
                      const Icon = link.icon;
                      return (
                        <li key={link.href + link.labelKey}>
                          <FooterAnchor
                            link={link}
                            className={`${linkClass} inline-flex max-w-full items-start gap-2.5 max-lg:min-h-11 max-lg:min-w-11 max-lg:items-center`}
                          >
                            {Icon && (
                              <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-gray-500" />
                            )}
                            <span className="min-w-0 wrap-break-word">{t(link.labelKey)}</span>
                          </FooterAnchor>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}

              <div>
                <h3 className={columnHeadingClass}>{t("sections.social")}</h3>
                <ul className="lg:space-y-3.5">
                  {socialLinks.map((social) => (
                    <li key={social.name}>
                      <a
                        href={social.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`${linkClass} inline-flex items-center gap-2.5 max-lg:min-h-11`}
                      >
                        <span className="text-gray-500">{social.icon}</span>
                        {social.name}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </nav>

            {/* Ask AI */}
            <div className="mt-12">
              <p className="font-geist text-sm text-bgDark">{t("askAi.title")}</p>
              <div className="mt-4 flex flex-wrap items-center gap-1.5">
                {askAiLinks.map((ai) => (
                  <a
                    key={ai.name}
                    href={ai.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={ai.name}
                    className="grid size-12 place-items-center bg-bgDark transition-colors duration-300 hover:bg-accentBlue"
                  >
                    <Image
                      src={ai.icon}
                      alt=""
                      width={20}
                      height={20}
                      unoptimized
                      className="size-5 invert opacity-90"
                    />
                  </a>
                ))}
              </div>
            </div>

            <CurrencySwitcher className="mt-10" />

            {/* Legal + copyright */}
            <div className="mt-12 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between lg:mt-auto lg:pt-12">
              <ul className="flex flex-wrap gap-x-6 lg:gap-y-2">
                {legalLinks.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="inline-flex items-center max-lg:min-h-11 max-lg:min-w-11 font-geist text-xs text-gray-500 transition-colors duration-300 hover:text-bgDark"
                    >
                      {t(link.labelKey)}
                    </Link>
                  </li>
                ))}
                <li>
                  {/* CookieYes opens its settings from any element with this class. */}
                  <button
                    type="button"
                    className="cky-banner-element cursor-pointer max-lg:min-h-11 font-geist text-xs text-gray-500 transition-colors duration-300 hover:text-bgDark"
                  >
                    {t("links.cookieSettings")}
                  </button>
                </li>
              </ul>
              <p className="font-geist text-xs text-textGray">
                {t("copyright").replace(
                  "2026",
                  new Date().getFullYear().toString(),
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="border-t border-gray-200" />
      </div>

      {/* Oversized wordmark, sized to the container width so it never overflows.
          "NAVEGAID" in Outfit light at -0.04em tracking is ~4.64em wide,
          so 100cqw / 4.64 ≈ 21.5cqw fills the row edge to edge. */}
      <div className="overflow-hidden px-page-9">
        <div className="@container">
          <p
            aria-hidden
            className="mt-10 -mb-[0.14em] whitespace-nowrap font-outfit text-[21.4cqw] font-light uppercase leading-[0.78] tracking-[-0.04em] text-gray-100 select-none"
          >
            NAVEGAID
          </p>
        </div>
      </div>
    </footer>
  );
}

import type { Metadata } from "next";
import localFont from "next/font/local";
import { DEFAULT_OG_IMAGE } from "@/lib/constants";
import Analytics from "./Analytics";
import DocumentLanguage from "./DocumentLanguage";
import "@/lib/styles/globals.css";

// The <html> document shared by the root layouts ([locale], (campaigns)/plugins) and the global 404.
// Each root layout passes its own locale, so no page reads request headers for it and
// public pages can be prerendered.

// Self-hosted latin subsets (from Google Fonts). next/font/google crashed the
// Vercel build when Google served font URLs without a file extension.
// Outfit, Geist, Geist Mono, Inter and Roboto Mono are variable fonts. The range
// declared here is what the browser will actually interpolate: Outfit is asked for
// 100–900 so the intro's 300 is a real instance, not a clamped 400.
const outfit = localFont({
  src: "../fonts/outfit.woff2",
  weight: "100 900",
  variable: "--font-outfit",
  display: "swap",
});

// Body font.
const geist = localFont({
  src: "../fonts/geist.woff2",
  weight: "100 900",
  variable: "--font-geist",
  display: "swap",
});

// Accent font. Used by the first-paint IntroPreloader tagline, so it is
// preloaded to avoid a fallback-font swap mid-animation.
const geistMono = localFont({
  src: "../fonts/geist-mono.woff2",
  weight: "100 900",
  variable: "--font-geist-mono",
  display: "swap",
});

const inter = localFont({
  src: "../fonts/inter.woff2",
  weight: "400 700",
  variable: "--font-inter",
  display: "swap",
  // Only a few routes use this family; don't preload it on every page.
  preload: false,
});

// Evidence blocks in the SQA report; not preloaded elsewhere.
const robotoMono = localFont({
  src: "../fonts/roboto-mono.woff2",
  weight: "400 700",
  variable: "--font-sqa-mono",
  display: "swap",
  preload: false,
});

const poppins = localFont({
  src: [
    { path: "../fonts/poppins-normal-400.woff2", weight: "400", style: "normal" },
    { path: "../fonts/poppins-normal-500.woff2", weight: "500", style: "normal" },
    { path: "../fonts/poppins-normal-600.woff2", weight: "600", style: "normal" },
    { path: "../fonts/poppins-normal-700.woff2", weight: "700", style: "normal" },
    { path: "../fonts/poppins-italic-400.woff2", weight: "400", style: "italic" },
    { path: "../fonts/poppins-italic-500.woff2", weight: "500", style: "italic" },
    { path: "../fonts/poppins-italic-600.woff2", weight: "600", style: "italic" },
    { path: "../fonts/poppins-italic-700.woff2", weight: "700", style: "italic" },
  ],
  variable: "--font-poppins",
  display: "swap",
  // Only a few routes use this family; don't preload it on every page.
  preload: false,
});

export const rootMetadata: Metadata = {
  metadataBase: new URL("https://www.navegaid.com"),
  title: {
    default: "NAVEGaid",
    template: "%s | NAVEGaid",
  },
  description:
    "NAVEGaid makes Shopify stores AI-ready, then looks after them with AI Ops: monthly AI care for your store.",
  keywords: [
    "Shopify Plus",
    "E-commerce",
    "Shopify Partner",
    "Web Development",
  ],
  authors: [{ name: "NAVEGaid" }],
  creator: "NAVEGaid",
  publisher: "NAVEGaid",
  openGraph: {
    type: "website",
    siteName: "NAVEGaid",
    title: "NAVEGaid",
    description: "Shopify Partner & AI Automation Agency",
    images: [DEFAULT_OG_IMAGE],
  },
  // Title, description and image are left out so Next fills them from each
  // page's openGraph; set here, every page's X card read "NAVEGaid".
  twitter: {
    card: "summary_large_image",
  },
  icons: {
    icon: [
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: "/favicon.ico",
  },
  manifest: "/site.webmanifest",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default function RootDocument({
  locale,
  children,
}: {
  locale: string;
  children: React.ReactNode;
}) {
  // The <html> element is the only thing that can declare the document language,
  // and it has to be accurate per locale: 23 audited pages were served with
  // lang="en" while their content was German.
  return (
    <html
      lang={locale}
      className={`${outfit.variable} ${geist.variable} ${geistMono.variable} ${poppins.variable} ${inter.variable} ${robotoMono.variable}`}
      // Tells Next.js to switch off globals.css's smooth scrolling during route changes.
      data-scroll-behavior="smooth"
    >
      <head>
        {/* DNS only: neither is contacted while the page loads. */}
        <link rel="dns-prefetch" href="https://www.googletagmanager.com" />
        <link rel="dns-prefetch" href="https://calendar.app.google" />
        <link
          rel="image_src"
          href={`https://www.navegaid.com${DEFAULT_OG_IMAGE.url}`}
        />
      </head>
      <body className="font-geist antialiased bg-bgDark text-white">
        {/* Inline scripts live at the top of <body>, not <head>: extensions
            (e.g. inspectors) inject their own <script> into <head> before
            hydration, and React matched it against ours, logging a hydration
            mismatch. Both still run during parse, before React hydrates, and
            Google reads JSON-LD anywhere on the page. */}
        {/* Browser extensions (Detailed SEO, Google Translate, Grammarly…)
            move or remove nodes React owns. On the next client navigation
            React's removeChild/insertBefore then throws NotFoundError and the
            whole root falls into global-error. Tolerate the mismatch instead.
            See facebook/react#11538. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var p=Node.prototype,r=p.removeChild,i=p.insertBefore;p.removeChild=function(c){if(c.parentNode!==this){if(c.parentNode)r.call(c.parentNode,c);return c}return r.apply(this,arguments)};p.insertBefore=function(n,b){if(b&&b.parentNode!==this)return i.call(this,n,null);return i.apply(this,arguments)}})();`,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "Organization",
                  "@id": "https://www.navegaid.com/#organization",
                  name: "NAVEGaid",
                  legalName: "NAVEGAID LTD",
                  alternateName: "Navegaid",
                  url: "https://www.navegaid.com/",
                  logo: {
                    "@type": "ImageObject",
                    url: "https://www.navegaid.com/android-chrome-512x512.png",
                    width: 512,
                    height: 512,
                    caption: "NAVEGaid logo",
                  },
                  image: [
                    {
                      "@type": "ImageObject",
                      url: "https://www.navegaid.com/navegaid-shopify-plus-team-meeting.jpg",
                      width: 5707,
                      height: 3805,
                      caption: "NAVEGaid team meeting",
                    },
                  ],
                  // Official profiles, so Google and AI search tools tie them to one company.
                  // Same links as the footer, plus the Shopify App Store developer page
                  // (Google's AI Overview for "navegaid" already cites it).
                  sameAs: [
                    "https://www.linkedin.com/company/navegaid/",
                    "https://www.instagram.com/navegaid/",
                    "https://www.youtube.com/@navegaid_com",
                    "https://www.trustpilot.com/review/navegaid.com",
                    "https://www.indeed.com/cmp/Navegaid",
                    "https://apps.shopify.com/partners/henry-dang2",
                  ],
                  description:
                    locale === "de"
                      ? "NAVEGaid ist ein Shopify-Partner und eine Agentur für KI-Automatisierung, gegründet 2023. Wir bauen und migrieren Shopify-Shops, sorgen mit SEO und KI-Suche für Wachstum und übernehmen Routinearbeit mit AI Ops."
                      : "NAVEGaid is a Shopify Partner and AI automation agency founded in 2023. We make Shopify stores AI-ready, then look after them with AI Ops, our monthly AI care. We also build and migrate Shopify stores.",
                  foundingDate: "2023",
                  // Same address as the footer and the legal notice, so name, address and
                  // contact details match everywhere the company is described.
                  address: {
                    "@type": "PostalAddress",
                    streetAddress: "3 Polyviou Dimitrakopoulou, ANELLI COURT, 2nd floor, Flat/Office 201",
                    postalCode: "1090",
                    addressLocality: "Nicosia",
                    addressCountry: "CY",
                  },
                  founder: {
                    "@type": "Person",
                    name: "Henry",
                    jobTitle: "CEO & Founder",
                    sameAs: "https://www.linkedin.com/in/henrydang91/",
                  },
                  slogan:
                    locale === "de"
                      ? "Our Expertise, Your Direction."
                      : "Our Expertise, Your Direction.",
                  areaServed:
                    locale === "de"
                      ? [
                          { "@type": "Country", name: "Deutschland" },
                          { "@type": "Country", name: "Österreich" },
                          { "@type": "Country", name: "Schweiz" },
                          "Worldwide",
                        ]
                      : "Worldwide",
                  knowsAbout: [
                    "AI Ops",
                    "AI-Readiness Audits",
                    "Business Automation",
                    "Shopify Development",
                    "Ecommerce Development",
                    "Conversion Optimization",
                    "Website Development",
                    "Digital Product Development",
                  ],
                  makesOffer: [
                    {
                      "@type": "Offer",
                      itemOffered: {
                        "@type": "Service",
                        name:
                          locale === "de"
                            ? "AI Ops: AI Automation for Shopify Stores"
                            : "AI Ops: Monthly AI Care for Shopify Stores",
                      },
                    },
                    {
                      "@type": "Offer",
                      itemOffered: {
                        "@type": "Service",
                        name: "Shopify Plus Development",
                      },
                    },
                    {
                      "@type": "Offer",
                      itemOffered: {
                        "@type": "Service",
                        name: "Ecommerce Development",
                      },
                    },
                    {
                      "@type": "Offer",
                      itemOffered: {
                        "@type": "Service",
                        name: "Automation Systems",
                      },
                    },
                    {
                      "@type": "Offer",
                      itemOffered: {
                        "@type": "Service",
                        name: "Website Development",
                      },
                    },
                  ],
                  contactPoint: {
                    "@type": "ContactPoint",
                    contactType: "customer service",
                    email: "hello@navegaid.com",
                    url: `https://www.navegaid.com/${locale}/contact`,
                    availableLanguage: locale === "de" ? ["de", "en"] : ["English", "German"],
                  },
                  // No aggregateRating: Google ignores self-published ratings on Organization,
                  // and ratings without the reviews listed on the page break its review guidelines.
                },
                {
                  "@type": "WebSite",
                  "@id": "https://www.navegaid.com/#website",
                  url: "https://www.navegaid.com/",
                  name: "NAVEGaid",
                  description:
                    "We build digital systems and AI tools that help people create, grow and run an online business with confidence.",
                  inLanguage: ["en", "de"],
                  publisher: {
                    "@id": "https://www.navegaid.com/#organization",
                  },
                  // Main pages in the visitor's language; the home @id matches the WebPage
                  // block on the home page, so both describe one entity.
                  hasPart: [
                    ["", "WebPage", "Homepage", "Startseite"],
                    ["/testimonials", "WebPage", "Testimonials", "Referenzen"],
                    ["/about", "AboutPage", "About Us", "Über uns"],
                    ["/contact", "ContactPage", "Contact Us", "Kontakt"],
                    ["/blog", "WebPage", "Blog", "Blog"],
                    ["/pricing", "WebPage", "Pricing", "Preise"],
                  ].map(([path, type, en, de]) => ({
                    "@type": type,
                    "@id": `https://www.navegaid.com/${locale}${path}#webpage`,
                    name: locale === "de" ? de : en,
                    url: `https://www.navegaid.com/${locale}${path}`,
                    inLanguage: locale,
                  })),
                },
              ],
            }),
          }}
        />
        <DocumentLanguage />
        <Analytics />
        {children}
      </body>
    </html>
  );
}

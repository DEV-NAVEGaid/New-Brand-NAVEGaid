import type { Metadata } from "next";
import localFont from "next/font/local";
import { getLocale } from "next-intl/server";
import { DEFAULT_OG_IMAGE } from "@/lib/constants";
import Analytics from "./_components/Analytics";
import DocumentLanguage from "./_components/DocumentLanguage";
import "@/lib/styles/globals.css";

// Self-hosted latin subsets (from Google Fonts). next/font/google crashed the
// Vercel build when Google served font URLs without a file extension.
// Outfit, Geist, Geist Mono, Inter and Roboto Mono are variable fonts. The range
// declared here is what the browser will actually interpolate: Outfit is asked for
// 100–900 so the intro's 300 is a real instance, not a clamped 400.
const outfit = localFont({
  src: "./fonts/outfit.woff2",
  weight: "100 900",
  variable: "--font-outfit",
  display: "swap",
});

// Body font.
const geist = localFont({
  src: "./fonts/geist.woff2",
  weight: "100 900",
  variable: "--font-geist",
  display: "swap",
});

// Accent font. Used by the first-paint IntroPreloader tagline, so it is
// preloaded to avoid a fallback-font swap mid-animation.
const geistMono = localFont({
  src: "./fonts/geist-mono.woff2",
  weight: "100 900",
  variable: "--font-geist-mono",
  display: "swap",
});

const inter = localFont({
  src: "./fonts/inter.woff2",
  weight: "400 700",
  variable: "--font-inter",
  display: "swap",
  // Only a few routes use this family; don't preload it on every page.
  preload: false,
});

// Evidence blocks in the SQA report; not preloaded elsewhere.
const robotoMono = localFont({
  src: "./fonts/roboto-mono.woff2",
  weight: "400 700",
  variable: "--font-sqa-mono",
  display: "swap",
  preload: false,
});

const poppins = localFont({
  src: [
    { path: "./fonts/poppins-normal-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/poppins-normal-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/poppins-normal-600.woff2", weight: "600", style: "normal" },
    { path: "./fonts/poppins-normal-700.woff2", weight: "700", style: "normal" },
    { path: "./fonts/poppins-italic-400.woff2", weight: "400", style: "italic" },
    { path: "./fonts/poppins-italic-500.woff2", weight: "500", style: "italic" },
    { path: "./fonts/poppins-italic-600.woff2", weight: "600", style: "italic" },
    { path: "./fonts/poppins-italic-700.woff2", weight: "700", style: "italic" },
  ],
  variable: "--font-poppins",
  display: "swap",
  // Only a few routes use this family; don't preload it on every page.
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.navegaid.com"),
  title: {
    default: "NAVEGaid",
    template: "%s | NAVEGaid",
  },
  description:
    "Expert Shopify Plus development agency specializing in e-commerce solutions, custom themes, and scalable online stores.",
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
    description: "Expert Shopify Plus development agency",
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

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The <html> element is the only thing that can declare the document language,
  // and it has to be accurate per locale: 23 audited pages were served with
  // lang="en" while their content was German.
  const locale = await getLocale();

  return (
    <html
      lang={locale}
      className={`${outfit.variable} ${geist.variable} ${geistMono.variable} ${poppins.variable} ${inter.variable} ${robotoMono.variable}`}
      // Tells Next.js to switch off globals.css's smooth scrolling during route changes.
      data-scroll-behavior="smooth"
    >
      <head>
        {/* Preconnect/DNS-prefetch for critical third parties — tiny TCP win */}
        <link rel="preconnect" href="https://www.googletagmanager.com" />
        <link rel="dns-prefetch" href="https://www.googletagmanager.com" />
        <link rel="preconnect" href="https://calendar.app.google" />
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
                      caption: "NAVEGaid Shopify Plus team meeting",
                    },
                  ],
                  // Official profiles, so Google and AI search tools tie them to one company.
                  // Same links as the footer.
                  sameAs: [
                    "https://www.linkedin.com/company/navegaid/",
                    "https://www.instagram.com/navegaid/",
                    "https://www.youtube.com/@navegaid_com",
                    "https://www.trustpilot.com/review/navegaid.com",
                    "https://www.indeed.com/cmp/Navegaid",
                  ],
                  description:
                    "NAVEGaid is a Premium Development Team & Shopify Plus Partner building high-converting websites, ecommerce systems, automation, and AI-driven digital products for small businesses, entrepreneurs, and growing brands.",
                  foundingDate: "2023",
                  founder: {
                    "@type": "Person",
                    name: "Henry",
                    jobTitle: "CEO & Founder",
                    sameAs: "https://www.linkedin.com/in/henrydang91/",
                  },
                  slogan:
                    "Websites and Ecommerce That Help Businesses Grow",
                  areaServed: "Worldwide",
                  knowsAbout: [
                    "Website Development",
                    "Ecommerce Development",
                    "Shopify Plus Development",
                    "Conversion Optimization",
                    "Business Automation",
                    "AI Driven Tools",
                    "Digital Product Development",
                  ],
                  makesOffer: [
                    {
                      "@type": "Offer",
                      itemOffered: {
                        "@type": "Service",
                        name: "Website Development",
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
                        name: "Shopify Plus Development",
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
                        name: "AI Powered Business Tools",
                      },
                    },
                  ],
                  contactPoint: {
                    "@type": "ContactPoint",
                    contactType: "customer service",
                    email: "hello@navegaid.com",
                    url: `https://www.navegaid.com/${locale}/contact`,
                    availableLanguage: ["English", "German"],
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
                    "We help small and medium businesses transform ideas, skills, and expertise into scalable digital products through smart websites, ecommerce systems, automation, and AI-driven solutions.",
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

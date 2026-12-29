import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { THEMES_LAUNCHED } from "./src/lib/themes/launch";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // Render title, canonical, hreflang and robots in <head> for every request.
  // By default Next streams them into <body> for Googlebot (and AI crawlers),
  // expecting rendering to move them up; it doesn't, and Google ignores a
  // canonical outside <head> (Search Console: "User-declared canonical: None").
  htmlLimitedBots: /.*/,
  poweredByHeader: false,
  // Campaign pages skip the middleware, which sets this header everywhere else.
  // /plugins/metaflow is noindex and deliberately left out.
  async headers() {
    return [
      // Baseline for every page (campaign pages included, they skip the proxy).
      // The Shopify-embedded app is left out: admin.shopify.com must frame it,
      // and the proxy gives it a per-shop frame-ancestors instead.
      {
        source: "/:path((?!(?:en|de)/apps/shopify-qa-scanner/app(?:/|$)).*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
        ],
      },
      {
        source: "/plugins/productspin-ai",
        headers: [{ key: "X-Robots-Tag", value: "index, follow" }],
      },
      // public/ media is served directly (see images below); Vercel's default is
      // max-age=0, which revalidates every image on every view. Names are not
      // hashed, so give a changed file a new name to skip the 30-day cache.
      {
        source: "/:path*.:ext(webp|avif|png|jpg|jpeg|gif|svg|ico|mp4|webm)",
        headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" }],
      },
      // Outreach preview sites (src/app/p/[token]): framed by the admin for review, and never cached publicly, so a
      // take-down or an expired link closes within a minute (their photo would match the rule above). Last, so
      // these win over the rules above for the same header.
      {
        source: "/p/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Cache-Control", value: "private, max-age=60" },
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, noimageindex" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      // The *.vercel.app copies of the site stay out of search results.
      {
        source: "/:path*",
        has: [{ type: "host", value: ".*\\.vercel\\.app" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/:locale(en|de)/apps/store-audit",
        destination: "/:locale/apps/shopify-qa-scanner",
        permanent: true,
      },
      // Unprefixed targets: the proxy adds /en or /de by the visitor's country.
      {
        source: "/store-audit",
        destination: "/apps/shopify-qa-scanner",
        permanent: true,
      },
      {
        source: "/shopify-qa-scanner",
        destination: "/apps/shopify-qa-scanner",
        permanent: true,
      },
      // Theme pages that were live on the old site have nothing to show before the launch.
      ...(THEMES_LAUNCHED ? [] : ["fluid-beauty", "category/luxury-beauty"]).map((path) => ({
        source: `/:locale(en|de)/our-shopify-themes/${path}`,
        destination: "/:locale/our-shopify-themes",
        statusCode: 301 as const,
      })),
      {
        source: "/metaflow",
        destination: "/plugins/metaflow",
        permanent: true,
      },
      {
        source: "/plugins/prodspin",
        destination: "/plugins/productspin-ai",
        permanent: true,
      },
      // English lives at the unprefixed address, German at /de/plugins/productspin-ai.
      {
        source: "/en/plugins/productspin-ai",
        destination: "/plugins/productspin-ai",
        permanent: true,
      },
      {
        source: "/:locale(en|de)/prodspin/:path*",
        destination: "/:locale/productspin-ai/:path*",
        permanent: true,
      },
      {
        source: "/product-optimizer",
        destination: "/apps/product-optimizer",
        permanent: true,
      },
      {
        source: "/:locale(en|de)/product-optimizer",
        destination: "/:locale/apps/product-optimizer",
        permanent: true,
      },
      // The standalone How It Works page was retired; the home page carries that section.
      {
        source: "/:locale(en|de)/how-it-works",
        destination: "/:locale",
        permanent: true,
      },
      {
        source: "/how-it-works",
        destination: "/",
        permanent: true,
      },
      // The social preview image under its old name; shared links still point at it.
      {
        source: "/navegaid-shopify-plus-team-og.jpg",
        destination: "/navegaid-team-og.jpg",
        permanent: true,
      },
      // Pages from the old static site. Google still shows them (and they still
      // earn clicks), but they 404ed, wasting the links that point at them.
      // The middleware matcher skips dotted paths, so these must live here.
      ...[
        ["/index.html", "/"],
        ["/how-it-works.html", "/"],
        ["/pricing.html", "/pricing"],
        ["/testimonials.html", "/testimonials"],
        ["/contact.html", "/contact"],
        ["/career.html", "/about"],
        ["/legal-notice.html", "/legal"],
        ["/privacy-policy.html", "/privacy"],
        ["/terms-and-conditions.html", "/terms"],
      ].map(([source, destination]) => ({ source, destination, permanent: true })),
      // Images converted to WebP. Google Images and old shares still request the
      // original URLs (they were listed in sitemap-images.xml).
      ...[
        "/Pictures/navegaid-ecommerce-consultation-team.jpg",
        "/Pictures/navegaid-ecommerce-experts-team.jpg",
        "/Pictures/navegaid-ecommerce-web-development-team.jpg",
        "/Pictures/navegaid-shopify-partner-team-photo.jpg",
        "/Pictures/navegaid-shopify-plus-experts.jpg",
        "/Pictures/navegaid-web-development-team-photo.jpg",
        "/Pictures/team-photos/navegaid-ceo-founder-henry-profile.jpg",
        "/Pictures/team-photos/navegaid-client-success-manager-sofiyah.jpg",
        "/Pictures/team-photos/navegaid-developer-anindya-profile.jpg",
        "/Pictures/team-photos/navegaid-developer-auzan-profile.jpg",
        "/Pictures/team-photos/navegaid-marketing-specialist-serena.jpg",
        "/Pictures/team-photos/navegaid-project-app-manager-meidian.jpg",
        "/Pictures/team-photos/navegaid-ui-ux-designer-alfionina.jpg",
        "/stats-picture/navegaid-client-retention-rate-stat.jpg",
        "/stats-picture/navegaid-client-satisfaction-score-stat.jpg",
        "/stats-picture/navegaid-ecommerce-revenue-growth-stat.jpg",
        "/stats-picture/navegaid-ecommerce-stores-launched-stat.jpg",
        "/website-logo/house-of-geve-shopify-client-logo.png",
        "/website-logo/atelier-of-faith-ecommerce-client-logo.png",
        "/website-logo/hair-deux-ecommerce-client-logo.png",
        "/website-logo/mister-zeitarbeit-client-logo.jpeg",
        "/website-screenshots/aboutalexa-website-design.png",
        "/website-screenshots/atelier-of-faith-mobile-store-design.png",
        "/website-screenshots/galeri-labs-ecommerce-website-design.jpg",
        "/website-screenshots/hair-deux-mobile-ecommerce-design.png",
        "/website-screenshots/house-of-geve-shopify-store-design.jpg",
        "/website-screenshots/lieferbiene-mobile-ecommerce-design.png",
        "/website-screenshots/mister-zeitarbeit-website-design.png",
        "/website-screenshots/morgenfreude-mobile-ecommerce-design.png",
        "/website-screenshots/premlist-ecommerce-website-design.png",
        "/website-screenshots/sol-eyewear-mobile-store-design.png",
        "/desktop-web-screenshots-resized/aboutalexa-desktop-website-design.jpg",
        "/desktop-web-screenshots-resized/atelier-of-faith-desktop-store-design.png",
        "/desktop-web-screenshots-resized/galeri-labs-desktop-website-design-alt.png",
        "/desktop-web-screenshots-resized/hair-deux-desktop-ecommerce-design.png",
        "/desktop-web-screenshots-resized/house-of-geve-desktop-shopify-design.jpg",
        "/desktop-web-screenshots-resized/lieferbiene-desktop-ecommerce-design.png",
        "/desktop-web-screenshots-resized/mister-zeitarbeit-desktop-website-design-alt.png",
        "/desktop-web-screenshots-resized/morgenfreude-desktop-ecommerce-design.png",
        "/desktop-web-screenshots-resized/premlist-desktop-ecommerce-design.png",
        "/desktop-web-screenshots-resized/sol-eyewear-desktop-shopify-design.png",
        "/website-screenshot-for-testimonial-page/galeri-labs-ecommerce-case-study.png",
        "/website-screenshot-for-testimonial-page/sol-eyewear-ecommerce-case-study.jpg",
        "/article/ecommerce-conversion-optimization-tips.jpg",
        "/article/shopify-small-business-usa-2026.jpg",
        "/article/shopify-vs-wordpress-vs-wix-vs-webflow.jpg",
        "/article/shopify-website-cost-usa-2026.jpg",
        "/product-optimizer/feature-scan.png",
        "/product-optimizer/hero-clean.png",
        "/product-optimizer/hero-messy.png",
        "/product-optimizer/upload-desktop.png",
        "/product-optimizer/upload-tablet.png",
        "/product-optimizer/upload.png",
        "/website-logo/galeri-labs-ecommerce-client-logo.png",
        "/prodspin-pictures/ProdSpin-Static.png",
        "/prodspin-pictures/prodspin-logo.png",
        "/prodspin-pictures/shopify-black-icon.png",
        "/prodspin-pictures/anime-pass-ecommerce-client-logo.png",
        "/prodspin-pictures/distylled-ecommerce-client-logo.png",
        "/prodspin-pictures/morgenfreude-ecommerce-client-logo.png",
        "/prodspin-pictures/zyndicat-ecommerce-client-logo.png",
        "/prodspin-pictures/Blue%20Silk%20Tuxedo.png",
        "/prodspin-pictures/EWS%20Red%20and%20Gold%20Locomotive.png",
        "/prodspin-pictures/LED%20High%20Tops.jpg",
        "/prodspin-pictures/Olive%20Green%20Jacket.jpg",
        "/prodspin-pictures/Snowboard.jpg",
        "/metaflow-pictures/metaflow-shopify-plugin-logo.jpeg",
        "/website-logo/premlist-ecommerce-client-logo.avif",
      ].map((source) => ({
        source,
        destination: source.replace(/\.(png|jpe?g|avif)$/, ".webp"),
        permanent: true,
      })),
      // Feature art redrawn at 3x under new names (the 30-day image cache keys on the name).
      ...["compare", "flow", "seo", "variants"].flatMap((name) =>
        ["png", "webp"].map((ext) => ({
          source: `/product-optimizer/feature-${name}.${ext}`,
          destination: `/product-optimizer/feature-${name}-v2.webp`,
          permanent: true,
        })),
      ),
    ];
  },
  async rewrites() {
    return {
      // Runs after files and fixed routes, so /favicon.ico, /robots.txt, /.well-known/... still
      // resolve. Anything else with a dot in its first segment (/wp-login.php, /.env) skips the
      // proxy and would reach [locale] as a locale, where its 404 is prerendered and cached once
      // per URL. Point it at an unmatched path instead: same 404 page, rendered per request.
      afterFiles: [{ source: "/:first([^/]*\\.[^/]*)/:rest*", destination: "/en/:first/:rest*" }],
    };
  },
  // playwright-core 1.64 loads browsers.json through a computed path the file
  // tracer can't follow; without it every route that imports the scanner fails
  // to load on Vercel ("Failed to load external module playwright-…").
  outputFileTracingIncludes: {
    "/api/**/*": ["./node_modules/playwright-core/browsers.json"],
  },
  // Vercel Hobby allows 5K image transformations a month; past that /_next/image
  // returns 402 and next/image shows the alt text. The custom loader serves
  // pre-built WebP widths instead (npm run images:variants), so /_next/image is
  // never used. Sizes match RUNGS in scripts/image-variants.mjs, plus 1920.
  images: {
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    deviceSizes: [640, 828, 1200, 1920],
    imageSizes: [384],
  },
  experimental: {
    // src/app/global-not-found.tsx answers unmatched URLs; the app has two root layouts.
    globalNotFound: true,
    optimizePackageImports: [
      "lucide-react",
      "recharts",
      "react-hook-form",
      "@radix-ui/react-dialog",
      "@radix-ui/react-select",
    ],
  },
};

export default withNextIntl(nextConfig);

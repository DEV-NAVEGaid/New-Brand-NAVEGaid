export interface BlogAuthor {
  name: string;
  role?: string;
  roleDe?: string;
  /** Without one, the byline shows the author's initials. */
  avatar?: string;
  bio?: string;
  bioDe?: string;
}

export interface BlogPostMention {
  type: "Organization" | "SoftwareApplication" | "Thing";
  name: string;
  url?: string;
}

export interface BlogPostSeo {
  articleSection: string;
  keywords: string[];
  wordCount: number;
  about: string[];
  mentions?: BlogPostMention[];
}

export interface BlogPost {
  slug: string;
  titleKey: string;
  excerptKey: string;
  contentKey: string;
  categoryKey: string;
  coverImage?: string;
  author: BlogAuthor;
  publishedAt: string;
  /** Set when the content is materially revised; feeds dateModified and sitemap lastmod. */
  updatedAt?: string;
  readTime: number;
  featured: boolean;
  seo?: BlogPostSeo;
  /** Locales the post is translated into. Omit when it exists in every locale. */
  locales?: string[];
}

const authors: Record<string, BlogAuthor> = {
  henry: {
    name: "Henry",
    role: "CEO & Founder",
    roleDe: "CEO & Gründer",
    avatar: "/Pictures/team-photos/navegaid-ceo-founder-henry-profile.webp",
    bio: "Founder of NAVEGaid, a Shopify Partner and AI automation agency for growing brands. Henry leads the team that makes Shopify stores AI-ready and looks after them every month.",
    bioDe: "Gründer von NAVEGaid, Shopify-Partner und Agentur für KI-Automatisierung für wachsende Marken. Henry leitet das Team, das Shopify-Shops bereit für KI macht und sie jeden Monat betreut.",
  },
  alfionina: {
    name: "Alfionina",
    role: "UI/UX Designer",
    roleDe: "UI/UX-Designerin",
    avatar: "/Pictures/team-photos/navegaid-ui-ux-designer-alfionina.webp",
    bio: "UI/UX designer focused on creating intuitive, conversion-focused interfaces that balance clean design with fast performance.",
    bioDe: "Gestaltet bei NAVEGaid klare Oberflächen, die zum Kauf führen und gutes Design mit kurzen Ladezeiten verbinden.",
  },
  serena: {
    name: "Serena",
    role: "Marketing Specialist",
    roleDe: "Marketing-Spezialistin",
    avatar: "/Pictures/team-photos/navegaid-marketing-specialist-serena.webp",
    bio: "Covers ecommerce trends, conversion strategies, and platform insights to help growing brands sell more online.",
    bioDe: "Schreibt über Trends im E-Commerce, Conversion-Optimierung und die Wahl der richtigen Plattform für wachsende Marken.",
  },
  auzan: {
    name: "Auzan",
    role: "Developer",
    roleDe: "Entwickler",
    avatar: "/Pictures/team-photos/navegaid-developer-auzan-profile.webp",
    bio: "Full-stack developer at NAVEGaid, building fast, scalable ecommerce stores and web applications.",
    bioDe: "Entwickelt bei NAVEGaid schnelle, skalierbare Onlineshops und Webanwendungen, vom Frontend bis zum Backend.",
  },
  sofiyah: {
    name: "Sofi",
    role: "Client Success Manager",
    roleDe: "Client Success Managerin",
    avatar: "/Pictures/team-photos/navegaid-client-success-manager-sofiyah.webp",
    bio: "Client success manager at NAVEGaid, making sure every project delivers what was agreed and runs smoothly from kickoff to launch.",
    bioDe: "Sorgt bei NAVEGaid dafür, dass jedes Projekt wie vereinbart geliefert wird und vom Kick-off bis zum Launch reibungslos läuft.",
  },
  anindya: {
    name: "Anindya",
    role: "Developer",
    roleDe: "Entwicklerin",
    avatar: "/Pictures/team-photos/navegaid-developer-anindya-profile.webp",
    bio: "Developer at NAVEGaid specializing in Shopify integrations, custom themes, and performance optimization for online stores.",
    bioDe: "Arbeitet bei NAVEGaid mit Schwerpunkt auf Shopify-Integrationen, individuellen Themes und kurzen Ladezeiten für Onlineshops.",
  },
  meidian: {
    name: "Meidian",
    role: "Project Manager",
    roleDe: "Projektmanager",
    avatar: "/Pictures/team-photos/navegaid-project-app-manager-meidian.webp",
    bio: "Project manager at NAVEGaid, coordinating our technical team to ship ecommerce and web projects on time and on scope.",
    bioDe: "Koordiniert bei NAVEGaid das Technik-Team, damit E-Commerce- und Webprojekte pünktlich und im vereinbarten Umfang live gehen.",
  },
  michael: {
    name: "Michael Florentio",
    role: "Backend Developer",
    roleDe: "Backend-Entwicklung",
    avatar: "/Pictures/team-photos/navegaid-michael-florentio-profile.webp",
    bio: "Backend developer at NAVEGaid, working on the server side of web and ecommerce projects.",
    bioDe: "Bei NAVEGaid zuständig für die Backend-Entwicklung von Web- und E-Commerce-Projekten.",
  },
};

export const blogPosts: BlogPost[] = [
  {
    slug: "shopify-plus-partner-small-business-sales",
    titleKey: "shopify-plus-partner-small-business-sales.title",
    excerptKey: "shopify-plus-partner-small-business-sales.excerpt",
    contentKey: "shopify-plus-partner-small-business-sales.content",
    categoryKey: "shopify",
    coverImage: "/article/shopify-plus-partner-boost-sales.webp",
    author: authors.serena,
    publishedAt: "2026-03-30",
    updatedAt: "2026-12-29",
    readTime: 10,
    featured: true,
    seo: {
      articleSection: "E-commerce",
      keywords: [
        "Shopify Partner",
        "Shopify Development Agency",
        "E-commerce Optimization",
        "Conversion Rate Optimization",
        "Shopify Partner for small business",
      ],
      wordCount: 944,
      about: [
        "Shopify",
        "E-commerce Conversion Optimization",
        "Small Business Growth",
      ],
      mentions: [
        {
          type: "Organization",
          name: "NAVEGaid",
          url: "https://www.navegaid.com",
        },
      ],
    },
  },
  {
    slug: "best-platform-online-store-development",
    titleKey: "best-platform-online-store-development.title",
    excerptKey: "best-platform-online-store-development.excerpt",
    contentKey: "best-platform-online-store-development.content",
    categoryKey: "ecommerce",
    coverImage: "/article/shopify-vs-wordpress-vs-wix-vs-webflow.webp",
    author: authors.serena,
    publishedAt: "2026-03-30",
    updatedAt: "2026-12-29",
    readTime: 11,
    featured: false,
    seo: {
      articleSection: "E-commerce",
      keywords: [
        "Shopify vs WordPress",
        "Wix vs Webflow",
        "Best e-commerce platform 2026",
        "Online store development",
        "E-commerce comparison",
      ],
      wordCount: 1755,
      about: [
        "E-commerce Platforms",
        "Online Store Development",
        "Conversion Optimization",
      ],
      mentions: [
        { type: "SoftwareApplication", name: "Shopify" },
        { type: "SoftwareApplication", name: "WordPress" },
        { type: "SoftwareApplication", name: "Wix" },
        { type: "SoftwareApplication", name: "Webflow" },
        {
          type: "Organization",
          name: "NAVEGaid",
          url: "https://www.navegaid.com",
        },
      ],
    },
  },
  {
    slug: "ecommerce-conversion-optimization",
    titleKey: "ecommerce-conversion-optimization.title",
    excerptKey: "ecommerce-conversion-optimization.excerpt",
    contentKey: "ecommerce-conversion-optimization.content",
    categoryKey: "ecommerce",
    coverImage: "/article/ecommerce-conversion-optimization-tips.webp",
    author: authors.serena,
    publishedAt: "2026-03-30",
    updatedAt: "2026-12-29",
    readTime: 9,
    featured: false,
    seo: {
      articleSection: "E-commerce",
      keywords: [
        "E-commerce conversion optimization",
        "Increase online sales",
        "Website speed optimization",
        "Mobile-first design",
        "Checkout optimization",
        "Conversion rate improvement",
      ],
      wordCount: 1200,
      about: [
        "E-commerce Conversion Optimization",
        "User Experience",
        "Website Performance",
      ],
      mentions: [
        {
          type: "Organization",
          name: "NAVEGaid",
          url: "https://www.navegaid.com",
        },
        { type: "Thing", name: "Conversion Rate Optimization" },
        { type: "Thing", name: "Mobile Optimization" },
        { type: "Thing", name: "Checkout Optimization" },
      ],
    },
  },
  {
    slug: "ecommerce-website-not-generating-sales",
    titleKey: "ecommerce-website-not-generating-sales.title",
    excerptKey: "ecommerce-website-not-generating-sales.excerpt",
    contentKey: "ecommerce-website-not-generating-sales.content",
    categoryKey: "ecommerce",
    coverImage: "/article/ecommerce-website-no-sales-fix.webp",
    author: authors.serena,
    publishedAt: "2026-04-17",
    updatedAt: "2026-12-29",
    readTime: 12,
    featured: false,
    seo: {
      articleSection: "E-commerce",
      keywords: [
        "ecommerce website not generating sales",
        "ecommerce conversion optimization",
        "increase online store sales",
        "ecommerce UX improvement",
        "cart abandonment fix",
        "ecommerce website performance",
      ],
      wordCount: 1384,
      about: [
        "E-commerce Conversion Optimization",
        "Website User Experience",
        "Online Sales Growth",
      ],
      mentions: [
        {
          type: "Organization",
          name: "NAVEGaid",
          url: "https://www.navegaid.com",
        },
        { type: "Thing", name: "Conversion Rate Optimization" },
        { type: "Thing", name: "Website Performance" },
        { type: "Thing", name: "Checkout Optimization" },
      ],
    },
  },
  {
    slug: "generative-engine-optimization-geo-ecommerce-ai-search",
    titleKey: "generative-engine-optimization-geo-ecommerce-ai-search.title",
    excerptKey: "generative-engine-optimization-geo-ecommerce-ai-search.excerpt",
    contentKey: "generative-engine-optimization-geo-ecommerce-ai-search.content",
    categoryKey: "seo",
    coverImage: "/article/generative-engine-optimization-geo-ecommerce-ai-search.webp",
    author: authors.serena,
    publishedAt: "2026-04-17",
    updatedAt: "2026-12-29",
    readTime: 18,
    featured: false,
    seo: {
      articleSection: "SEO",
      keywords: [
        "Generative Engine Optimization",
        "GEO ecommerce",
        "AI search optimization",
        "AI product discovery",
        "SEO vs GEO",
        "ecommerce AI visibility",
      ],
      wordCount: 1741,
      about: [
        "Generative Engine Optimization",
        "AI-Driven Search",
        "E-commerce Visibility",
      ],
      mentions: [
        {
          type: "Organization",
          name: "NAVEGaid",
          url: "https://www.navegaid.com",
        },
        { type: "Thing", name: "Generative AI" },
        { type: "Thing", name: "Search Engine Optimization" },
        { type: "Thing", name: "Product Discovery" },
      ],
    },
  },
  {
    slug: "is-shopify-worth-it-small-business-usa-2026",
    titleKey: "is-shopify-worth-it-small-business-usa-2026.title",
    excerptKey: "is-shopify-worth-it-small-business-usa-2026.excerpt",
    contentKey: "is-shopify-worth-it-small-business-usa-2026.content",
    categoryKey: "shopify",
    coverImage: "/article/shopify-small-business-usa-2026.webp",
    author: authors.serena,
    publishedAt: "2026-05-05",
    updatedAt: "2026-12-29",
    readTime: 8,
    featured: false,
    seo: {
      articleSection: "E-commerce",
      keywords: [
        "Is Shopify worth it",
        "Shopify for small business",
        "Shopify USA 2026",
        "Shopify ecommerce platform",
        "Small business ecommerce",
      ],
      wordCount: 1403,
      about: [
        "Shopify",
        "Small Business E-commerce",
        "E-commerce Platforms",
      ],
      mentions: [
        { type: "SoftwareApplication", name: "Shopify" },
        {
          type: "Organization",
          name: "NAVEGaid",
          url: "https://www.navegaid.com",
        },
      ],
    },
  },
  {
    slug: "shopify-website-cost-usa-2026",
    titleKey: "shopify-website-cost-usa-2026.title",
    excerptKey: "shopify-website-cost-usa-2026.excerpt",
    contentKey: "shopify-website-cost-usa-2026.content",
    categoryKey: "shopify",
    coverImage: "/article/shopify-website-cost-usa-2026.webp",
    author: authors.serena,
    publishedAt: "2026-05-11",
    updatedAt: "2026-12-29",
    readTime: 11,
    featured: false,
    seo: {
      articleSection: "E-commerce",
      keywords: [
        "Shopify website cost USA",
        "Shopify pricing 2026",
        "How much does a Shopify website cost",
        "Shopify development cost",
        "Shopify store pricing guide",
      ],
      wordCount: 2262,
      about: [
        "Shopify",
        "E-commerce Website Pricing",
        "Shopify Development Costs",
      ],
      mentions: [
        { type: "SoftwareApplication", name: "Shopify" },
        {
          type: "Organization",
          name: "NAVEGaid",
          url: "https://www.navegaid.com",
        },
      ],
    },
  },
  {
    slug: "woocommerce-to-shopify-migration-seo",
    titleKey: "woocommerce-to-shopify-migration-seo.title",
    excerptKey: "woocommerce-to-shopify-migration-seo.excerpt",
    contentKey: "woocommerce-to-shopify-migration-seo.content",
    categoryKey: "seo",
    // Photo by Bench Accounting on Unsplash (Unsplash License).
    coverImage: "/article/woocommerce-to-shopify-migration-seo.webp",
    author: authors.michael,
    publishedAt: "2026-11-09",
    updatedAt: "2026-12-29",
    readTime: 12,
    featured: false,
    seo: {
      articleSection: "SEO",
      keywords: [
        "woocommerce to shopify migration",
        "migrate woocommerce to shopify without losing seo",
        "woocommerce to shopify redirects",
        "woocommerce to shopify checklist",
      ],
      wordCount: 2394,
      about: [
        "E-commerce Platform Migration",
        "Search Engine Optimization",
        "Generative Engine Optimization",
      ],
      mentions: [
        { type: "SoftwareApplication", name: "WooCommerce" },
        { type: "SoftwareApplication", name: "Shopify" },
        {
          type: "Organization",
          name: "NAVEGaid",
          url: "https://www.navegaid.com",
        },
      ],
    },
  },
  {
    slug: "seo-retainer-what-it-includes-and-costs",
    titleKey: "seo-retainer-what-it-includes-and-costs.title",
    excerptKey: "seo-retainer-what-it-includes-and-costs.excerpt",
    contentKey: "seo-retainer-what-it-includes-and-costs.content",
    categoryKey: "seo",
    // Photo by Luke Chesser on Unsplash (Unsplash License).
    coverImage: "/article/seo-retainer-what-it-includes-and-costs.webp",
    author: authors.auzan,
    publishedAt: "2026-11-20",
    updatedAt: "2026-12-29",
    readTime: 5,
    featured: false,
    seo: {
      articleSection: "SEO",
      keywords: [
        "seo retainer",
        "seo retainer services",
        "monthly seo retainer",
        "seo retainer vs project",
        "seo audit vs monthly seo retainer",
        "seo betreuung",
      ],
      wordCount: 1159,
      about: ["Search Engine Optimization", "SEO Services Pricing"],
      mentions: [
        { type: "SoftwareApplication", name: "Google Search Console" },
        {
          type: "Organization",
          name: "NAVEGaid",
          url: "https://www.navegaid.com",
        },
      ],
    },
  },
  {
    slug: "shopify-broken-links",
    titleKey: "shopify-broken-links.title",
    excerptKey: "shopify-broken-links.excerpt",
    contentKey: "shopify-broken-links.content",
    categoryKey: "shopify",
    // Photo by Clint Patterson on Unsplash (Unsplash License).
    coverImage: "/article/shopify-broken-links.webp",
    author: authors.auzan,
    publishedAt: "2026-11-30",
    readTime: 6,
    featured: false,
    seo: {
      articleSection: "Shopify",
      keywords: [
        "shopify broken links",
        "shopify broken link checker",
        "find broken links shopify",
        "fix broken links shopify",
        "shopify url redirect",
      ],
      wordCount: 1218,
      about: ["Shopify", "Broken links", "URL redirection"],
      mentions: [
        { type: "SoftwareApplication", name: "Shopify" },
        { type: "SoftwareApplication", name: "Google Search Console" },
        {
          type: "SoftwareApplication",
          name: "Shopify QA Scanner",
          url: "https://www.navegaid.com/en/apps/shopify-qa-scanner",
        },
      ],
    },
  },
  {
    slug: "shopify-404-errors",
    titleKey: "shopify-404-errors.title",
    excerptKey: "shopify-404-errors.excerpt",
    contentKey: "shopify-404-errors.content",
    categoryKey: "shopify",
    // Photo by Chuck Pang on Unsplash (Unsplash License).
    coverImage: "/article/shopify-404-errors.webp",
    author: authors.auzan,
    publishedAt: "2026-11-30",
    readTime: 6,
    featured: false,
    seo: {
      articleSection: "Shopify",
      keywords: [
        "shopify 404 errors",
        "shopify 404 page",
        "shopify page not found",
        "fix 404 shopify",
        "shopify url redirect",
      ],
      wordCount: 1137,
      about: ["Shopify", "HTTP 404", "URL redirection"],
      mentions: [
        { type: "SoftwareApplication", name: "Shopify" },
        { type: "SoftwareApplication", name: "Google Search Console" },
        {
          type: "SoftwareApplication",
          name: "Shopify QA Scanner",
          url: "https://www.navegaid.com/en/apps/shopify-qa-scanner",
        },
      ],
    },
  },
  {
    slug: "why-is-my-shopify-store-slow",
    titleKey: "why-is-my-shopify-store-slow.title",
    excerptKey: "why-is-my-shopify-store-slow.excerpt",
    contentKey: "why-is-my-shopify-store-slow.content",
    categoryKey: "shopify",
    // Photo by Aron Visuals on Unsplash (Unsplash License).
    coverImage: "/article/why-is-my-shopify-store-slow.webp",
    author: authors.auzan,
    publishedAt: "2026-11-30",
    readTime: 6,
    featured: false,
    seo: {
      articleSection: "Shopify",
      keywords: [
        "why is my shopify store slow",
        "shopify store slow",
        "shopify speed test",
        "shopify page speed",
        "speed up shopify store",
      ],
      wordCount: 1276,
      about: ["Shopify", "Website performance", "Core Web Vitals"],
      mentions: [
        { type: "SoftwareApplication", name: "Shopify" },
        { type: "SoftwareApplication", name: "Google PageSpeed Insights" },
        {
          type: "SoftwareApplication",
          name: "Shopify QA Scanner",
          url: "https://www.navegaid.com/en/apps/shopify-qa-scanner",
        },
      ],
    },
  },
];

export const categories = [
  "all",
  "ecommerce",
  "webDesign",
  "shopify",
  "digitalMarketing",
  "seo",
  "techInsights",
] as const;

export type BlogCategory = (typeof categories)[number];

export function getPostBySlug(slug: string): BlogPost | undefined {
  return blogPosts.find((post) => post.slug === slug);
}

/** Posts that have a translation in this locale. */
export function getPostsForLocale(locale: string): BlogPost[] {
  return blogPosts.filter((post) => !post.locales || post.locales.includes(locale));
}

export function getRelatedPosts(slug: string, locale: string, limit = 3): BlogPost[] {
  const posts = getPostsForLocale(locale);
  const current = getPostBySlug(slug);
  if (!current) return posts.slice(0, limit);

  return posts
    .filter(
      (post) =>
        post.slug !== slug && post.categoryKey === current.categoryKey
    )
    .concat(
      posts.filter(
        (post) =>
          post.slug !== slug && post.categoryKey !== current.categoryKey
      )
    )
    .slice(0, limit);
}

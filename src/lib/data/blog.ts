export interface BlogAuthor {
  name: string;
  role?: string;
  /** Without one, the byline shows the author's initials. */
  avatar?: string;
  bio?: string;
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
    avatar: "/Pictures/team-photos/navegaid-ceo-founder-henry-profile.webp",
    bio: "Founder of NAVEGaid with a passion for helping small businesses scale through smart e-commerce solutions and strategic digital growth.",
  },
  alfionina: {
    name: "Alfionina",
    role: "UI/UX Designer",
    avatar: "/Pictures/team-photos/navegaid-ui-ux-designer-alfionina.webp",
    bio: "UI/UX designer focused on creating intuitive, conversion-driven interfaces that balance aesthetics with performance.",
  },
  serena: {
    name: "Serena",
    role: "Marketing Specialist",
    avatar: "/Pictures/team-photos/navegaid-marketing-specialist-serena.webp",
    bio: "Marketing specialist at NAVEGaid, covering e-commerce trends, conversion strategies, and platform insights to help businesses grow online.",
  },
  auzan: {
    name: "Auzan",
    role: "Developer",
    avatar: "/Pictures/team-photos/navegaid-developer-auzan-profile.webp",
    bio: "Full-stack developer at NAVEGaid, building high-performance e-commerce stores and web applications with modern technologies.",
  },
  sofiyah: {
    name: "Sofiyah",
    role: "Client Success Manager",
    avatar: "/Pictures/team-photos/navegaid-client-success-manager-sofiyah.webp",
    bio: "Client success manager ensuring every NAVEGaid project delivers measurable results and a seamless experience from start to finish.",
  },
  anindya: {
    name: "Anindya",
    role: "Developer",
    avatar: "/Pictures/team-photos/navegaid-developer-anindya-profile.webp",
    bio: "Developer at NAVEGaid specializing in Shopify integrations, custom themes, and performance optimization for online stores.",
  },
  meidian: {
    name: "Meidian",
    role: "Project Manager",
    avatar: "/Pictures/team-photos/navegaid-project-app-manager-meidian.webp",
    bio: "Project manager at NAVEGaid, coordinating cross-functional teams to deliver e-commerce and web projects on time and on target.",
  },
  // ponytail: no role or bio until they are confirmed.
  michael: {
    name: "Michael Florentio",
    avatar: "/Pictures/team-photos/navegaid-michael-florentio-profile.webp",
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
    readTime: 10,
    featured: true,
    seo: {
      articleSection: "E-commerce",
      keywords: [
        "Shopify Plus Partner",
        "Shopify Development Agency",
        "E-commerce Optimization",
        "Conversion Rate Optimization",
        "Shopify Plus SMB",
      ],
      wordCount: 1200,
      about: [
        "Shopify Plus",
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
    updatedAt: "2026-09-30",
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
      wordCount: 1400,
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
      wordCount: 1500,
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
      wordCount: 1800,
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
      wordCount: 3200,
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
      wordCount: 1500,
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
    updatedAt: "2026-09-30",
    readTime: 9,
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
      wordCount: 1700,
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
      wordCount: 2400,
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

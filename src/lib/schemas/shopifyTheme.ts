import { z } from "zod";

// Shape of themes and their categories in Firestore (`shopify_themes`,
// `shopify_theme_categories`). Firestore itself is schemaless, so this file is the
// contract: the admin API validates every write with it and the public pages every read.

export const THEME_COLLECTION = "shopify_themes";
export const CATEGORY_COLLECTION = "shopify_theme_categories";

export const THEME_STATUSES = ["draft", "published"] as const;

// --- Building blocks ---

/** Every customer-facing text exists in both site languages. */
const localized = (max: number) =>
  z.object({
    en: z.string().trim().min(1, "English text is required").max(max),
    de: z.string().trim().min(1, "German text is required").max(max),
  });

/** URL-safe identifier used in links and filters, e.g. "luxury-beauty". */
const slug = z
  .string()
  .trim()
  .min(2)
  .max(60)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers and single dashes only");

const hexColor = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i, "Use a 6-digit hex colour, e.g. #1a2b3c");

/** Empty means "not ready yet"; the page then hides or disables the button. */
const optionalUrl = z.union([z.literal(""), z.url({ protocol: /^https$/ })]);

/**
 * A full-page screenshot, always served from this site: uploads come from
 * /api/theme-images/{file} (Firestore storage), seeded themes from files in /public.
 */
export const screenshotSchema = z.object({
  src: z
    .string()
    .regex(/^\/(?!\/)[\w\-./]+$/, "Upload the image, or use a path under /public"),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

/** An ordered list of short labels; order is kept as entered. */
const labelList = (maxItems: number, maxLength: number) =>
  z
    .array(z.string().trim().min(1).max(maxLength))
    .max(maxItems)
    .refine((items) => new Set(items.map((i) => i.toLowerCase())).size === items.length, "Remove the duplicate items");

const timestamps = { id: z.string(), createdAt: z.iso.datetime(), updatedAt: z.iso.datetime() };

// --- Category ---

/** Optional text in both languages; empty means "not written yet". */
const optionalLocalized = (max: number) =>
  z
    .object({ en: z.string().trim().max(max), de: z.string().trim().max(max) })
    .default({ en: "", de: "" });

export const themeCategoryInputSchema = z.object({
  /** Filter value in the catalog URL: ?category={slug} */
  slug,
  name: localized(40),
  /** Hidden categories keep their themes but drop out of the catalog filter and the homepage. */
  visible: z.boolean().default(true),
  /** Intro on the category landing page. */
  description: optionalLocalized(300),
  /** Search result title for the landing page; falls back to the name. */
  seoTitle: optionalLocalized(70),
});

export const themeCategorySchema = themeCategoryInputSchema.extend({
  /** Position of the chip in the catalog filter; set by drag and drop in the admin. */
  order: z.number().int().min(0),
  /** Slugs this category used before, so old filter links still land here. */
  previousSlugs: z.array(z.string()).default([]),
  /** Who saved it last: an admin email, or "admin" for the password login. */
  updatedBy: z.string().default(""),
  ...timestamps,
});

/** What the admin list shows: a category plus how many themes use it. */
export type AdminThemeCategory = z.infer<typeof themeCategorySchema> & {
  themeCount: number;
  publishedCount: number;
};

/** New category order from the admin list: every category ID, first to last. */
export const categoryOrderSchema = z.object({
  ids: z.array(z.string().regex(/^[A-Za-z0-9]{20}$/)).min(1).max(500),
});

// --- Theme ---

/** A selling point on the detail page: an image card with a short title and text. */
export const highlightSchema = z.object({
  image: screenshotSchema,
  title: localized(80),
  body: localized(300),
});

/** A titled group of features, e.g. "Merchandising". Labels are English, like the sidebar features. */
export const featureGroupSchema = z
  .object({
    name: z.string().trim().min(1, "Name the group").max(40),
    items: labelList(40, 60).refine((items) => items.length > 0, "Add at least one feature"),
    /** Items that are premium sections; they get a "Premium" badge. Each must be one of `items`. */
    premium: z.array(z.string()).max(40).default([]),
  })
  .refine((group) => group.premium.every((item) => group.items.includes(item)), {
    message: "Premium features must be in the group's list",
    path: ["premium"],
  });

/** What the admin form sends: every editable field. */
export const shopifyThemeInputSchema = z.object({
  /** URL segment: /our-shopify-themes/{slug}. "category" is taken by the category pages. */
  slug: slug.refine((value) => value !== "category", "This slug is reserved"),
  status: z.enum(THEME_STATUSES),

  name: z.string().trim().min(1).max(60),
  /** Rendered lighter after the name, e.g. "Beauty" */
  variant: z.string().trim().max(30),
  /** Slug of a theme category. The admin API also checks that it exists. */
  category: slug,
  description: localized(400),

  /** USD, whole dollars */
  price: z.number().int().min(0).max(10_000),
  buyUrl: optionalUrl,
  previewUrl: optionalUrl,

  /**
   * The ZIP the detail page offers for free download: the upload's id and how many parts it
   * was stored in. Null hides the button.
   */
  download: z
    .object({ id: z.uuid(), parts: z.number().int().min(1).max(100) })
    .nullable()
    .default(null),

  /** Capability chips on the catalog card, e.g. "35+ PAGES" */
  tags: labelList(10, 30),
  /** Industries the theme suits, shown on the detail page */
  keywords: labelList(12, 30),
  /** Feature rows on the detail page, in display order, e.g. "Shopify 2.0" */
  features: labelList(100, 40),

  /** One line under the theme name above the highlights, e.g. "Refined design. A shopping experience your customers love." */
  tagline: optionalLocalized(140),
  /** The theme's main selling points: up to three image cards above the feature list. Empty hides the section. */
  highlights: z.array(highlightSchema).max(3).default([]),
  /** The full feature list in groups, e.g. "Cart and checkout" → ["Quick buy", "Sticky cart"]. Empty hides the section. */
  featureGroups: z.array(featureGroupSchema).max(8).default([]),

  /** Catalog card colour scheme */
  /** Detail page colours, picked from the theme's own screenshots */
  colors: z.object({
    dark: hexColor,
    accent: hexColor,
    accentText: hexColor,
    surface: hexColor,
  }),
  /** Required: the catalog card shows these two side by side. */
  homeImage: screenshotSchema,
  productImage: screenshotSchema,
  /** Optional phone-width screenshot; the homepage showcase overlays it on the desktop one. */
  mobileImage: screenshotSchema.nullable().default(null),
  /** Extra screenshots for the detail page, in display order. */
  gallery: z.array(screenshotSchema).max(100).default([]),

  /** Release date, YYYY-MM-DD. Drives "Newest" and the period filter. */
  publishedAt: z.iso.date(),
});

/**
 * A stored theme as the app reads it (Firestore timestamps converted to ISO strings).
 * The extra fields are managed by the server, never sent by the form, so a save
 * can't overwrite counts or positions that changed meanwhile.
 */
export const shopifyThemeSchema = shopifyThemeInputSchema.extend({
  /** Detail page visits, counted automatically. Drives "Most Viewed". */
  views: z.number().int().min(0).default(0),
  /** Position in the admin's "Featured" order; drives the catalog's default sort. */
  order: z.number().int().min(0).default(0),
  /** Slugs this theme used before, so old links still land here. */
  previousSlugs: z.array(z.string()).default([]),
  /** Who saved it last: an admin email, or "admin" for the password login. */
  updatedBy: z.string().default(""),
  ...timestamps,
});

/** Bulk actions on the admin theme list. */
export const themeBulkSchema = z.object({
  ids: z.array(z.string().regex(/^[A-Za-z0-9]{20}$/)).min(1).max(500),
  action: z.enum(["publish", "draft", "delete"]),
});

/** A saved copy of a theme from before an edit, for the history list. */
export interface ThemeVersion {
  id: string;
  savedAt: string;
  savedBy: string;
  theme: ShopifyThemeInput;
}

export type ThemeScreenshot = z.infer<typeof screenshotSchema>;
export type ThemeHighlight = z.infer<typeof highlightSchema>;
export type ThemeFeatureGroup = z.infer<typeof featureGroupSchema>;
export type ThemeCategoryInput = z.infer<typeof themeCategoryInputSchema>;
export type ThemeCategory = z.infer<typeof themeCategorySchema>;
export type ShopifyThemeInput = z.infer<typeof shopifyThemeInputSchema>;
export type ShopifyTheme = z.infer<typeof shopifyThemeSchema>;

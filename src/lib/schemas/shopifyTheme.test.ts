import { describe, expect, it } from "vitest";
import { shopifyThemeInputSchema, themeCategoryInputSchema, type ShopifyThemeInput } from "./shopifyTheme";

const validTheme: ShopifyThemeInput = {
  slug: "fluid-beauty-1",
  status: "published",
  name: "NAVEGaid Fluid",
  variant: "Beauty",
  category: "luxury-beauty",
  description: {
    en: "Beauty theme for hair salons, beauty studios and independent clinics.",
    de: "Beauty-Theme für Friseursalons, Beauty-Studios und unabhängige Kliniken.",
  },
  price: 79,
  buyUrl: "https://www.etsy.com/listing/4582396473/luxury-beauty-shopify-theme-clean",
  previewUrl: "",
  download: null,
  tags: ["35+ PAGES", "CMS"],
  keywords: ["SKINCARE", "SPA"],
  features: ["Shopify 2.0", "GSAP interactions"],
  tagline: { en: "Refined design.", de: "Raffiniertes Design." },
  highlights: [
    {
      image: { src: "/api/theme-images/9d1e5c7a-2b3f-4a6e-8c0d-1f2e3a4b5c6d.webp", width: 1440, height: 1080 },
      title: { en: "Designed to impress", de: "Gestaltet, um zu beeindrucken" },
      body: { en: "Built for conversion.", de: "Gebaut für Conversion." },
    },
  ],
  featureGroups: [{ name: "Cart and checkout", items: ["Quick buy", "Sticky cart"], premium: ["Sticky cart"] }],
  colors: { dark: "#2b231e", accent: "#8a5a44", accentText: "#ffffff", surface: "#f5f0ea" },
  homeImage: { src: "/our-shopify-themes/home-beauty.jpg", width: 824, height: 4096 },
  productImage: {
    src: "/api/theme-images/3f0c9e2a-1b4d-4c8e-9a7f-2d6b1e5c8a90.png",
    width: 998,
    height: 4096,
  },
  mobileImage: null,
  gallery: [{ src: "/api/theme-images/9d1e5c7a-2b3f-4a6e-8c0d-1f2e3a4b5c6d.webp", width: 1440, height: 900 }],
  publishedAt: "2026-09-02",
};

const errorsFor = (overrides: Partial<ShopifyThemeInput>) => {
  const result = shopifyThemeInputSchema.safeParse({ ...validTheme, ...overrides });
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join("."));
};

describe("shopifyThemeInputSchema", () => {
  it("accepts a complete theme with /public and uploaded images", () => {
    expect(errorsFor({})).toEqual([]);
  });

  it("reads themes saved before highlights and feature groups existed", () => {
    const { tagline, highlights, featureGroups, ...older } = validTheme;
    void [tagline, highlights, featureGroups];
    const parsed = shopifyThemeInputSchema.parse(older);
    expect([parsed.tagline, parsed.highlights, parsed.featureGroups]).toEqual([{ en: "", de: "" }, [], []]);
  });

  it("reads themes saved before the ZIP download existed", () => {
    const { download, ...older } = validTheme;
    void download;
    expect(shopifyThemeInputSchema.parse(older).download).toBeNull();
  });

  it("limits highlights to three and needs features in every group", () => {
    expect(errorsFor({ highlights: Array(4).fill(validTheme.highlights[0]) })).toEqual(["highlights"]);
    expect(errorsFor({ featureGroups: [{ name: "Empty", items: [], premium: [] }] })).toEqual(["featureGroups.0.items"]);
  });

  it("only marks features from the same group as premium", () => {
    expect(errorsFor({ featureGroups: [{ name: "Cart", items: ["Quick buy"], premium: ["Mega menu"] }] })).toEqual(["featureGroups.0.premium"]);
  });

  it("reads feature groups saved before premium marks existed", () => {
    const parsed = shopifyThemeInputSchema.parse({ ...validTheme, featureGroups: [{ name: "Cart", items: ["Quick buy"] }] });
    expect(parsed.featureGroups[0].premium).toEqual([]);
  });

  it("requires both languages", () => {
    expect(errorsFor({ description: { en: "Only English", de: "" } })).toEqual(["description.de"]);
  });

  it("rejects slugs that would make messy URLs", () => {
    expect(errorsFor({ slug: "Fluid Beauty" })).toEqual(["slug"]);
    expect(errorsFor({ slug: "fluid--beauty" })).toEqual(["slug"]);
  });

  it("only allows https links, or empty while a link isn't ready", () => {
    expect(errorsFor({ buyUrl: "http://example.com" })).toEqual(["buyUrl"]);
    expect(errorsFor({ buyUrl: "" })).toEqual([]);
  });

  it("only accepts images served from this site", () => {
    for (const src of ["https://evil.example.com/a.jpg", "//evil.example.com/a.jpg", "javascript:alert(1)"]) {
      expect(errorsFor({ homeImage: { src, width: 1, height: 1 } })).toEqual(["homeImage.src"]);
    }
  });

  it("validates colours and the release date", () => {
    expect(errorsFor({ colors: { ...validTheme.colors, accent: "red" } })).toEqual(["colors.accent"]);
    expect(errorsFor({ publishedAt: "02/09/2026" })).toEqual(["publishedAt"]);
  });

  it("keeps features free-form and ordered, but without duplicates", () => {
    expect(errorsFor({ features: ["Mega menu", "Quick view", "Sticky cart"] })).toEqual([]);
    expect(errorsFor({ features: ["Quick view", "quick view"] })).toEqual(["features"]);
  });

  it("needs both required screenshots, while the gallery may be empty", () => {
    expect(errorsFor({ gallery: [] })).toEqual([]);
    expect(errorsFor({ homeImage: { src: "", width: 0, height: 0 } })).toEqual([
      "homeImage.src",
      "homeImage.width",
      "homeImage.height",
    ]);
  });
});

describe("themeCategoryInputSchema", () => {
  it("accepts a bilingual category with a URL-safe slug", () => {
    const result = themeCategoryInputSchema.safeParse({
      slug: "luxury-beauty",
      name: { en: "Luxury Beauty", de: "Luxus-Beauty" },
    });
    expect(result.success).toBe(true);
  });

  it("rejects camelCase slugs and a missing translation", () => {
    const result = themeCategoryInputSchema.safeParse({ slug: "luxuryBeauty", name: { en: "Luxury", de: "" } });
    expect(result.success ? [] : result.error.issues.map((i) => i.path.join("."))).toEqual(["slug", "name.de"]);
  });
});

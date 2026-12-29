import { describe, expect, it, vi } from "vitest";
import { THEMES_LAUNCHED } from "@/lib/themes/launch";
import { GET } from "./route";

vi.mock("@/lib/themes/store", () => ({
  getPublishedThemes: async () => [{ slug: "fluid-beauty", category: "luxury-beauty" }],
  getThemeCategories: async () => [{ slug: "luxury-beauty", visible: true }],
}));

describe("sitemap", () => {
  it("lists theme pages only once the themes are launched", async () => {
    const xml = await (await GET()).text();
    expect(xml).toContain("/en/pricing</loc>");
    // Before the launch these addresses redirect, and a sitemap must not list redirects.
    expect(xml.includes("/en/our-shopify-themes</loc>")).toBe(THEMES_LAUNCHED);
    expect(xml.includes("/our-shopify-themes/fluid-beauty")).toBe(THEMES_LAUNCHED);
    expect(xml.includes("/our-shopify-themes/category/luxury-beauty")).toBe(THEMES_LAUNCHED);
  });
});

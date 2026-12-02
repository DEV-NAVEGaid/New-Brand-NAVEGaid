import { describe, expect, it } from "vitest";
import { sdAvailability, sdPriceMismatch, seoThinDescription } from "./checks/storefront-products";
import { parsePageHtml } from "./html";
import { runChecks } from "./registry";
import { PUBLIC_BUDGET } from "./runner";
import { collectStorefrontProducts, detectPlatform, productJsonUrl } from "./storefront";
import type { AuditContext, FetchResponse, HttpFetcher, StorefrontProduct } from "./types";

const ORIGIN = "https://store.test";
const now = () => new Date("2026-10-30T12:00:00Z");
const words = (count: number) => Array.from({ length: count }, (_, index) => `word${index}`).join(" ");
const productPage = (handle: string, price: string, availability: string) => parsePageHtml({
  url: `${ORIGIN}/products/${handle}`, finalUrl: `${ORIGIN}/products/${handle}`, status: 200, contentType: "text/html", bytes: 1, redirectChain: [], depth: 1, kind: "product", fetchedAt: now().toISOString(),
  html: `<html><head><script type="application/ld+json">${JSON.stringify({ "@type": "Product", name: handle, offers: [{ "@type": "Offer", price, priceCurrency: "EUR", availability: `https://schema.org/${availability}` }] })}</script></head><body>${handle}</body></html>`,
});
const allow = { outcome: { fetched: true, allowsAll: true }, isAllowed: () => true, sitemaps: [] };

describe("Shopify product records", () => {
  it("reads the product JSON next to a product page, keeping its locale path", () => {
    expect(productJsonUrl(`${ORIGIN}/de/products/shoe?variant=1`)).toBe(`${ORIGIN}/de/products/shoe.js`);
    expect(productJsonUrl(`${ORIGIN}/collections/all`)).toBeNull();
  });

  it("calls a site Shopify only when a page or a product record carries its marks", () => {
    const plain = productPage("shoe", "60.00", "InStock");
    const marked = { ...plain, snapshot: { ...plain.snapshot, html: '<script>Shopify.shop = "demo.myshopify.com";</script>' } };
    expect(detectPlatform([], [])).toBeUndefined();
    expect(detectPlatform([plain], [{ pageUrl: plain.snapshot.finalUrl, status: "absent" }])).toBe("other");
    expect(detectPlatform([plain, marked], [])).toBe("shopify");
    expect(detectPlatform([plain], [{ pageUrl: plain.snapshot.finalUrl, status: "ok", available: true }])).toBe("shopify");
  });

  it("validates the record, treats other platforms as absent, and stops asking a store that rate-limits", async () => {
    const answers: Record<string, { status: number; body: string }> = {
      a: { status: 200, body: JSON.stringify({ available: true, description: "<p>Soft <b>wool</b> runner</p>", variants: [{ price: 6000 }, { price: 6000 }, { price: 6500 }] }) },
      b: { status: 200, body: "<html>not a product record</html>" },
      c: { status: 404, body: "" },
      d: { status: 429, body: "" },
    };
    const requested: string[] = [];
    const fetcher: HttpFetcher = {
      async fetchText(url): Promise<FetchResponse> {
        requested.push(url);
        const answer = answers[url.match(/products\/(\w+)\.js$/)![1]];
        return { url, status: answer.status, headers: {}, body: answer.body, bytes: answer.body.length, redirectChain: [] };
      },
      async probe() { return { status: 200, redirectChain: [] }; },
    };
    const pages = ["a", "b", "c", "d", "e"].map((handle) => productPage(handle, "60.00", "InStock"));
    const records = await collectStorefrontProducts({ pages, fetcher, robots: allow, origin: ORIGIN, now });
    expect(records.map((record) => record.status)).toEqual(["ok", "absent", "absent", "skipped", "skipped"]);
    expect(records[0]).toMatchObject({ available: true, variantPrices: [6000, 6500], descriptionText: "Soft wool runner" });
    expect(requested).toHaveLength(4);
  });

  it("compares schema price and stock with the store, and measures the product's own description", () => {
    const pages = [productPage("ok", "60.00", "InStock"), productPage("price", "55.00", "InStock"), productPage("stock", "60.00", "InStock"), productPage("thin", "60.00", "OutOfStock")];
    const record = (handle: string, data: Partial<StorefrontProduct>): StorefrontProduct =>
      ({ pageUrl: `${ORIGIN}/products/${handle}`, status: "ok", available: true, variantPrices: [6000], descriptionText: words(80), observedAt: now().toISOString(), ...data });
    const context = {
      target: ORIGIN, origin: ORIGIN, pages, skipped: [], sitemapUrls: [], linkProbes: [], assetProbes: [], renderEvidence: [], fieldMetrics: [], probesTruncated: false,
      capabilities: { fetcher: {} as HttpFetcher, now }, budget: PUBLIC_BUDGET,
      storefrontProducts: [record("ok", {}), record("price", {}), record("stock", { available: false }), record("thin", { descriptionText: words(12) })],
    } as AuditContext;
    const [price, stock, thin] = runChecks([sdPriceMismatch, sdAvailability, seoThinDescription], context);
    expect(price).toMatchObject({ status: "fail", counts: { inspected: 4, failed: 1 } });
    expect(price.findings[0].detail).toContain("lists 55.00");
    // "stock" claims InStock while nothing is for sale; "thin" claims OutOfStock while a variant is.
    expect(stock).toMatchObject({ status: "fail", counts: { inspected: 4, failed: 2 } });
    expect(thin).toMatchObject({ status: "fail", counts: { inspected: 4, failed: 1 } });
    expect(thin.findings[0].title).toBe("Product description has 12 words");
    // Another platform: no records, nothing to compare, nothing claimed.
    const elsewhere = runChecks([sdPriceMismatch, seoThinDescription], { ...context, storefrontProducts: [] });
    expect(elsewhere.map((result) => result.status)).toEqual(["not_applicable", "not_applicable"]);
  });
});

import { z } from "zod";
import type { RobotsRules } from "./crawl";
import { POLICY_BLOCKED_MESSAGE } from "./fetcher";
import { visibleText } from "./html";
import { isAuditInterruption } from "./interruption";
import { isReadOnlyAuditUrl } from "./targets";
import type { HttpFetcher, ParsedPage, StorefrontProduct, StorePlatform } from "./types";

/** Product pages whose record is read: a sample, like the pages themselves, at ~2 requests a second. */
export const MAX_STOREFRONT_PRODUCTS = 8;

// Store-controlled JSON: only the fields the checks read, validated before use.
const productSchema = z.object({
  available: z.boolean(),
  description: z.string().nullish(),
  variants: z.array(z.object({ price: z.number().int().nonnegative() })).min(1).max(250),
});

// Shopify writes these into every storefront page: its asset host, the `Shopify` global, the permanent domain.
const SHOPIFY_MARK = /cdn\.shopify\.com|Shopify\.(?:shop|theme|routes)|\.myshopify\.com/;

/** "other" only when pages were inspected and none shows a Shopify mark or product record; undefined when there is nothing to judge. */
export function detectPlatform(pages: readonly ParsedPage[], records: readonly StorefrontProduct[]): StorePlatform | undefined {
  if (pages.length === 0) return undefined;
  const marked = records.some((record) => record.status === "ok") || pages.some((page) => SHOPIFY_MARK.test(page.snapshot.html));
  return marked ? "shopify" : "other";
}

/** `/de/products/shoe?variant=1` → `/de/products/shoe.js`; null for anything that is not a product path. */
export function productJsonUrl(pageUrl: string): string | null {
  const url = new URL(pageUrl);
  if (!/\/products\/[^/]+\/?$/.test(url.pathname)) return null;
  return `${url.origin}${url.pathname.replace(/\/$/, "")}.js`;
}

export async function collectStorefrontProducts(args: {
  readonly pages: readonly ParsedPage[];
  readonly fetcher: HttpFetcher;
  readonly robots: RobotsRules;
  readonly origin: string;
  readonly now: () => Date;
}): Promise<StorefrontProduct[]> {
  const records: StorefrontProduct[] = [];
  const isAllowed = (url: string) => url.startsWith(`${args.origin}/`) && args.robots.isAllowed(url) && isReadOnlyAuditUrl(url);
  let throttled = false;
  for (const page of args.pages.filter((entry) => entry.snapshot.kind === "product").slice(0, MAX_STOREFRONT_PRODUCTS)) {
    const pageUrl = page.snapshot.finalUrl;
    const url = productJsonUrl(pageUrl);
    if (!url) continue;
    // A store that answered 429/430 is not asked again in this audit, as for link probes.
    if (throttled) { records.push({ pageUrl, status: "skipped", reason: "store rate-limited the scan" }); continue; }
    try {
      const response = await args.fetcher.fetchText(url, { maxBytes: 256 * 1024, isAllowed });
      if (response.status === 429 || response.status === 430) {
        throttled = true;
        records.push({ pageUrl, status: "skipped", reason: "store rate-limited the scan" });
        continue;
      }
      if (response.status === 404 || response.status === 410) { records.push({ pageUrl, status: "absent" }); continue; }
      if (response.status !== 200) { records.push({ pageUrl, status: "failed", reason: `HTTP ${response.status}` }); continue; }
      let json: unknown = null;
      try { json = JSON.parse(response.body); } catch { /* not JSON, so not Shopify's product record */ }
      const product = productSchema.safeParse(json);
      if (!product.success) { records.push({ pageUrl, status: "absent" }); continue; }
      records.push({
        pageUrl, status: "ok", available: product.data.available,
        variantPrices: [...new Set(product.data.variants.map((variant) => variant.price))],
        descriptionText: product.data.description ? visibleText(product.data.description) : "",
        observedAt: response.fetchedAt ?? args.now().toISOString(),
      });
    } catch (error) {
      if (isAuditInterruption(error)) throw error;
      const blocked = error instanceof Error && error.message === POLICY_BLOCKED_MESSAGE;
      records.push({ pageUrl, status: blocked ? "skipped" : "failed", reason: error instanceof Error ? error.message.slice(0, 120) : "request failed" });
    }
  }
  return records;
}

import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import de from "../../../messages/de.json";
import { ADDON_OPTIONS, CALCULATOR_CONFIG, WIX_TIERS } from "./pricing-wizard";
import { SEO_PLANS } from "./seoPackages";
import { readFileSync } from "node:fs";
import { PUBLIC_BUDGET } from "@/lib/audit/runner";
import { ANONYMOUS_SAMPLE_PRODUCTS } from "@/lib/product-optimizer/types";

// The pricing FAQ is hand-written copy that quotes calculator prices. These checks fail
// if a price in the copy stops matching what the calculator actually charges.
const { shopify, wordpress } = CALCULATOR_CONFIG;
const calculatorPrices = new Set([
  shopify.basePrice,
  wordpress.basePrice,
  shopify.additionalPagePrice,
  wordpress.additionalPagePrice,
  shopify.pluginPrice,
  wordpress.pluginPrice,
  ...shopify.productImportTiers.map((t) => t.price),
  ...wordpress.productImportTiers.map((t) => t.price),
  ...WIX_TIERS.map((t) => t.price),
  ...ADDON_OPTIONS.map((a) => a.price),
]);
/** AI Ops, per month. Not sold through the calculator. */
const AI_OPS_PRICE = 500;
const quotable = new Set([...calculatorPrices, AI_OPS_PRICE, ...SEO_PLANS.map((p) => p.price)]);
const lowestSeoEur = Math.min(...SEO_PLANS.map((p) => p.price));

// Only the FAQ needs to match: other sections (e.g. an English-only blog post) may differ per locale.
const answers = (messages: Pick<typeof en, "PricingFAQ">) => messages.PricingFAQ.items.map((i) => i.answer).join("\n");
const toNumber = (s: string) => Number(s.replace(/[.,]/g, ""));

describe("pricing FAQ copy", () => {
  it.each([
    ["en", answers(en), /€(\d+(?:,\d{3})*)/g],
    ["de", answers(de), /(\d+(?:\.\d{3})*)[  ]€/g],
  ] as const)("%s quotes only real calculator prices, and all of them", (_, text, pattern) => {
    const quoted = new Set([...text.matchAll(pattern)].map((m) => toNumber(m[1])));
    expect([...quoted].filter((n) => !quotable.has(n))).toEqual([]);
    expect([...calculatorPrices].filter((n) => !quoted.has(n))).toEqual([]);
  });

  it("quotes the lowest SEO package price", () => {
    expect(answers(en)).toContain(`€${lowestSeoEur}`);
    expect(answers(de)).toMatch(new RegExp(`${lowestSeoEur}[  ]€`));
  });
});

// The hero intros and the SEO cost answer are written to be quoted on their own, so they
// spell out prices. These checks fail if a price drifts from the calculator or the SEO plans.
describe("answer-first copy", () => {
  const basePrices = [shopify.basePrice, wordpress.basePrice, WIX_TIERS[0].price];
  const seoPrices = SEO_PLANS.map((p) => p.price);

  it("pricing hero quotes the real starting prices", () => {
    for (const price of basePrices) {
      expect(en.PricingHero.subtitle).toContain(`€${price}`);
      expect(de.PricingHero.subtitle).toMatch(new RegExp(`${price}\\s€`));
    }
  });

  it("home FAQ and llms.txt quote the real prices and tool limits", () => {
    const homeEn = en.HomeFAQ.items.map((i) => i.answer).join("\n");
    const homeDe = de.HomeFAQ.items.map((i) => i.answer).join("\n");
    const llms = readFileSync("public/llms.txt", "utf8");
    for (const price of basePrices) {
      expect(homeEn).toContain(`€${price}`);
      expect(homeDe).toMatch(new RegExp(`${price}\\s€`));
      expect(llms).toContain(`€${price}`);
    }
    for (const price of seoPrices) {
      expect(homeEn).toContain(`€${price}`);
      expect(homeDe).toMatch(new RegExp(`${price}\\s€`));
      expect(llms).toContain(`€${price}`);
    }
    for (const text of [homeEn, homeDe, llms]) {
      expect(text).toContain(`${PUBLIC_BUDGET.maxPages} `);
      expect(text).toContain(`${ANONYMOUS_SAMPLE_PRODUCTS} `);
    }
  });

  it("service pages and blog boxes quote only real prices", () => {
    const text = (m: typeof en | typeof de) => JSON.stringify([m.ServicePages, m.BlogPost.next]);
    const found = (m: typeof en | typeof de, pattern: RegExp) => [...text(m).matchAll(pattern)].map((x) => toNumber(x[1]));
    const eur = [found(en, /€(\d+(?:,\d{3})*)/g), found(de, /(\d+(?:\.\d{3})*)\s€/g)];
    for (const list of eur) expect(list.length).toBeGreaterThan(0);
    expect(eur.flat().filter((n) => !quotable.has(n))).toEqual([]);
  });

  it("SEO hero and cost answer quote every package price", () => {
    for (const price of seoPrices) {
      expect(en.SeoPackagePage.hero.subtitle).toContain(`€${price}`);
      expect(en.SeoPackagePage.faq.items[0].answer).toContain(`€${price}`);
      expect(de.SeoPackagePage.hero.subtitle).toMatch(new RegExp(`${price}\\s€`));
      expect(de.SeoPackagePage.faq.items[0].answer).toMatch(new RegExp(`${price}\\s€`));
    }
  });
});

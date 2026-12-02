import type { AuditContext, CheckDefinition, CheckOutcome, Finding, ParsedPage, StorefrontProduct } from "../types";
import { unknown } from "../registry";
import { stableKey } from "../stable-key";
import { collectOffers, isProductPage, productNodes, type OfferPrice } from "./structured-data";

/**
 * Checks that compare a product page with the store's own product record (Shopify's public
 * `/products/<handle>.js`): the structured data search engines read against what the store
 * actually sells at and has in stock. Pages without a record (other platforms) are not counted.
 */

const IN_STOCK = /(InStock|LimitedAvailability|PreOrder|PreSale|BackOrder|OnlineOnly|InStoreOnly)$/i;
const OUT_OF_STOCK = /(OutOfStock|SoldOut|Discontinued)$/i;
/** Fewer words than this is a thin product description: hardly enough to say what is sold. */
const THIN_DESCRIPTION_WORDS = 50;

const recordFor = (context: AuditContext, page: ParsedPage) =>
  context.storefrontProducts?.find((record) => record.pageUrl === page.snapshot.finalUrl && record.status !== "absent");
const hasRecords = (context: AuditContext) => (context.storefrontProducts ?? []).some((record) => record.status !== "absent");
const money = (cents: number) => (cents / 100).toFixed(2);

function offersOf(page: ParsedPage): OfferPrice[] {
  const offers: OfferPrice[] = [];
  for (const node of productNodes(page)) collectOffers(node.parsed, offers);
  return offers;
}

function finding(checkId: string, category: Finding["category"], severity: Finding["severity"], page: ParsedPage, record: StorefrontProduct, unit: string, title: string, detail: string): Finding {
  return {
    key: stableKey({ checkId, page: page.snapshot.url, unit }), checkId, class: "verified", category, severity, title, detail, fixTemplateId: checkId,
    evidence: [{ source: "fetch", url: page.snapshot.url, unit, detail, observedAt: record.observedAt ?? page.snapshot.fetchedAt }],
  };
}

/** Counts the sampled product pages that have a record; `judge` compares one page with its record. */
function compare(context: AuditContext, unit: string, relevant: (page: ParsedPage) => boolean,
  judge: (page: ParsedPage, record: StorefrontProduct) => Finding | null): CheckOutcome {
  let inspected = 0;
  let skipped = 0;
  let unresolved = 0;
  const findings: Finding[] = [];
  for (const page of context.pages.filter((entry) => isProductPage(entry) && relevant(entry))) {
    const record = recordFor(context, page);
    if (!record) continue;
    inspected += 1;
    if (record.status === "skipped") { skipped += 1; continue; }
    if (record.status === "failed") { unresolved += 1; continue; }
    const result = judge(page, record);
    if (result) findings.push(result);
  }
  if (inspected === 0) return unknown(unit, "no sampled product page had a product record to compare");
  return { status: findings.length ? "fail" : "pass", counts: { unit, inspected, failed: findings.length, skipped, unresolved }, findings };
}

export const sdPriceMismatch: CheckDefinition = {
  id: "sd.price.mismatch", category: "structured-data", class: "verified", severity: "major", weight: 2,
  tags: ["public"], requiredEvidence: ["fetch"], countUnit: "product page", ruleVersion: 4, fixTemplateId: "sd.price.mismatch",
  applicability: (context) => hasRecords(context) && context.pages.some((page) => isProductPage(page) && offersOf(page).some((offer) => offer.price !== null)),
  evaluate: (context) => compare(context, "product page", (page) => offersOf(page).some((offer) => offer.price !== null), (page, record) => {
    // Shopify reports prices in cents; a schema price is right when some variant sells at it.
    const prices = record.variantPrices ?? [];
    const wrong = offersOf(page).filter((offer) => offer.price !== null && !prices.some((cents) => Math.abs(cents - offer.price! * 100) < 1));
    if (!wrong.length) return null;
    const listed = [...new Set(wrong.map((offer) => offer.price!.toFixed(2)))].join(", ");
    return finding("sd.price.mismatch", "structured-data", "major", page, record, "offers.price", "Structured data price differs from the store's price",
      `The page's Product structured data lists ${listed}, but no variant of this product sells at that price (store prices: ${prices.slice(0, 6).map(money).join(", ")}). Search results can show the wrong price.`);
  }),
};

export const sdAvailability: CheckDefinition = {
  id: "sd.availability.mismatch", category: "structured-data", class: "verified", severity: "major", weight: 1,
  tags: ["public"], requiredEvidence: ["fetch"], countUnit: "product page", ruleVersion: 2, fixTemplateId: "sd.availability.mismatch",
  applicability: (context) => hasRecords(context) && context.pages.some((page) => isProductPage(page) && offersOf(page).some((offer) => offer.availability)),
  evaluate: (context) => compare(context, "product page", (page) => offersOf(page).some((offer) => offer.availability), (page, record) => {
    const stated = offersOf(page).flatMap((offer) => offer.availability ? [offer.availability] : []);
    const saysInStock = stated.some((value) => IN_STOCK.test(value));
    const saysSoldOut = stated.length > 0 && stated.every((value) => OUT_OF_STOCK.test(value));
    if (saysInStock && record.available === false) {
      return finding("sd.availability.mismatch", "structured-data", "major", page, record, "offers.availability", "Structured data says in stock; the store says sold out",
        "The page's Product structured data marks the product as available, but none of its variants can be bought. Search results can advertise a product shoppers cannot order.");
    }
    if (saysSoldOut && record.available === true) {
      return finding("sd.availability.mismatch", "structured-data", "major", page, record, "offers.availability", "Structured data says sold out; the store sells it",
        "The page's Product structured data marks every offer as unavailable, but the store has a variant for sale. Search results can hide a product that is in stock.");
    }
    return null;
  }),
};

export const seoThinDescription: CheckDefinition = {
  id: "seo.description.thin", category: "seo", class: "verified", severity: "minor", weight: 1,
  tags: ["public"], requiredEvidence: ["fetch"], countUnit: "product description", ruleVersion: 2, fixTemplateId: "seo.description.thin",
  applicability: (context) => hasRecords(context),
  evaluate: (context) => compare(context, "product description", () => true, (page, record) => {
    const words = (record.descriptionText ?? "").split(/\s+/).filter(Boolean).length;
    if (words >= THIN_DESCRIPTION_WORDS) return null;
    return finding("seo.description.thin", "seo", "minor", page, record, "description", `Product description has ${words} words`,
      `The product's own description (not the rest of the page) has ${words} words; under ${THIN_DESCRIPTION_WORDS} rarely answers what shoppers and search engines ask about a product.`);
  }),
};

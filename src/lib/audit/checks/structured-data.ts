import type { CheckDefinition, CheckOutcome, Finding, ParsedJsonLd, ParsedPage } from "../types";
import { unknown } from "../registry";
import { stableKey } from "../stable-key";

/**
 * Structured data checks.
 *
 * Deliberate separation: JSON syntax errors are facts; Google eligibility rules
 * are versioned requirements; recommended-but-optional fields are advisory. Only
 * the first two can fail a gate. Price and stock are compared with the store's own
 * product record in storefront-products.ts, not with other metadata on the page.
 */

export interface OfferPrice {
  readonly price: number | null;
  readonly currency: string | null;
  readonly availability: string | null;
}

export function collectOffers(node: unknown, out: OfferPrice[]): void {
  if (Array.isArray(node)) {
    for (const entry of node) collectOffers(entry, out);
    return;
  }
  if (node === null || typeof node !== "object") return;

  const record = node as Record<string, unknown>;
  const offers = record["offers"];
  if (offers !== undefined) {
    for (const offer of Array.isArray(offers) ? offers : [offers]) {
      if (offer === null || typeof offer !== "object") continue;
      const entry = offer as Record<string, unknown>;
      const rawPrice = entry["price"];
      const rawCurrency = entry["priceCurrency"];
      const rawAvailability = entry["availability"];
      const price =
        typeof rawPrice === "number"
          ? rawPrice
          : typeof rawPrice === "string"
            ? Number.parseFloat(rawPrice.replace(/[^\d.,-]/g, "").replace(",", "."))
            : null;
      out.push({
        price: price !== null && Number.isFinite(price) ? price : null,
        currency: typeof rawCurrency === "string" ? rawCurrency.toUpperCase() : null,
        availability: typeof rawAvailability === "string" ? rawAvailability : null,
      });
    }
  }

  for (const value of Object.values(record)) collectOffers(value, out);
}

export function productNodes(page: ParsedPage): ParsedJsonLd[] {
  return page.jsonLd.filter((node) => node.types.includes("Product"));
}

/** Every "product page" count uses the same pages: product templates, not a home page featuring one. */
export const isProductPage = (page: ParsedPage) => page.snapshot.kind === "product";

function structuredFinding(args: {
  checkId: string;
  severity: Finding["severity"];
  title: string;
  detail: string;
  page: ParsedPage;
  selector: string;
}): Finding {
  return {
    key: stableKey({ checkId: args.checkId, page: args.page.snapshot.url, unit: args.selector }),
    checkId: args.checkId,
    class: "verified",
    category: "structured-data",
    severity: args.severity,
    title: args.title,
    detail: args.detail,
    fixTemplateId: args.checkId,
    evidence: [
      {
        source: "fetch",
        url: args.page.snapshot.url,
        unit: args.selector,
        selector: args.selector,
        observedAt: args.page.snapshot.fetchedAt,
      },
    ],
  };
}

export const sdSyntaxInvalid: CheckDefinition = {
  id: "sd.syntax.invalid",
  category: "structured-data",
  class: "verified",
  severity: "major",
  weight: 2,
  tags: ["public"],
  requiredEvidence: ["fetch"],
  countUnit: "JSON-LD block",
  ruleVersion: 1,
  fixTemplateId: "sd.syntax.invalid",
  applicability: (context) => context.pages.some((page) => page.jsonLd.length > 0),
  evaluate: (context): CheckOutcome => {
    const blocks = context.pages.flatMap((page) => page.jsonLd.map((node) => ({ page, node })));
    if (blocks.length === 0) {
      return unknown("JSON-LD block", "no JSON-LD blocks were found on the inspected pages");
    }

    const findings: Finding[] = [];
    for (const { page, node } of blocks) {
      if (node.parseError === null) continue;
      findings.push({
        key: stableKey({ checkId: "sd.syntax.invalid", page: page.snapshot.url, unit: node.selector }),
        checkId: "sd.syntax.invalid",
        class: "verified",
        category: "structured-data",
        severity: "major",
      title: "Structured data is not valid JSON",
        detail: `This block cannot be parsed as JSON. Parser said: ${node.parseError}`,
        fixTemplateId: "sd.syntax.invalid",
        evidence: [
          {
            source: "fetch",
            url: page.snapshot.url,
            unit: node.selector,
            selector: node.selector,
            snippet: node.raw.slice(0, 300),
            observedAt: page.snapshot.fetchedAt,
          },
        ],
      });
    }

    return {
      status: findings.length > 0 ? "fail" : "pass",
      counts: { unit: "JSON-LD block", inspected: blocks.length, failed: findings.length, skipped: 0, unresolved: 0 },
      findings,
    };
  },
};

export const sdProductMissing: CheckDefinition = {
  id: "sd.product.missing",
  category: "structured-data",
  class: "verified",
  severity: "major",
  weight: 2,
  tags: ["public"],
  requiredEvidence: ["fetch"],
  countUnit: "product page",
  ruleVersion: 1,
  fixTemplateId: "sd.product.missing",
  applicability: (context) => context.pages.some((page) => page.snapshot.kind === "product"),
  evaluate: (context): CheckOutcome => {
    const products = context.pages.filter((page) => page.snapshot.kind === "product");
    if (products.length === 0) return unknown("product page", "no product pages were inspected");

    const unresolved = products.filter((page) => page.jsonLd.some((node) => node.parseError !== null)).length;
    const findings = products
      .filter((page) => productNodes(page).length === 0 && !page.structuredDataTypes?.includes("Product") && !page.jsonLd.some((node) => node.parseError !== null))
      .map((page) =>
        structuredFinding({
          checkId: "sd.product.missing",
          severity: "major",
          title: "No Product markup found in the fetched product HTML",
          detail: "No Product declaration was found in JSON-LD, microdata or RDFa in the fetched HTML. Client-side markup was not inspected.",
          page,
          selector: 'script[type="application/ld+json"]',
        }),
      );

    return {
      status: findings.length > 0 ? "fail" : "pass",
      counts: { unit: "product page", inspected: products.length, failed: findings.length, skipped: 0, unresolved },
      findings,
    };
  },
};

export const sdOfferMissing: CheckDefinition = {
  id: "sd.offer.missing",
  category: "structured-data",
  class: "verified",
  severity: "major",
  weight: 2,
  tags: ["public"],
  requiredEvidence: ["fetch"],
  countUnit: "product page",
  ruleVersion: 2,
  fixTemplateId: "sd.offer.missing",
  applicability: (context) => context.pages.some((page) => isProductPage(page) && (productNodes(page).length > 0 || page.structuredDataTypes?.includes("Product"))),
  evaluate: (context): CheckOutcome => {
    const products = context.pages.filter((page) => isProductPage(page) && (productNodes(page).length > 0 || page.structuredDataTypes?.includes("Product")));
    if (products.length === 0) return unknown("product page", "no page declared Product markup");

    const findings: Finding[] = [];
    let unresolved = 0;
    for (const page of products) {
      if (page.structuredDataTypes?.includes("Product") && !page.jsonLdTypes.includes("Product")) {
        unresolved += 1;
        continue;
      }
      const offers: OfferPrice[] = [];
      for (const node of productNodes(page)) collectOffers(node.parsed, offers);
      if (offers.length > 0) continue;
      findings.push(
        structuredFinding({
          checkId: "sd.offer.missing",
          severity: "major",
          title: "Product JSON-LD declares no offer",
          detail: "No offers object was found in the inspected Product JSON-LD. Rich-result eligibility was not assessed.",
          page,
          selector: 'script[type="application/ld+json"]',
        }),
      );
    }

    return {
      status: findings.length > 0 ? "fail" : "pass",
      counts: { unit: "product page", inspected: products.length, failed: findings.length, skipped: 0, unresolved },
      findings,
    };
  },
};

function nodesOfType(node: unknown, type: string): Record<string, unknown>[] {
  if (Array.isArray(node)) return node.flatMap((entry) => nodesOfType(entry, type));
  if (!node || typeof node !== "object") return [];
  const record = node as Record<string, unknown>;
  const types = Array.isArray(record["@type"]) ? record["@type"] : [record["@type"]];
  return [
    ...(types.includes(type) ? [record] : []),
    ...Object.values(record).flatMap((entry) => nodesOfType(entry, type)),
  ];
}

function schemaPresence(type: string, id: string, kinds: readonly string[]): CheckDefinition {
  return {
    id, category: "structured-data", class: "verified", severity: "minor", weight: 1,
    tags: ["public", "internal"], requiredEvidence: ["fetch"], countUnit: "inspected page", ruleVersion: 1, fixTemplateId: id,
    applicability: (context) => context.pages.some((page) => kinds.includes(page.snapshot.kind)),
    evaluate: (context) => {
      const pages = context.pages.filter((page) => kinds.includes(page.snapshot.kind));
      let unresolved = 0;
      const findings: Finding[] = [];
      for (const page of pages) {
        if (page.jsonLdTypes.includes(type) || page.structuredDataTypes?.includes(type)) continue;
        if (page.jsonLd.some((node) => node.parseError !== null)) { unresolved += 1; continue; }
        findings.push(structuredFinding({
          checkId: id, severity: "minor", title: `No ${type} declaration found in the fetched HTML`,
          detail: `No ${type} type was found in JSON-LD, microdata or RDFa. Client-side markup and search-engine eligibility were not assessed.`,
          page, selector: '[itemtype], [typeof], script[type="application/ld+json"]',
        }));
      }
      return { status: findings.length ? "fail" : "pass", counts: { unit: "inspected page", inspected: pages.length, failed: findings.length, skipped: 0, unresolved }, findings };
    },
  };
}

export const sdBreadcrumbMissing = schemaPresence("BreadcrumbList", "sd.breadcrumb.missing", ["product", "collection"]);
export const sdOrganizationMissing = schemaPresence("Organization", "sd.organization.missing", ["home"]);

function schemaFields(type: string, id: string, validate: (node: Record<string, unknown>) => string[]): CheckDefinition {
  return {
    id, category: "structured-data", class: "verified", severity: "major", weight: 2,
    tags: ["public", "internal"], requiredEvidence: ["fetch"], countUnit: "JSON-LD schema node", ruleVersion: 1, fixTemplateId: id,
    applicability: (context) => context.pages.some((page) => page.jsonLdTypes.includes(type) || page.structuredDataTypes?.includes(type)),
    evaluate: (context) => {
      let inspected = 0;
      let unresolved = 0;
      const findings: Finding[] = [];
      for (const page of context.pages) {
        if (page.structuredDataTypes?.includes(type) && !page.jsonLdTypes.includes(type)) { inspected += 1; unresolved += 1; }
        for (const block of page.jsonLd) {
          for (const [index, node] of nodesOfType(block.parsed, type).entries()) {
            inspected += 1;
            const invalid = validate(node);
            if (!invalid.length) continue;
            findings.push(structuredFinding({
              checkId: id, severity: "major", title: `${type} JSON-LD has missing or malformed fields`,
              detail: invalid.join("; "), page, selector: `${block.selector} (${type} node ${index + 1})`,
            }));
          }
        }
      }
      return { status: findings.length ? "fail" : "pass", counts: { unit: "JSON-LD schema node", inspected, failed: findings.length, skipped: 0, unresolved }, findings };
    },
  };
}

export const sdProductFields = schemaFields("Product", "sd.product.fields", (node) =>
  typeof node.name === "string" && node.name.trim() ? [] : ["name is absent or is not a non-empty string"],
);

export const sdOfferFields = schemaFields("Offer", "sd.offer.fields", (node) => {
  const issues: string[] = [];
  const raw = node.price;
  const price = typeof raw === "number" ? raw : typeof raw === "string" && /^\d+(?:\.\d+)?$/.test(raw.trim()) ? Number(raw) : NaN;
  if (node.priceSpecification !== undefined && node.price === undefined) return [];
  if (!Number.isFinite(price) || price < 0) issues.push("price is absent or is not a finite non-negative decimal");
  if (typeof node.priceCurrency !== "string" || !/^[A-Z]{3}$/.test(node.priceCurrency)) issues.push("priceCurrency is absent or is not a three-letter uppercase code");
  return issues;
});

export const sdBreadcrumbFields = schemaFields("BreadcrumbList", "sd.breadcrumb.fields", (node) => {
  if (!Array.isArray(node.itemListElement) || node.itemListElement.length === 0) return ["itemListElement is absent or is not a non-empty array"];
  return node.itemListElement.some((entry) => !entry || typeof entry !== "object" || !Number.isInteger(entry.position) || entry.position < 1)
    ? ["one or more breadcrumb entries lack a positive integer position"] : [];
});

export const sdOrganizationFields = schemaFields("Organization", "sd.organization.fields", (node) =>
  typeof node.name === "string" && node.name.trim() ? [] : ["name is absent or is not a non-empty string"],
);

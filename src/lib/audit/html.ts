import { load, type CheerioAPI } from "cheerio";
import type { AnyNode, Element } from "domhandler";
import type {
  ParsedImage,
  ParsedJsonLd,
  ParsedLink,
  ParsedMixedContent,
  ParsedPage,
  PageKind,
  PageSnapshot,
} from "./types";

/**
 * Static HTML extraction. Everything here reads the response body only — no
 * computed styles, no layout, no network. Checks that need more must declare so
 * and resolve to `unknown` instead of guessing.
 */

const POLICY_PATH_PATTERN =
  /(privacy|terms|refund|return|shipping|delivery|imprint|impressum|legal|agb|widerruf|datenschutz|policy|faq|contact|kontakt)/i;

const MIXED_CONTENT_ATTRS: readonly { readonly selector: string; readonly attr: string; readonly kind: ParsedMixedContent["kind"] }[] = [
  { selector: "script[src]", attr: "src", kind: "script" },
  { selector: "img[src]", attr: "src", kind: "img" },
  { selector: "iframe[src]", attr: "src", kind: "iframe" },
  { selector: "link[href]", attr: "href", kind: "link" },
  { selector: "video[src], audio[src], source[src]", attr: "src", kind: "media" },
];

/** Script and style nodes carry their own `type`, so match on `tagName` instead. */
function isElement(node: AnyNode | null | undefined): node is Element {
  return node !== null && node !== undefined && "tagName" in node;
}

/** A short structural path, stable enough to survive unrelated markup churn. */
function selectorFor($: CheerioAPI, element: AnyNode): string {
  const parts: string[] = [];
  let current: Element | null = isElement(element) ? element : null;

  while (current && parts.length < 4) {
    const tag = current.tagName.toLowerCase();
    if (tag === "html" || tag === "body") break;

    const parent: AnyNode | null = current.parent;
    if (isElement(parent)) {
      const siblings = $(parent).children(tag).toArray();
      parts.unshift(siblings.length > 1 ? `${tag}:nth-of-type(${siblings.indexOf(current) + 1})` : tag);
    } else {
      parts.unshift(tag);
    }
    current = isElement(parent) ? parent : null;
  }

  const id = $(element).attr("id");
  if (id) parts.push(`#${id}`);
  return parts.join(" > ");
}

function resolveSafe(base: string, raw: string): string {
  try {
    return new URL(raw, base).toString();
  } catch {
    return raw;
  }
}

function readJsonLd($: CheerioAPI): ParsedJsonLd[] {
  const nodes: ParsedJsonLd[] = [];

  $('script[type="application/ld+json"]').each((index, element) => {
    const raw = $(element).text();
    const selector = `script[type="application/ld+json"]:nth-of-type(${index + 1})`;
    const types: string[] = [];

    let parsed: unknown = null;
    let parseError: string | null = null;
    try {
      parsed = JSON.parse(raw);
      collectJsonLdTypes(parsed, types);
    } catch (error) {
      parseError = error instanceof Error ? error.message : "unparseable JSON-LD";
    }

    nodes.push({ selector, raw: raw.slice(0, 4000), parsed, parseError, types });
  });

  return nodes;
}

/** Walks `@type` values, including `@graph` and nested objects. */
function collectJsonLdTypes(node: unknown, out: string[]): void {
  const pending = [node];
  while (pending.length) {
    const current = pending.pop();
    if (current === null || typeof current !== "object") continue;
    const record = current as Record<string, unknown>;
    const type = record["@type"];
    if (typeof type === "string") out.push(type);
    else if (Array.isArray(type)) for (const entry of type) if (typeof entry === "string") out.push(entry);
    for (const value of Object.values(record)) pending.push(value);
  }
}

function readMixedContent($: CheerioAPI, base: string, pageIsSecure: boolean): ParsedMixedContent[] {
  if (!pageIsSecure) return [];

  const found: ParsedMixedContent[] = [];
  for (const candidate of MIXED_CONTENT_ATTRS) {
    $(candidate.selector).each((_index, element) => {
      const raw = $(element).attr(candidate.attr);
      if (!raw || !raw.startsWith("http://")) return;
      found.push({
        kind: candidate.kind,
        url: resolveSafe(base, raw),
        selector: selectorFor($, element),
      });
    });
  }
  return found;
}

/** Classifies a URL from its path; the HTML is used only to refine `other`. */
export function classifyPageKind(url: string, jsonLdTypes: readonly string[] = []): PageKind {
  let path: string;
  try {
    path = new URL(url).pathname.toLowerCase();
  } catch {
    path = url.toLowerCase();
  }

  if (path === "" || path === "/") return "home";
  if (/(^|\/)cart(\/|$)/.test(path)) return "cart";
  if (/(^|\/)products?(\/|$)/.test(path)) return "product";
  // Path before markup: collection grids embed Product JSON-LD for their tiles, and some
  // themes put a store-wide Product snippet (ratings) on every content page.
  if (/(^|\/)collections?(\/|$)/.test(path)) return "collection";
  if (/(^|\/)(pages|blogs|policies)(\/|$)/.test(path)) return POLICY_PATH_PATTERN.test(path) ? "policy" : "other";
  if (jsonLdTypes.includes("Product")) return "product";
  if (jsonLdTypes.includes("CollectionPage")) return "collection";
  if (POLICY_PATH_PATTERN.test(path)) return "policy";
  return "other";
}

/** Body copy without script/style/noscript, whitespace collapsed. */
export function visibleText(html: string): string {
  const body = load(html)("body").clone();
  body.find("script, style, noscript").remove();
  return body.text().replace(/\s+/g, " ").trim();
}

export function parsePageHtml(snapshot: PageSnapshot): ParsedPage {
  const $ = load(snapshot.html);
  const base = snapshot.finalUrl || snapshot.url;
  const jsonLd = readJsonLd($);
  const jsonLdTypes = [...new Set(jsonLd.flatMap((node) => node.types))];
  const structuredDataTypes = new Set(jsonLdTypes);
  $('[itemscope][itemtype], [typeof]').each((_index, element) => {
    const types = $(element).attr("itemtype") ?? $(element).attr("typeof") ?? "";
    for (const type of types.split(/\s+/)) {
      const schemaType = type.match(/^(?:https?:\/\/schema\.org\/|schema:)([A-Za-z]+)$/)?.[1];
      if (schemaType) structuredDataTypes.add(schemaType);
    }
  });

  const title = $("head title").first().text().trim() || null;
  const metaDescription = $('head meta[name="description"]').first().attr("content")?.trim() ?? null;
  const metaRobots = $('head meta[name="robots"]').first().attr("content")?.trim() ?? null;
  const viewportMeta = $('head meta[name="viewport"]').first().attr("content")?.trim() ?? null;

  const canonicalHref = $('head link[rel="canonical"]').first().attr("href");
  const canonical = canonicalHref ? resolveSafe(base, canonicalHref) : null;

  const productPriceMeta =
    $('meta[property="og:price:amount"]').first().attr("content")?.trim() ??
    $('meta[itemprop="price"]').first().attr("content")?.trim() ??
    null;
  const productCurrencyMeta =
    $('meta[property="og:price:currency"]').first().attr("content")?.trim() ??
    $('meta[itemprop="priceCurrency"]').first().attr("content")?.trim() ??
    null;

  const hreflangs: { hreflang: string; href: string }[] = [];
  $('head link[rel="alternate"][hreflang]').each((_index, element) => {
    const hreflang = $(element).attr("hreflang");
    const href = $(element).attr("href");
    if (hreflang && href) hreflangs.push({ hreflang: hreflang.trim().toLowerCase(), href: resolveSafe(base, href) });
  });

  const images: ParsedImage[] = [];
  $("img").each((_index, element) => {
    const src = $(element).attr("src") ?? $(element).attr("data-src") ?? "";
    const altAttr = $(element).attr("alt");
    const role = $(element).attr("role");
    images.push({
      src,
      resolvedSrc: resolveSafe(base, src),
      alt: altAttr === undefined ? null : altAttr,
      isDecorative: role === "presentation" || role === "none" || altAttr === "",
      selector: selectorFor($, element),
    });
  });

  const links: ParsedLink[] = [];
  const contactLinks: string[] = [];
  const emptyNavigationLinks: { selector: string; text: string; href: string }[] = [];
  $('nav a, [role="navigation"] a').each((_index, element) => {
    const href = ($(element).attr("href") ?? "").trim();
    if (href !== "" && href !== "#") return;
    if ($(element).attr("role") === "button" || $(element).attr("aria-expanded") !== undefined || $(element).attr("aria-controls")) return;
    emptyNavigationLinks.push({ selector: selectorFor($, element), text: $(element).text().trim().slice(0, 200), href });
  });
  $("a[href]").each((_index, element) => {
    const href = ($(element).attr("href") ?? "").trim();
    if (/^(mailto:|tel:)/i.test(href)) {
      contactLinks.push(href);
      return;
    }
    // Cloudflare rewrites every mailto: to this path and undoes it by script; requested directly it answers 404.
    if (href.includes("/cdn-cgi/l/email-protection")) return;
    if (href.length === 0 || href.startsWith("#") || /^(mailto:|tel:|javascript:|data:|void\()/i.test(href)) return;
    const resolved = resolveSafe(base, href);
    try { if (!["http:", "https:"].includes(new URL(resolved).protocol)) return; } catch { return; }
    let isExternal = false;
    try {
      isExternal = new URL(resolved).origin !== new URL(base).origin;
    } catch {
      isExternal = false;
    }
    links.push({
      href,
      resolved,
      text: $(element).text().trim().slice(0, 200),
      selector: selectorFor($, element),
      isExternal,
    });
  });

  const scriptSrcs: string[] = [];
  $("script[src]").each((_index, element) => {
    const src = $(element).attr("src");
    if (src) scriptSrcs.push(resolveSafe(base, src));
  });

  const bodyClone = $("body").clone();
  bodyClone.find("script, style, noscript").remove();
  const visibleTextLength = bodyClone.text().replace(/\s+/g, " ").trim().length;

  return {
    snapshot,
    title,
    metaDescription,
    metaRobots,
    viewportMeta,
    canonical,
    productPriceMeta,
    productCurrencyMeta,
    h1Count: $("h1").length,
    htmlLang: $("html").attr("lang")?.trim() ?? null,
    hreflangs,
    images,
    links,
    contactLinks,
    emptyNavigationLinks,
    jsonLd,
    jsonLdTypes,
    structuredDataTypes: [...structuredDataTypes],
    mixedContent: readMixedContent($, base, snapshot.finalUrl.startsWith("https://")),
    scriptSrcs,
    visibleTextLength,
  };
}

/**
 * Extracts `<loc>` entries from a sitemap or sitemap index. Returns both the page
 * URLs and any child sitemap locations so the caller can walk the index.
 */
export function parseSitemap(xml: string, base: string): { urls: string[]; nestedSitemaps: string[] } {
  const $ = load(xml, { xmlMode: true });
  const urls: string[] = [];
  const nestedSitemaps: string[] = [];

  const isIndex = $("sitemapindex").length > 0;
  $("loc").each((_index, element) => {
    const value = $(element).text().trim();
    if (value.length === 0) return;
    const resolved = resolveSafe(base, value);
    if (isIndex) nestedSitemaps.push(resolved);
    else urls.push(resolved);
  });

  return { urls, nestedSitemaps };
}

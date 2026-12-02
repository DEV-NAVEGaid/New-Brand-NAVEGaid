import robotsParser from "robots-parser";
import {
  type AuditBudget,
  type Coverage,
  type HttpFetcher,
  type PageKind,
  type PageSnapshot,
  type ParsedPage,
  type RobotsOutcome,
  type SkippedPage,
} from "./types";
import { classifyPageKind, parsePageHtml, parseSitemap } from "./html";
import { canonicalPageIdentity } from "./stable-key";
import { isAuditInterruption } from "./interruption";
import { isReadOnlyAuditUrl } from "./targets";

/**
 * The crawler. It owns discovery, robots compliance, budgets and page identity.
 * It performs no check logic and holds no persistence — it is handed one
 * `HttpFetcher` and returns pages plus an honest coverage record.
 *
 * Discipline that matters here: a page that could not be fetched is *skipped
 * with a reason*, never treated as a pass, and a robots file we could not read
 * is not permission to crawl.
 */

export interface RobotsRules {
  readonly outcome: RobotsOutcome;
  isAllowed(url: string): boolean;
  readonly sitemaps: readonly string[];
}

export interface CrawlInput {
  readonly target: string;
  readonly origin: string;
  readonly fetcher: HttpFetcher;
  readonly budget: AuditBudget;
  readonly userAgent: string;
  readonly now: () => Date;
  readonly maxBytesPerPage?: number;
  /** Sitemap levels followed before giving up (index → child sitemaps). */
  readonly maxSitemapDepth?: number;
  readonly seeds?: readonly string[];
  /** Called after each inspected page, for progress reporting only. */
  readonly onPage?: (inspected: number, budget: number, page: ParsedPage) => void | Promise<void>;
}

export interface CrawlOutcome {
  readonly pages: readonly ParsedPage[];
  readonly skipped: readonly SkippedPage[];
  readonly sitemapUrls: readonly string[];
  readonly coverage: Coverage;
  readonly robots: RobotsRules;
}

/** Higher rank is fetched earlier, so a small budget still covers the store shapes. */
const KIND_RANK: Record<PageKind, number> = {
  home: 0,
  collection: 1,
  product: 2,
  cart: 3,
  policy: 4,
  other: 5,
};

/**
 * Relative share of the page budget per template once each has been seen. A
 * store's revenue and template bugs sit on product pages, so they dominate a
 * sample; collections come next. Shares are ratios, so unused slack flows to
 * whichever kinds still have candidates.
 */
const KIND_SHARE: Record<PageKind, number> = {
  home: 1,
  collection: 6,
  product: 20,
  cart: 1,
  policy: 2,
  other: 4,
};

/** Paginated listings and alternate-language copies repeat a template already sampled. */
function isVariantUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.searchParams.has("page") || /^\/[a-z]{2}(?:-[a-z]{2})?\//i.test(parsed.pathname);
  } catch {
    return false;
  }
}

const DISALLOW_ALL: RobotsRules = {
  outcome: { fetched: false, allowsAll: false, reason: "robots.txt was unreachable; assuming disallow" },
  isAllowed: () => false,
  sitemaps: [],
};

export async function loadRobots(input: Pick<CrawlInput, "origin" | "fetcher" | "userAgent">): Promise<RobotsRules> {
  const robotsUrl = `${input.origin}/robots.txt`;

  let response;
  try {
    response = await input.fetcher.fetchText(robotsUrl, { maxBytes: 512 * 1024 });
  } catch (error) {
    if (isAuditInterruption(error)) throw error;
    return {
      outcome: {
        fetched: false,
        allowsAll: false,
        reason: `robots.txt request failed: ${error instanceof Error ? error.message : "unknown error"}`,
      },
      isAllowed: () => false,
      sitemaps: [],
    };
  }

  if (response.status >= 500 || response.status === 429 || response.truncated || response.status < 200 || response.status >= 300 && response.status < 400) {
    return {
      outcome: {
        fetched: false,
        status: response.status,
        allowsAll: false,
        reason: `robots.txt returned ${response.status}; assuming disallow`,
      },
      isAllowed: () => false,
      sitemaps: [],
    };
  }

  // 4xx means the file does not exist, which RFC 9309 treats as "allow all".
  if (response.status >= 400) {
    return {
      outcome: { fetched: true, status: response.status, allowsAll: true, reason: "no robots.txt found" },
      isAllowed: () => true,
      sitemaps: [],
    };
  }

  const rules = robotsParser(robotsUrl, response.body);
  return {
    outcome: { fetched: true, status: response.status, allowsAll: false },
    isAllowed: (url: string) => rules.isAllowed(url, input.userAgent) !== false,
    sitemaps: rules.getSitemaps(),
  };
}

async function collectSitemapUrls(input: CrawlInput, robots: RobotsRules, notes: string[]): Promise<string[]> {
  const seeds = robots.sitemaps.length > 0 ? robots.sitemaps : [`${input.origin}/sitemap.xml`];
  const maxSitemapDepth = input.maxSitemapDepth ?? 2;
  const seenSitemaps = new Set<string>();
  const found = new Set<string>();
  const maxSitemaps = input.budget.maxSitemaps ?? 12;
  const maxUrls = input.budget.maxSitemapUrls ?? 5000;

  let pending: { url: string; depth: number }[] = seeds.map((url) => ({ url, depth: 0 }));

  while (pending.length > 0) {
    const batch = pending;
    pending = [];

    for (const entry of batch) {
      if (seenSitemaps.has(entry.url) || entry.depth > maxSitemapDepth) continue;
      if (seenSitemaps.size >= maxSitemaps || found.size >= maxUrls) {
        notes.push("sitemap discovery truncated at its file or URL budget");
        return [...found];
      }
      seenSitemaps.add(entry.url);
      if (!isSameOrigin(entry.url, input.origin) || !robots.isAllowed(entry.url) || !isReadOnlyAuditUrl(entry.url)) {
        notes.push("sitemap location excluded by origin or robots policy");
        continue;
      }

      try {
        const response = await input.fetcher.fetchText(entry.url, { maxBytes: 1024 * 1024, isAllowed: (url) => isSameOrigin(url, input.origin) && robots.isAllowed(url) && isReadOnlyAuditUrl(url) });
        if (response.status !== 200 || response.truncated) {
          notes.push(`sitemap request returned HTTP ${response.status}${response.truncated ? " with truncated data" : ""}`);
          continue;
        }
        if (!/<(?:urlset|sitemapindex)(?:\s|>)/i.test(response.body)) {
          notes.push("sitemap response was not a supported sitemap XML document");
          continue;
        }
        const { urls, nestedSitemaps } = parseSitemap(response.body, entry.url);
        for (const url of urls) {
          if (isSameOrigin(url, input.origin) && found.size < maxUrls) found.add(url);
        }
        for (const nested of nestedSitemaps) pending.push({ url: nested, depth: entry.depth + 1 });
        if (nestedSitemaps.length && entry.depth === maxSitemapDepth) notes.push("sitemap discovery truncated at its depth budget");
      } catch (error) {
        if (isAuditInterruption(error)) throw error;
        notes.push(`sitemap request failed: ${error instanceof Error ? error.message : "request failed"}`);
        continue;
      }
    }
  }

  return [...found];
}

function isSameOrigin(url: string, origin: string): boolean {
  try { return new URL(url).origin === origin; } catch { return false; }
}

function isCrawlable(url: string, origin: string, robots: RobotsRules): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.origin !== origin) return false;
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    if (!isReadOnlyAuditUrl(url)) return false;
    if (/\.(pdf|zip|png|jpe?g|gif|svg|webp|avif|css|js|json|xml|ico|woff2?|ttf|mp4|webm)$/i.test(parsed.pathname)) {
      return false;
    }
    return robots.isAllowed(parsed.toString());
  } catch {
    return false;
  }
}

export async function crawlSite(input: CrawlInput): Promise<CrawlOutcome> {
  const robots = input.origin ? await loadRobots(input) : DISALLOW_ALL;
  const notes: string[] = [];
  const skipped: SkippedPage[] = [];

  if (!robots.outcome.allowsAll && !robots.outcome.fetched) {
    notes.push(robots.outcome.reason ?? "robots.txt unavailable; audit could not proceed");
    skipped.push({ url: input.target, reason: robots.outcome.reason ?? "robots.txt unavailable" });
    return {
      pages: [],
      skipped,
      sitemapUrls: [],
      coverage: buildCoverage({ discovered: 0, inspected: 0, skipped, truncated: false, robots, sitemapUrls: 0, notes }),
      robots,
    };
  }

  const sitemapUrls = await collectSitemapUrls(input, robots, notes);
  if (sitemapUrls.length === 0) notes.push("no sitemap URLs were found; discovery relied on in-page links");

  const frontier: { url: string; depth: number; rank: number; kind: PageKind; variant: boolean }[] = [];
  const queued = new Set<string>();
  const visited = new Set<string>();
  const canonicalVisited = new Set<string>();

  const enqueue = (url: string, depth: number, variant = url !== input.target && isVariantUrl(url)) => {
    if (!isCrawlable(url, input.origin, robots)) {
      if (isSameOrigin(url, input.origin) && !robots.isAllowed(url) && !skipped.some((entry) => entry.url === url)) {
        skipped.push({ url, reason: "robots.txt disallows this URL" });
      }
      return;
    }
    const identity = canonicalPageIdentity(url);
    if (queued.has(identity) || canonicalVisited.has(identity)) return;
    queued.add(identity);
    const kind = classifyPageKind(url);
    frontier.push({ url, depth, rank: KIND_RANK[kind], kind, variant });
  };

  enqueue(input.target, 0);
  // Cart is a required template, but drawer carts often never link to /cart.
  enqueue(`${input.origin}/cart`, 1);
  for (const url of input.seeds ?? []) enqueue(url, 1);
  // Sitemap URLs describe the store's shapes, so they seed the frontier early.
  for (const url of sitemapUrls) enqueue(url, 1);

  const pages: ParsedPage[] = [];
  const inspectedByKind: Record<PageKind, number> = { home: 0, collection: 0, product: 0, cart: 0, policy: 0, other: 0 };
  // One alternate-language copy of the home page, right after it: hreflang reciprocity needs both sides.
  const early = new Set<string>();
  // Unseen templates first (0), then whichever kind is furthest below its share; variants only when nothing else is left.
  const priority = (entry: (typeof frontier)[number]) => early.has(entry.url) ? -1 : Number(entry.variant) * 1000 + inspectedByKind[entry.kind] / KIND_SHARE[entry.kind];
  let truncated = false;

  while (frontier.length > 0) {
    if (pages.length >= input.budget.maxPages || visited.size >= input.budget.maxPages * 3) {
      truncated = true;
      for (const remaining of frontier) skipped.push({ url: remaining.url, reason: "page budget reached" });
      break;
    }

    frontier.sort((a, b) => priority(a) - priority(b) || a.rank - b.rank || a.depth - b.depth);
    const next = frontier.shift();
    if (!next) break;

    const identity = canonicalPageIdentity(next.url);
    if (canonicalVisited.has(identity)) continue;
    canonicalVisited.add(identity);
    visited.add(next.url);

    let response;
    try {
      response = await input.fetcher.fetchText(next.url, { maxBytes: input.maxBytesPerPage ?? 2 * 1024 * 1024, isAllowed: (url) => isSameOrigin(url, input.origin) && robots.isAllowed(url) && isReadOnlyAuditUrl(url) });
    } catch (error) {
      if (isAuditInterruption(error)) throw error;
      skipped.push({
        url: next.url,
        reason: `fetch failed: ${error instanceof Error ? error.message : "unknown error"}`,
      });
      continue;
    }

    if (!isSameOrigin(response.url, input.origin) || !robots.isAllowed(response.url) || response.truncated) {
      skipped.push({ url: next.url, reason: response.truncated ? "response truncated; incomplete HTML not evaluated" : "redirect excluded by origin or robots policy" });
      continue;
    }

    if (response.status !== 200) {
      skipped.push({ url: next.url, reason: `HTTP ${response.status}` });
      continue;
    }
    if (!/(text\/html|application\/xhtml\+xml)/i.test(response.headers["content-type"] ?? "")) {
      skipped.push({ url: next.url, reason: `not HTML (${response.headers["content-type"] ?? "unknown type"})` });
      continue;
    }
    if (response.body.trim().length === 0) {
      skipped.push({ url: next.url, reason: "empty response body" });
      continue;
    }

    const snapshot: PageSnapshot = {
      url: next.url,
      finalUrl: response.url,
      status: response.status,
      contentType: response.headers["content-type"] ?? "text/html",
      html: response.body,
      bytes: response.bytes,
      redirectChain: response.redirectChain,
      depth: next.depth,
      kind: classifyPageKind(response.url),
      fetchedAt: response.fetchedAt ?? input.now().toISOString(),
    };

    let parsed: ParsedPage;
    try { parsed = parsePageHtml(snapshot); } catch (error) {
      skipped.push({ url: next.url, reason: `HTML inspection failed: ${error instanceof Error ? error.message : "parser failure"}` });
      continue;
    }
    const refined: ParsedPage = {
      ...parsed,
      snapshot: { ...snapshot, kind: classifyPageKind(response.url, parsed.jsonLdTypes) },
    };
    pages.push(refined);
    // Count the kind the frontier ranked it by: counting the markup-refined kind starves whichever kind it hides.
    inspectedByKind[next.kind] += 1;
    canonicalVisited.add(canonicalPageIdentity(response.url));
    await input.onPage?.(pages.length, input.budget.maxPages, refined);

    if (pages.length === 1) {
      const alternate = refined.hreflangs.find((entry) => entry.hreflang !== "x-default" && isSameOrigin(entry.href, input.origin) && canonicalPageIdentity(entry.href) !== canonicalPageIdentity(response.url));
      if (alternate) {
        enqueue(alternate.href, 1, false);
        // The sitemap may have queued it already, under its own spelling and as a variant.
        const identity = canonicalPageIdentity(alternate.href);
        const queuedEntry = frontier.find((entry) => canonicalPageIdentity(entry.url) === identity);
        if (queuedEntry) early.add(queuedEntry.url);
      }
    }

    if (next.depth < input.budget.maxDepth) {
      for (const link of parsed.links) {
        if (!link.isExternal) enqueue(link.resolved, next.depth + 1);
      }
    }
  }

  return {
    pages,
    skipped,
    sitemapUrls,
    coverage: buildCoverage({
      discovered: visited.size + frontier.length,
      inspected: pages.length,
      skipped,
      truncated,
      robots,
      sitemapUrls: sitemapUrls.length,
      notes,
      inspectedUrls: [...new Set(pages.flatMap((page) => [page.snapshot.url, page.snapshot.finalUrl]))],
    }),
    robots,
  };
}

function buildCoverage(args: {
  discovered: number;
  inspected: number;
  skipped: readonly SkippedPage[];
  truncated: boolean;
  robots: RobotsRules;
  sitemapUrls: number;
  notes: readonly string[];
  inspectedUrls?: readonly string[];
}): Coverage {
  return {
    pagesDiscovered: args.discovered,
    pagesInspected: args.inspected,
    pagesSkipped: args.skipped,
    truncated: args.truncated,
    robots: args.robots.outcome,
    sitemapUrlsFound: args.sitemapUrls,
    notes: args.notes,
    inspectedUrls: args.inspectedUrls ?? [],
  };
}

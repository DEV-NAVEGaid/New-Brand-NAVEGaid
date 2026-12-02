/**
 * Core audit contracts.
 *
 * This module is intentionally dependency-free: it is imported by the CLI, the
 * web runner and (later) the Shopify app, and it must never reach for a
 * framework, a database or a network client.
 */

export const AUDIT_SCHEMA_VERSION = 1 as const;

/** The two finding classes. They are never blended, in storage or in output. */
export type FindingClass = "verified" | "ai";

/**
 * Every deterministic check resolves to one of these. `unknown` is a first-class
 * outcome: a timeout, a bot block, a robots restriction, a missing field metric
 * or unsupported markup is never allowed to become a pass.
 */
export type CheckStatus = "pass" | "fail" | "unknown" | "not_applicable";

export type Severity = "critical" | "major" | "minor" | "info";

export const SEVERITY_ORDER: readonly Severity[] = ["critical", "major", "minor", "info"];

export type Category =
  | "links"
  | "performance"
  | "seo"
  | "structured-data"
  | "storefront-js"
  | "multilingual"
  | "mobile"
  | "trust-conversion";

export const CATEGORIES: readonly Category[] = [
  "links",
  "performance",
  "seo",
  "structured-data",
  "storefront-js",
  "multilingual",
  "mobile",
  "trust-conversion",
];

export const CATEGORY_LABELS: Record<Category, string> = {
  links: "Links and assets",
  performance: "Performance",
  seo: "SEO",
  "structured-data": "Structured data",
  "storefront-js": "Storefront JS",
  multilingual: "Multilingual",
  mobile: "Mobile",
  "trust-conversion": "Trust and conversion",
};

/** Where a piece of evidence came from. Never inferred, always recorded. */
export type EvidenceSource = "fetch" | "psi" | "crux" | "browser" | "policy" | "theme";

export type PageKind = "home" | "collection" | "product" | "cart" | "policy" | "other";
/** Whether the inspected pages carry Shopify's marks; the scanner accepts any site, its report says which it found. */
export type StorePlatform = "shopify" | "other";

/** A source location, as reported by a browser console or a static parse. */
export interface SourceLocation {
  readonly url: string;
  readonly line?: number;
  readonly column?: number;
}

/**
 * One inspectable fact behind a finding. Every finding carries at least one, and
 * the report can always answer "where did you see this and when".
 */
export interface FindingEvidence {
  readonly source: EvidenceSource;
  readonly url: string;
  /** The inspected unit this evidence belongs to, e.g. a selector or a link href. */
  readonly unit: string;
  readonly selector?: string;
  readonly snippet?: string;
  readonly detail?: string;
  readonly statusCode?: number;
  readonly sourceLocation?: SourceLocation;
  readonly viewport?: string;
  readonly locale?: string;
  readonly observedAt: string;
}

export interface Finding {
  /** Stable across runs: derived from check id, page identity and unit. */
  readonly key: string;
  readonly checkId: string;
  readonly class: FindingClass;
  readonly category: Category;
  readonly severity: Severity;
  readonly title: string;
  readonly detail?: string;
  readonly fixTemplateId?: string;
  readonly evidence: readonly FindingEvidence[];
  /** Only set for AI findings. */
  readonly reviewLabel?: string;
}

/** Counts use explicit units. Two numbers of different units are never summed. */
export interface CheckCounts {
  /** What one unit is, e.g. "internal link" or "inspected page". */
  readonly unit: string;
  readonly inspected: number;
  readonly failed: number;
  readonly skipped: number;
  readonly unresolved: number;
}

export interface CheckResult {
  readonly checkId: string;
  readonly category: Category;
  readonly class: FindingClass;
  readonly status: CheckStatus;
  readonly severity: Severity;
  readonly ruleVersion: number;
  readonly counts: CheckCounts;
  readonly findings: readonly Finding[];
  /** Present when status is `unknown`, naming the reason. Never omitted. */
  readonly unknownReason?: string;
}

export interface PageSnapshot {
  readonly url: string;
  /** After following redirects. */
  readonly finalUrl: string;
  readonly status: number;
  readonly contentType: string;
  readonly html: string;
  readonly bytes: number;
  readonly redirectChain: readonly string[];
  readonly depth: number;
  readonly kind: PageKind;
  readonly fetchedAt: string;
}

export interface ParsedImage {
  readonly src: string;
  readonly resolvedSrc: string;
  /** `null` when the attribute is absent; `""` when explicitly empty. */
  readonly alt: string | null;
  readonly isDecorative: boolean;
  readonly selector: string;
}

export interface ParsedLink {
  readonly href: string;
  readonly resolved: string;
  readonly text: string;
  readonly selector: string;
  readonly isExternal: boolean;
}

export interface ParsedJsonLd {
  readonly selector: string;
  readonly raw: string;
  readonly parsed: unknown;
  readonly parseError: string | null;
  /** `@type` values found, flattened for nested nodes. */
  readonly types: readonly string[];
}

export interface ParsedMixedContent {
  readonly kind: "script" | "img" | "iframe" | "link" | "media";
  readonly url: string;
  readonly selector: string;
}

/** A page snapshot plus everything the checks read from it. Parsed exactly once. */
export interface ParsedPage {
  readonly snapshot: PageSnapshot;
  readonly title: string | null;
  readonly metaDescription: string | null;
  readonly metaRobots: string | null;
  readonly viewportMeta: string | null;
  readonly canonical: string | null;
  /** `meta[property="og:price:amount"]` or `meta[itemprop="price"]`, when present. */
  readonly productPriceMeta: string | null;
  readonly productCurrencyMeta: string | null;
  readonly h1Count: number;
  readonly htmlLang: string | null;
  readonly hreflangs: readonly { readonly hreflang: string; readonly href: string }[];
  readonly images: readonly ParsedImage[];
  readonly links: readonly ParsedLink[];
  /** `mailto:` and `tel:` targets, kept out of `links` so they are never probed. */
  readonly contactLinks: readonly string[];
  readonly emptyNavigationLinks?: readonly { readonly selector: string; readonly text: string; readonly href: string }[];
  readonly jsonLd: readonly ParsedJsonLd[];
  readonly jsonLdTypes: readonly string[];
  readonly structuredDataTypes?: readonly string[];
  readonly mixedContent: readonly ParsedMixedContent[];
  readonly scriptSrcs: readonly string[];
  readonly visibleTextLength: number;
}

export interface SkippedPage {
  readonly url: string;
  readonly reason: string;
}

export interface RobotsOutcome {
  readonly fetched: boolean;
  readonly status?: number;
  readonly reason?: string;
  readonly allowsAll: boolean;
}

export interface Coverage {
  readonly pagesDiscovered: number;
  readonly pagesInspected: number;
  readonly pagesSkipped: readonly SkippedPage[];
  readonly truncated: boolean;
  readonly robots: RobotsOutcome;
  readonly sitemapUrlsFound: number;
  readonly notes: readonly string[];
  readonly renderedPages?: readonly string[];
  readonly failedRenderPages?: readonly { readonly url: string; readonly reason: string }[];
  readonly inspectedUrls?: readonly string[];
}

export interface CategoryScore {
  readonly category: Category;
  readonly score: number;
  readonly weight: number;
  readonly checks: number;
  readonly failed: number;
  readonly unresolved: number;
}

export interface AuditScore {
  /** Null only when nothing was scored. With `eligible` false the number is partial and `reason` says why. */
  readonly value: number | null;
  readonly eligible: boolean;
  readonly reason?: string;
  readonly profile: string;
  readonly categories: readonly CategoryScore[];
}

export interface SeverityCounts {
  readonly critical: number;
  readonly major: number;
  readonly minor: number;
  readonly info: number;
}

export interface PublicCounts {
  /** Unique broken destinations. */
  readonly brokenDestinations: number;
  /** Pages affected by a broken destination. A different unit, kept separate. */
  readonly pagesAffected: number;
  readonly inspectedPagesMissingDescription: number;
  readonly consoleErrorSignatures: number;
  readonly consoleErrorOccurrences: number;
}

export interface AuditReport {
  readonly schemaVersion: typeof AUDIT_SCHEMA_VERSION;
  readonly auditId: string;
  readonly target: string;
  readonly startedAt: string;
  readonly finishedAt: string;
  readonly cacheAgeSeconds: number | null;
  readonly coverage: Coverage;
  readonly score: AuditScore;
  readonly severityCounts: SeverityCounts;
  readonly publicCounts: PublicCounts;
  readonly checks: readonly CheckResult[];
  /** Findings with URLs, selectors and fix text. Server-side redaction only. */
  readonly findings: readonly Finding[];
  readonly aiFindings: readonly Finding[];
  readonly aiStatus: "not_requested" | "pending" | "complete" | "failed";
  readonly screenshots?: readonly ScreenshotReference[];
  /** Absent when no page could be inspected, and on reports saved before this was recorded. */
  readonly platform?: StorePlatform;
}

/** Private screenshot storage references, exposed only in an unlocked report. */
export interface ScreenshotReference {
  readonly url: string;
  readonly strategy: "mobile" | "desktop" | "tablet";
  readonly observedAt: string;
  readonly ref: string;
  readonly text?: string;
}

/**
 * The redacted projection handed to an unauthenticated visitor: score, counts
 * and coverage, with no URL, selector, snippet or fix text anywhere in the tree.
 */
export interface PublicAuditSummary {
  readonly schemaVersion: typeof AUDIT_SCHEMA_VERSION;
  readonly auditId: string;
  readonly target: string;
  readonly finishedAt: string;
  readonly coverage: Coverage;
  readonly score: AuditScore;
  readonly severityCounts: SeverityCounts;
  readonly publicCounts: PublicCounts;
  readonly categories: readonly CategorySummary[];
  readonly platform?: StorePlatform;
}

export interface CategorySummary {
  readonly category: Category;
  readonly label: string;
  readonly checks: number;
  readonly passed: number;
  readonly failed: number;
  readonly unknown: number;
  readonly notApplicable: number;
  readonly severityCounts: SeverityCounts;
}

/* ------------------------------------------------------------------ *
 * Capability interfaces — injected, never imported
 * ------------------------------------------------------------------ */

export interface FetchResponse {
  readonly url: string;
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
  readonly bytes: number;
  readonly redirectChain: readonly string[];
  readonly truncated?: boolean;
  readonly fetchedAt?: string;
}

/**
 * The only network capability the core is given. Implementations must enforce
 * SSRF policy and hop limits; the core never constructs a raw request itself.
 */
export interface HttpFetcher {
  fetchText(url: string, options?: { readonly maxBytes?: number; readonly isAllowed?: (url: string) => boolean | Promise<boolean> }): Promise<FetchResponse>;
  probe(url: string, method: "GET" | "HEAD", options?: {
    readonly isAllowed?: (url: string) => boolean | Promise<boolean>;
    /** false: fail with HOST_BACKOFF_MESSAGE instead of waiting out a host's Retry-After. Default true. */
    readonly waitForBackoff?: boolean;
  }): Promise<{ readonly status: number; readonly redirectChain: readonly string[]; readonly contentType?: string; readonly finalUrl?: string }>;
}

/** Rendered/DOM evidence, supplied by PSI now and by a container later. */
export interface RenderEvidence {
  /** Additional viewport runs for the same requested page; children do not nest. */
  readonly additionalViews?: readonly RenderEvidence[];
  readonly url: string;
  readonly requestedUrl?: string;
  readonly strategy: "mobile" | "desktop";
  readonly lighthouseVersion: string;
  readonly fetchedAt: string;
  readonly consoleErrors: readonly {
    readonly source: string;
    readonly description: string;
    readonly sourceLocation?: SourceLocation;
  }[];
  readonly networkRequests: readonly {
    readonly url: string;
    readonly statusCode: number;
    readonly mimeType: string;
    readonly resourceType: string;
    readonly transferSize: number;
  }[];
  readonly labs: {
    readonly lcpMs?: number;
    readonly cls?: number;
    readonly tbtMs?: number;
  };
  readonly auditsPresent: readonly string[];
  readonly auditsMissing: readonly string[];
  readonly auditDetails?: Readonly<Record<string, {
    readonly numericValue?: number;
    readonly score?: number | null;
    readonly scoreDisplayMode?: string;
    readonly items?: readonly Record<string, unknown>[];
  }>>;
  readonly fieldMetrics?: FieldMetrics;
  readonly screenshots?: readonly ScreenshotReference[];
  /** Directly measured DOM evidence; browser captures never imply field CWV. */
  readonly browser?: {
    readonly blockedRequests?: number;
    readonly incompleteReason?: string;
    readonly viewport: { readonly width: number; readonly height: number; readonly strategy: "mobile" | "desktop" | "tablet" };
    readonly html: string;
    readonly text: string;
    readonly geometry: {
      readonly scrollWidth: number;
      readonly viewportWidth: number;
      readonly overflowElements: readonly { readonly selector: string; readonly x: number; readonly width: number }[];
      readonly smallText: readonly { readonly selector: string; readonly fontSize: number; readonly text: string }[];
      readonly smallTapTargets: readonly { readonly selector: string; readonly width: number; readonly height: number; readonly spacingExempt: boolean; readonly inlineTextExempt: boolean }[];
    };
    readonly screenshot?: { readonly ref?: string; readonly width: number; readonly height: number; readonly mimeType: "image/jpeg" };
  };
}

export interface FieldMetrics {
  readonly url: string;
  readonly collectionPeriod?: string;
  readonly lcpMs?: number;
  readonly inpMs?: number;
  readonly cls?: number;
}

export interface AuditCapabilities {
  readonly fetcher: HttpFetcher;
  /** Optional: absent means every rendered check reports `unknown`. */
  readonly renderEvidence?: (url: string) => Promise<RenderEvidence | null>;
  readonly fieldMetrics?: (url: string) => Promise<FieldMetrics | null>;
  readonly now: () => Date;
}

/** Result of proving that a discovered link is reachable. */
export interface LinkProbe {
  readonly url: string;
  /** `null` when the request failed at the transport level. */
  readonly status: number | null;
  readonly redirectChain: readonly string[];
  readonly internal: boolean;
  /** Not requested: robots.txt, the read-only policy or the store's rate limit excludes it. Reported as skipped, never as a failure. */
  readonly blocked?: boolean;
  readonly error?: string;
}

export interface AssetProbe {
  readonly url: string;
  readonly status: number | null;
  readonly blocked?: boolean;
  readonly error?: string;
  readonly contentType?: string;
  readonly finalUrl?: string;
}

/** What a check evaluator receives. Pure data plus injected capabilities. */
export interface AuditContext {
  readonly target: string;
  readonly origin: string;
  readonly pages: readonly ParsedPage[];
  readonly skipped: readonly SkippedPage[];
  /** Sitemap URLs that were discovered but not inspected, used for orphan checks. */
  readonly sitemapUrls: readonly string[];
  /** Collected before evaluation so checks stay synchronous and pure. */
  readonly linkProbes: readonly LinkProbe[];
  readonly assetProbes: readonly AssetProbe[];
  readonly renderEvidence: readonly RenderEvidence[];
  readonly fieldMetrics: readonly FieldMetrics[];
  /** True when a probe budget stopped collection early; findings stay honest. */
  readonly probesTruncated: boolean;
  readonly capabilities: AuditCapabilities;
  readonly budget: AuditBudget;
  readonly robots?: RobotsOutcome;
  readonly coverage?: Coverage;
  readonly renderFailures?: readonly { readonly url: string; readonly reason: string }[];
  readonly renderTargets?: readonly string[];
  readonly inventoryComplete?: boolean;
  readonly themeFiles?: readonly ThemeFileEvidence[];
  readonly themeFilesComplete?: boolean;
  readonly contentRules?: ContentRules;
  /** Shopify's own product records for sampled product pages; absent on stores without them. */
  readonly storefrontProducts?: readonly StorefrontProduct[];
}

/**
 * A sampled product page's record from Shopify's public read-only product JSON (`/products/<handle>.js`):
 * what the store actually sells at and has in stock. `absent` means the store has no such endpoint
 * (not Shopify, or the product is gone); `skipped` means robots.txt or the store's rate limit kept us out.
 */
export interface StorefrontProduct {
  readonly pageUrl: string;
  readonly status: "ok" | "absent" | "skipped" | "failed";
  readonly available?: boolean;
  /** Distinct variant prices in minor units (cents), as Shopify reports them. */
  readonly variantPrices?: readonly number[];
  readonly descriptionText?: string;
  readonly observedAt?: string;
  readonly reason?: string;
}

export interface ThemeFileEvidence {
  readonly key: string;
  readonly content: string;
  readonly observedAt: string;
}

export interface ContentRules {
  readonly placeholderStrings?: readonly string[];
  readonly disallowedWords?: readonly string[];
  readonly allowedWords?: readonly string[];
}

export interface AuditBudget {
  readonly maxPages: number;
  readonly maxPsiRuns: number;
  readonly maxDepth: number;
  /** Unique discovered links/assets that may be fetched to prove reachability. */
  readonly maxLinkProbes: number;
  readonly probeConcurrency: number;
  readonly maxTotalBytes?: number;
  readonly maxDurationMs?: number;
  readonly maxSitemaps?: number;
  readonly maxSitemapUrls?: number;
}

/**
 * What an evaluator returns. The runner wraps this into a `CheckResult` with the
 * definition's identity fields, so a check never restates its own id, category,
 * severity or rule version and the two cannot drift apart.
 */
export interface CheckOutcome {
  readonly status: CheckStatus;
  readonly counts: CheckCounts;
  readonly findings: readonly Finding[];
  /** Required when status is `unknown`. */
  readonly unknownReason?: string;
}

/** Applies to a page kind and to the evidence that is actually available. */
export type Applicability = (context: AuditContext) => boolean;

export interface CheckDefinition {
  readonly id: string;
  readonly category: Category;
  readonly class: FindingClass;
  readonly severity: Severity;
  readonly weight: number;
  readonly tags: readonly string[];
  readonly applicability: Applicability;
  /** Evidence that must exist, or the check resolves to `unknown`. */
  readonly requiredEvidence: readonly EvidenceSource[];
  readonly countUnit: string;
  readonly ruleVersion: number;
  readonly fixTemplateId?: string;
  readonly evaluate: (context: AuditContext) => CheckOutcome;
}

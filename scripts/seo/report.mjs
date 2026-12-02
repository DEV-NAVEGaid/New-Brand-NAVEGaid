/**
 * Report builder for the NAVEGAID SEO audit.
 *
 * Reads the crawl / PSI / CrUX / Search Console artifacts, applies the issue
 * taxonomy, and writes the four deliverables:
 *
 *   docs/seo/technical.csv       — one row per (URL, issue code), stable IDs
 *   docs/seo/action-plan.csv     — one row per issue code, prioritised
 *   docs/seo/baseline.csv        — the pre-fix snapshot a later pass diffs
 *   docs/seo/page-structure.csv  — rewritten with Severity / Suggested Fix /
 *                                  File Reference filled in
 *
 * A missing input file means "that source did not run": the report then emits
 * the findings the available sources support instead of inventing data.
 *
 * Usage: node scripts/seo/report.mjs
 */

import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readCsv, readCsvWithHeader, writeCsv } from "./lib/csv.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..", "..");
const DOCS = join(ROOT, "docs", "seo");

const PATHS = {
  pageStructure: join(DOCS, "page-structure.csv"),
  pageMap: join(DOCS, "page-map.csv"),
  psi: join(DOCS, "core-web-vitals.csv"),
  crux: join(DOCS, "crux-field.csv"),
  gscPages: join(DOCS, "gsc-pages.csv"),
  gscInspection: join(DOCS, "gsc-inspection.csv"),
  hreflangEdges: join(DOCS, "hreflang-edges.csv"),
  sitemap: join(DOCS, "sitemap-urls.csv"),
  technical: join(DOCS, "technical.csv"),
  actionPlan: join(DOCS, "action-plan.csv"),
  baseline: join(DOCS, "baseline.csv"),
  baselineHistory: join(DOCS, "baseline-history.csv"),
};

const SEVERITY_ORDER = ["Critical", "High", "Medium", "Low", "Info"];
const PRIORITY_BY_SEVERITY = { Critical: "P1", High: "P2", Medium: "P3", Low: "P4", Info: "P4" };

/** Columns the report must be able to fill; the crawler owns the full schema,
 * so it is read from the file rather than duplicated here. */
const REQUIRED_PAGE_STRUCTURE_COLUMNS = [
  "Severity", "Suggested Fix", "Target Keyword", "File Reference", "Status",
];

const TECHNICAL_HEADER = [
  "ID", "Scope/URL", "Locale", "Page Type", "Issue Code", "Issue", "Category",
  "Severity", "Evidence", "Tool Source", "Recommended Fix", "Effort", "Owner",
  "Status", "Notes",
];

const ACTION_PLAN_HEADER = [
  "Priority", "Action", "Category", "Severity", "Issue Codes", "Affected URLs",
  "Sample URLs", "Impact", "Effort", "Owner", "Status", "Notes",
];

const BASELINE_HEADER = [
  "Section", "Metric", "Value", "Previous Period", "Change", "Source", "Date Range", "Notes",
];

/** The issue taxonomy: every code maps to one category, one default severity,
 * one effort estimate and one file-anchored fix. */
const CODES = {
  HTTP_ERROR: {
    title: "Page does not return 2xx",
    category: "Crawlability", severity: "Critical", effort: "M", tool: "crawl",
    fix: "Investigate {url} — crawler got {value}. Confirm the route exists or add a 301 to the canonical target in next.config.ts.",
    action: "Investigate {url} — the crawler did not get a 2xx. Confirm each route exists or add a 301 to its canonical target in next.config.ts.",
  },
  REDIRECT_CHAIN: {
    title: "URL redirects before serving content",
    category: "Crawlability", severity: "High", effort: "L", tool: "crawl",
    fix: "Update docs/seo/urls.txt to the final URL {value} and, if the redirect is a permanent move, keep the next.config.ts rule.",
    action: "Point docs/seo/urls.txt at the final URL for {url} and keep the next.config.ts rule only where the move is permanent.",
  },
  REDIRECT_TEMPORARY: {
    title: "Temporary redirect on a URL Google serves",
    category: "Crawlability", severity: "High", effort: "M", tool: "crawl",
    fix: "{url} answers {value}, a temporary redirect, to {value2}. Google keeps temporary redirects in the index and splits ranking signals instead of consolidating them. The locale redirect comes from src/i18n/routing.ts via src/proxy.ts: make the default-locale redirect permanent (308), or set localeDetection:false so next-intl always redirects to the default locale.",
    action: "Make the locale redirect permanent (308) or set localeDetection:false so next-intl always redirects to the default locale, so Google stops indexing the unprefixed URL. Affected: {url}.",
  },
  NO_H1: {
    title: "No H1 on the page",
    category: "Headings", severity: "Critical", effort: "M", tool: "crawl",
    fix: "Add exactly one <h1> to the hero of {pageFile} ({h1Hint}). Currently rendered markup has no level-1 heading.",
    action: "Add exactly one <h1> to the hero of each of {url} — {h1File}.",
  },
  MULTI_H1: {
    title: "Multiple H1 on the page",
    category: "Headings", severity: "High", effort: "M", tool: "crawl",
    fix: "Keep one <h1> in {h1File} and demote the remaining {value} level-1 headings to <h2>.",
    action: "Keep one <h1> per page in {h1File} and demote the extra level-1 headings to <h2>.",
  },
  H1_NOT_FIRST: {
    title: "H1 is not the first heading",
    category: "Headings", severity: "Medium", effort: "S", tool: "crawl",
    fix: "Move the single <h1> in {h1File} above the first sub-heading in the rendered order.",
  },
  LEVEL_SKIP: {
    title: "Heading levels skip",
    category: "Headings", severity: "High", effort: "S", tool: "crawl",
    fix: "Fix heading order in the component that emits the jump ({value}): retarget the deeper heading to prevLevel + 1; levels must not skip.",
    action: "Fix heading order in the components that emit the jumps ({url}, detail per URL in the Evidence column): retarget each deeper heading to prevLevel + 1; levels must not skip.",
  },
  DUP_HEADING_IN_PAGE: {
    title: "Duplicate heading text within the page",
    category: "Headings", severity: "Low", effort: "S", tool: "crawl",
    fix: "Two headings share the same text on {url}; differentiate them or convert the repeated one to non-heading markup.",
  },
  LANG_MISMATCH: {
    title: "html lang does not match the page locale",
    category: "Internationalisation", severity: "Critical", effort: "S", tool: "crawl",
    fix: "src/app/layout.tsx hardcodes lang=\"en\"; read the active locale (getLocale() from next-intl/server — the layout is already async) and render <html lang=\"{locale}\">.",
    action: "src/app/layout.tsx hardcodes lang=\"en\"; read the active locale (getLocale() from next-intl/server — the layout is already async) and render the locale on the <html> element for {url}.",
  },
  TITLE_MISSING: {
    title: "Meta title missing",
    category: "Metadata", severity: "Critical", effort: "M", tool: "crawl",
    fix: "Add a Metadata.*.title value for {pageFile} and consume it in that route's generateMetadata.",
  },
  TITLE_DUP: {
    title: "Meta title duplicated across URLs",
    category: "Metadata", severity: "Critical", effort: "M", tool: "crawl",
    fix: "Identical title on {value2}; give each URL a unique title in messages/{locale}.json under Metadata.",
    action: "Give each of {url} a unique title in messages/{locale}.json under Metadata.",
  },
  TITLE_LONG: {
    title: "Meta title longer than 60 characters",
    category: "Metadata", severity: "Medium", effort: "S", tool: "crawl",
    fix: "Shorten the Metadata. title for {pageFile} to <= 60 chars; the root template \"%s | NAVEGaid\" adds 11 chars, and titles that already end in \"| NAVEGaid\" get the brand twice.",
  },
  TITLE_SHORT: {
    title: "Meta title shorter than 30 characters",
    category: "Metadata", severity: "Low", effort: "S", tool: "crawl",
    fix: "Expand the Metadata. title for {pageFile} to 30-60 chars with the page's primary phrase.",
  },
  DESC_MISSING: {
    title: "Meta description missing",
    category: "Metadata", severity: "Critical", effort: "M", tool: "crawl",
    fix: "Add Metadata.*.description for {pageFile} and reference it in generateMetadata.",
  },
  DESC_DUP: {
    title: "Meta description duplicated across URLs",
    category: "Metadata", severity: "High", effort: "M", tool: "crawl",
    fix: "Duplicate description shared with {value2}; write distinct descriptions in messages/{locale}.json.",
    action: "Write a distinct description for each of {url} in messages/{locale}.json.",
  },
  DESC_LONG: {
    title: "Meta description longer than 160 characters",
    category: "Metadata", severity: "Medium", effort: "S", tool: "crawl",
    fix: "Trim the Metadata. description for {pageFile} to <= 160 chars.",
  },
  DESC_SHORT: {
    title: "Meta description shorter than 70 characters",
    category: "Metadata", severity: "Low", effort: "S", tool: "crawl",
    fix: "Extend the Metadata. description for {pageFile} to 70-160 chars.",
  },
  CANONICAL_MISSING: {
    title: "No rel=canonical",
    category: "Indexability", severity: "Critical", effort: "S", tool: "crawl",
    fix: "Emit alternates.canonical in {pageFile}'s metadata (the campaign layouts under src/app/(campaigns)/plugins/*/layout.tsx export a static metadata object with none).",
    action: "Emit alternates.canonical in the metadata of {url} ({pageFile}); the campaign layouts under src/app/(campaigns)/plugins/*/layout.tsx export a static metadata object with none.",
  },
  CANONICAL_MISMATCH: {
    title: "Canonical points at another URL",
    category: "Indexability", severity: "Critical", effort: "M", tool: "crawl",
    fix: "Canonical points at {value} instead of {url}; correct alternates.canonical in {pageFile} or let the redirect resolve.",
    action: "Point each page's alternates.canonical at its own URL ({url}); the wrong targets are in the Evidence column.",
  },
  HREFLANG_MISSING: {
    title: "Incomplete hreflang set",
    category: "Internationalisation", severity: "High", effort: "M", tool: "crawl",
    fix: "Add alternates.languages (en, de, x-default) to {pageFile}'s metadata so all three anchors are emitted.",
  },
  HREFLANG_NONRECIPROCAL: {
    title: "hreflang alternate does not link back",
    category: "Internationalisation", severity: "High", effort: "M", tool: "crawl",
    fix: "{value} does not link back to {url}; make the hreflang set reciprocal in both routes' metadata.",
    action: "Make the hreflang alternates reciprocal in both routes' metadata for {url}; the missing back-links are in the Evidence column.",
  },
  NOINDEX_INDEXABLE: {
    title: "noindex on a sitemap URL",
    category: "Indexability", severity: "Critical", effort: "S", tool: "crawl",
    fix: "Remove robots.index:false from the metadata of {pageFile} or drop the URL from src/app/sitemap.xml/route.ts.",
  },
  SITEMAP_MISSING_URL: {
    title: "Indexable URL missing from sitemap.xml",
    category: "Indexability", severity: "High", effort: "S", tool: "crawl",
    fix: "Add {url} to the route list in src/app/sitemap.xml/route.ts.",
  },
  SITEMAP_STALE: {
    title: "sitemap.xml lists a URL that errors",
    category: "Indexability", severity: "Critical", effort: "S", tool: "crawl",
    fix: "Remove or fix {url} in src/app/sitemap.xml/route.ts.",
  },
  IMG_ALT_MISSING: {
    title: "Image without alt attribute",
    category: "Images", severity: "High", effort: "S", tool: "crawl",
    fix: "Add a descriptive alt to the {value} image(s) in {pageFile}.",
    action: "Add descriptive alt text to the images on {url} (counts and components per URL in the Evidence column).",
  },
  IMG_ALT_EMPTY_REVIEW: {
    title: "Image with empty alt (review needed)",
    category: "Images", severity: "Info", effort: "S", tool: "crawl",
    fix: "{value} image(s) carry alt=\"\". Decorative images beside visible text need no change; only change this where the image carries information absent from adjacent text.",
    action: "Confirm that the alt=\"\" images on {url} are decorative; add alt text where an image carries information absent from adjacent text.",
  },
  JSONLD_MISSING: {
    title: "No JSON-LD structured data",
    category: "Structured data", severity: "Medium", effort: "M", tool: "crawl",
    fix: "Add route-appropriate JSON-LD (Service/FAQPage/BreadcrumbList) to {pageFile}; only the root layout and selected routes emit it today.",
  },
  JSONLD_INVALID: {
    title: "Malformed JSON-LD payload",
    category: "Structured data", severity: "High", effort: "S", tool: "crawl",
    fix: "Fix the malformed JSON-LD payload in {pageFile} ({value}).",
    action: "Fix the malformed JSON-LD payloads on {url}; the parse errors are in the Evidence column.",
  },
  VIEWPORT_MISSING: {
    title: "No viewport meta",
    category: "Mobile", severity: "High", effort: "S", tool: "crawl",
    fix: "Re-add the Next.js default viewport export in {pageFile}'s metadata; a missing viewport meta breaks mobile rendering.",
  },
  OG_IMAGE_MISSING: {
    title: "No og:image",
    category: "Social", severity: "Low", effort: "S", tool: "crawl",
    fix: "Add openGraph.images to {pageFile}'s metadata.",
    action: "Add openGraph.images to the metadata of {url} ({pageFile}).",
  },
  CWV_LCP_POOR: {
    title: "Mobile LCP above 4.0 s",
    category: "Performance", severity: "Critical", effort: "M", tool: "psi",
    fix: "Mobile LCP is {value}. Work the opportunities PSI measured for this URL (the Top Opportunities column in core-web-vitals.csv), starting with anything blocking the hero image, then re-measure with npm run seo:psi.",
    action: "Reduce the LCP delivery cost on {url} and re-measure with npm run seo:psi; PSI's measured opportunities are in the Top Opportunities column of core-web-vitals.csv.",
  },
  CWV_LCP_NI: {
    title: "Mobile LCP between 2.5 s and 4.0 s",
    category: "Performance", severity: "Medium", effort: "M", tool: "psi",
    fix: "Mobile LCP is {value}. Work the opportunities PSI measured for this URL (the Top Opportunities column in core-web-vitals.csv), starting with anything blocking the hero image, then re-measure with npm run seo:psi.",
    action: "Reduce the LCP delivery cost on {url} and re-measure with npm run seo:psi; PSI's measured opportunities are in the Top Opportunities column of core-web-vitals.csv.",
  },
  CWV_CLS_POOR: {
    title: "Mobile CLS above 0.25",
    category: "Performance", severity: "Critical", effort: "M", tool: "psi",
    fix: "Reserve layout space for the shifting element: {value}.",
    action: "Reserve layout space for the shifting elements on {url}; PSI opportunities are in core-web-vitals.csv.",
  },
  CWV_CLS_NI: {
    title: "Mobile CLS between 0.1 and 0.25",
    category: "Performance", severity: "Medium", effort: "M", tool: "psi",
    fix: "Reserve layout space for the shifting element: {value}.",
    action: "Reserve layout space for the shifting elements on {url}; PSI opportunities are in core-web-vitals.csv.",
  },
  CWV_TBT_POOR: {
    title: "Mobile total blocking time above 600 ms",
    category: "Performance", severity: "High", effort: "M", tool: "psi",
    fix: "Long main-thread tasks; PSI opportunities: {value}.",
    action: "Break up the long main-thread tasks on {url} and re-measure with npm run seo:psi; opportunities are in core-web-vitals.csv.",
  },
  PSI_PERF_POOR: {
    title: "Mobile Lighthouse performance score below 50",
    category: "Performance", severity: "High", effort: "M", tool: "psi",
    fix: "Optimise per PSI opportunities: {value}.",
    action: "Work through the PSI opportunities on {url} (Top Opportunities column in core-web-vitals.csv).",
  },
  PSI_PERF_NI: {
    title: "Mobile Lighthouse performance score 50-89",
    category: "Performance", severity: "Medium", effort: "M", tool: "psi",
    fix: "Optimise per PSI opportunities: {value}.",
    action: "Work through the PSI opportunities on {url} (Top Opportunities column in core-web-vitals.csv).",
  },
  PSI_SEO_LOW: {
    title: "Lighthouse SEO score below 90",
    category: "Metadata", severity: "High", effort: "M", tool: "psi",
    fix: "Address the failing Lighthouse SEO audits: {value}.",
    action: "Fix the failing Lighthouse SEO audits on {url} (listed per URL in the Evidence column).",
  },
  PSI_A11Y_LOW: {
    title: "Lighthouse accessibility score below 90",
    category: "Accessibility", severity: "Medium", effort: "M", tool: "psi",
    fix: "Address the failing Lighthouse accessibility audits: {value}.",
    action: "Fix the failing Lighthouse accessibility audits on {url} (listed per URL in the Evidence column).",
  },
  GSC_NOT_INDEXED: {
    title: "URL not indexed by Google",
    category: "Indexability", severity: "High", effort: "M", tool: "gsc",
    fix: "GSC reports {value} for {url}; resolve the reported cause then re-inspect.",
    action: "Resolve the Search Console coverage state for {url}, then re-inspect; the states are in the Evidence column.",
  },
  GSC_CANONICAL_DIFFERS: {
    title: "Google canonical differs from declared canonical",
    category: "Indexability", severity: "High", effort: "M", tool: "gsc",
    fix: "Google chose {value}; align the declared canonical or the internal linking that feeds it.",
    action: "Align the declared canonical or the internal linking that feeds it so Google accepts the declared URL on {url}; Google's picks are in the Evidence column.",
  },
  GSC_LOW_CTR: {
    title: "Impressions without clicks",
    category: "Metadata", severity: "Medium", effort: "M", tool: "gsc",
    fix: "Impressions {value} at CTR {value2}; rewrite the title/description to match the query intent shown in gsc-queries.csv.",
    action: "Rewrite the titles and descriptions of {url} to match the query intent in gsc-queries.csv; impressions and CTR are per URL in the Evidence column.",
  },
  GSC_STRIKING_DISTANCE: {
    title: "Ranking positions 5-20",
    category: "Content", severity: "Medium", effort: "L", tool: "gsc",
    fix: "Positions 5-20 for {value} impressions; strengthen on-page coverage for the matching queries in gsc-queries.csv.",
    action: "Strengthen on-page coverage on {url} for the matching queries in gsc-queries.csv; positions and impressions are per URL in the Evidence column.",
  },
  CRUX_NO_DATA: {
    title: "No CrUX field data",
    category: "Performance", severity: "Info", effort: "S", tool: "crux",
    fix: "No field data available; rely on the lab row in core-web-vitals.csv.",
  },
};

const render = (template, vars) =>
  template.replace(/\{(\w+)\}/g, (_, key) => vars[key] ?? "");

/** The aggregated action row only fills the slots that describe the group;
 * tokens that belong to the implementation (`messages/{locale}.json`) stay. */
const ACTION_SLOTS = new Set(["url", "pageFile", "h1File"]);
const renderAction = (template, vars) =>
  template.replace(/\{(\w+)\}/g, (match, key) =>
    ACTION_SLOTS.has(key) ? vars[key] ?? "" : match,
  );

const num = (value) => (value === "" || value == null ? NaN : Number(value));
const isError = (status) => status === "ERR" || num(status) >= 400;
const normalize = (value) => value.replace(/\/$/, "");

/** The inspection API returns `*_STATE_UNSPECIFIED` for URLs it never fetched,
 * which is noise in an evidence string. */
const isSpecified = (value) => Boolean(value) && !/_UNSPECIFIED$/.test(value);

/** Coverage states that stop a URL from ranking as itself: an explicit
 * exclusion, or Google having no record / a different canonical for it. */
const CRITICAL_COVERAGE_STATES = [
  "error",
  "blocked",
  "excluded",
  "unknown to google",
  "duplicate without user-selected canonical",
];

function localeOf(url) {
  const pathname = new URL(url).pathname;
  if (pathname === "/de" || pathname.startsWith("/de/")) return "de";
  if (pathname === "/en" || pathname.startsWith("/en/")) return "en";
  return "x-default";
}

/** page-map.csv lists one row per route using the `/en` path; `/de/...` resolves
 * to the mirrored `/en` row, which names the same source files. */
function resolveFromMap(rows, pathname) {
  const key = pathname.replace(/^\/(en|de)(?=\/|$)/, "/en");
  for (const row of rows ?? []) {
    for (const candidate of row["URL Path"].split(",").map((part) => part.trim())) {
      if (!candidate.startsWith("/")) continue;
      if (candidate.endsWith("<slug>")) {
        const base = candidate.replace(/<slug>$/, "");
        if (key.startsWith(base) && key !== base.replace(/\/$/, "")) return row;
      } else if (key === candidate || key === `${candidate}/`) {
        return row;
      }
    }
  }
  return null;
}

function median(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return "";
  const middle = Math.floor(sorted.length / 2);
  const value =
    sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

/** Groups rows by a column and returns the groups that repeat across distinct URLs. */
function duplicates(rows, column) {
  const groups = new Map();
  for (const row of rows) {
    const key = row[column].trim();
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row.URL);
  }
  const out = new Map();
  for (const [key, urls] of groups) {
    if (new Set(urls).size > 1) out.set(key, [...new Set(urls)]);
  }
  return out;
}

function groupFindings(findings) {
  const byCode = new Map();
  for (const finding of findings) {
    if (!byCode.has(finding.code)) byCode.set(finding.code, []);
    byCode.get(finding.code).push(finding);
  }
  return byCode;
}

/** File-anchor wording for the one-row-per-code action plan. */
function summarizeFiles(values) {
  const unique = [...new Set(values.map((value) => value.trim()).filter((value) => value && value !== "none"))];
  if (!unique.length) return "no component identified yet — see docs/seo/page-map.csv";
  if (unique.length <= 3) return unique.join("; ");
  return `${unique.slice(0, 2).join("; ")}; … (${unique.length} files)`;
}

function buildFindings({ pages, pageMap, psi, crux, gscPages, gscInspection, hreflangEdges, sitemap }) {
  const findings = [];

  const contextFor = (url) => {
    const matched = resolveFromMap(pageMap, new URL(url).pathname);
    const page = pages.find((row) => row.URL === url);
    const h1File = matched?.["H1 File"] ?? "";
    const pageFile = matched?.["Page File"] ?? "";
    const status = num(page?.["HTTP Status"]);
    return {
      url,
      locale: localeOf(url),
      pageType: page?.["Page Type"] ?? matched?.["Page Type"] ?? "",
      // A noun phrase instead of "": a path the map does not cover must still
      // read as a sentence ("Emit ... in the route component's metadata") rather
      // than leave a blank anchor ("Add a title value for  and ...").
      pageFile: pageFile || "the route component",
      hasPageFile: Boolean(pageFile),
      // Only a URL that serves a document is expected to have a source row of
      // its own; a redirect row resolves to the page it forwards to.
      expectsPageFile: status >= 200 && status < 300,
      h1File,
      h1Hint: h1File && h1File !== "none"
        ? `H1 currently lives at ${h1File}`
        : "no component renders an H1 for this route yet — see the Notes column in docs/seo/page-map.csv",
    };
  };

  const add = (code, url, { evidence, severity, vars = {}, impact, notes = "", tool }) => {
    const spec = CODES[code];
    const context = contextFor(url);
    const existing = findings.find(
      (finding) => finding.code === code && finding.url === url,
    );
    if (existing) {
      if (!existing.evidence.includes(evidence)) existing.evidence += `; ${evidence}`;
      return;
    }
    findings.push({
      code,
      ...spec,
      tool: tool ?? spec.tool,
      severity: severity ?? spec.severity,
      url,
      locale: context.locale,
      pageType: context.pageType,
      pageFile: context.pageFile,
      h1File: context.h1File,
      h1Hint: context.h1Hint,
      evidence,
      impact,
      notes: context.expectsPageFile && !context.hasPageFile
        ? [notes, "docs/seo/page-map.csv has no row for this path; the file reference is generic."]
            .filter(Boolean)
            .join(" ")
        : notes,
      vars,
      fix: render(spec.fix, {
        url,
        pageFile: context.pageFile,
        h1File: context.h1File,
        h1Hint: context.h1Hint,
        locale: context.locale,
        ...vars,
      }),
    });
  };

  // An empty sitemap file means the crawl's sitemap step failed, not that the
  // site publishes no URLs; the source-health check in main() warns about it and
  // SITEMAP_MISSING_URL stays suppressed for every page.
  const sitemapLocs = new Set((sitemap ?? []).map((row) => normalize(row.URL)));
  // Duplicate metadata must be judged on pages that actually serve a document:
  // a redirect row's title/description belong to its destination.
  const renderedPages = pages.filter((row) => {
    const code = num(row["HTTP Status"]);
    return code >= 200 && code < 300 && !row["Scannability Issues"].includes("render-error:");
  });
  const titleGroups = duplicates(renderedPages, "Title");
  const descGroups = duplicates(renderedPages, "Meta Description");

  for (const row of pages) {
    const url = row.URL;
    const status = row["HTTP Status"];
    const statusCode = num(status);
    const is2xx = statusCode >= 200 && statusCode < 300;
    const rendered = !row["Scannability Issues"].includes("render-error:");
    const chainEndedBadly = /\(HTTP [45]\d\d\)/.test(row["Redirect Chain"]);

    if (isError(status) || chainEndedBadly) {
      add("HTTP_ERROR", url, {
        evidence: chainEndedBadly
          ? `redirect chain ends in an error: ${row["Redirect Chain"]}`
          : `HTTP Status = ${status}`,
        vars: { value: chainEndedBadly ? row["Redirect Chain"] : status },
      });
    }
    if (row["Redirect Chain"]) {
      // 307/302 keep the source URL in Google's index; 308/301 move it.
      const temporary = statusCode === 302 || statusCode === 307;
      if (temporary) {
        add("REDIRECT_TEMPORARY", url, {
          evidence: `${status} ${url} -> ${row["Final URL"]}`,
          vars: { value: String(status), value2: row["Final URL"] },
        });
      } else {
        add("REDIRECT_CHAIN", url, {
          evidence: row["Redirect Chain"],
          vars: { value: row["Final URL"] || row["Redirect Chain"] },
        });
      }
    }

    // Everything below describes the rendered document, so it only applies to
    // URLs that served one: a redirect row's DOM is the destination's.
    if (!rendered || !is2xx) continue;

    const h1Count = num(row["H1 Count"]);
    if (h1Count === 0) {
      add("NO_H1", url, { evidence: "H1 Count = 0" });
    } else if (h1Count > 1) {
      add("MULTI_H1", url, {
        evidence: `H1 Count = ${h1Count}; H1 Text = ${row["H1 Text"]}`,
        vars: { value: String(h1Count - 1) },
      });
    }
    if (row["Heading Issues"].includes("H1 not first heading")) {
      add("H1_NOT_FIRST", url, {
        evidence: `First heading level <> 1; H1 Text = ${row["H1 Text"]}`,
      });
    }
    if (row["Level Skips"]) {
      add("LEVEL_SKIP", url, {
        evidence: row["Level Skips"],
        vars: { value: row["Level Skips"] },
      });
    }
    const duplicatesInPage = /duplicate headings: ([^;]+)/.exec(row["Heading Issues"])?.[1];
    if (duplicatesInPage) {
      add("DUP_HEADING_IN_PAGE", url, { evidence: `duplicate headings: ${duplicatesInPage}` });
    }

    if (row.Locale !== "x-default" && row["HTML Lang"] !== row.Locale) {
      add("LANG_MISMATCH", url, {
        evidence: `html lang="${row["HTML Lang"]}" on locale ${row.Locale}`,
        vars: { value: row["HTML Lang"] },
      });
    }

    const title = row.Title.trim();
    if (!title) {
      add("TITLE_MISSING", url, { evidence: "no <title> content" });
    } else {
      const length = num(row["Title Length"]);
      if (length > 60) add("TITLE_LONG", url, { evidence: `${length} chars: ${title}` });
      if (length < 30) add("TITLE_SHORT", url, { evidence: `${length} chars: ${title}` });
    }
    for (const [value, urls] of titleGroups) {
      if (urls.includes(url)) {
        add("TITLE_DUP", url, {
          evidence: `"${value}" shared by ${urls.length} URLs`,
          vars: { value2: urls.filter((other) => other !== url).join(", ") },
        });
      }
    }

    const description = row["Meta Description"].trim();
    if (!description) {
      add("DESC_MISSING", url, { evidence: "no meta description" });
    } else {
      const length = num(row["Meta Desc Length"]);
      if (length > 160) add("DESC_LONG", url, { evidence: `${length} chars` });
      if (length < 70) add("DESC_SHORT", url, { evidence: `${length} chars` });
    }
    for (const [value, urls] of descGroups) {
      if (urls.includes(url)) {
        add("DESC_DUP", url, {
          evidence: `${value.length} chars shared by ${urls.length} URLs`,
          vars: { value2: urls.filter((other) => other !== url).join(", ") },
        });
      }
    }

    if (!isError(status) && !row.Canonical) {
      add("CANONICAL_MISSING", url, { evidence: "no rel=canonical" });
    }
    if (row["Canonical Self"] === "no") {
      add("CANONICAL_MISMATCH", url, {
        evidence: `canonical = ${row.Canonical}`,
        vars: { value: row.Canonical },
      });
    }

    if (row.Locale !== "x-default" && num(row["Hreflang Count"]) < 3) {
      add("HREFLANG_MISSING", url, {
        evidence: `hreflang count = ${row["Hreflang Count"]} (${row["Hreflang Codes"] || "none"})`,
      });
    }

    const noindex = row["Robots Meta"].toLowerCase().includes("noindex");
    if (noindex && sitemapLocs.has(normalize(url))) {
      add("NOINDEX_INDEXABLE", url, { evidence: `robots = ${row["Robots Meta"]}` });
    }
    if (sitemapLocs.size && !isError(status) && !noindex && !sitemapLocs.has(normalize(url))) {
      add("SITEMAP_MISSING_URL", url, { evidence: "absent from sitemap.xml" });
    }

    if (num(row["Missing Alt Count"]) > 0) {
      add("IMG_ALT_MISSING", url, {
        evidence: `${row["Missing Alt Count"]} of ${row["Img Count"]} images lack alt`,
        vars: { value: row["Missing Alt Count"] },
      });
    }
    if (num(row["Empty Alt Count"]) > 0) {
      add("IMG_ALT_EMPTY_REVIEW", url, {
        evidence: `${row["Empty Alt Count"]} image(s) with alt=""`,
        vars: { value: row["Empty Alt Count"] },
      });
    }

    if (!row["JSON-LD Types"]) {
      add("JSONLD_MISSING", url, { evidence: "no application/ld+json block" });
    }
    const invalid = row["JSON-LD Types"]
      .split(", ")
      .filter((value) => value.startsWith("invalid:"))
      .map((value) => value.slice("invalid:".length));
    if (invalid.length) {
      add("JSONLD_INVALID", url, {
        evidence: invalid.join("; "),
        vars: { value: invalid.join("; ") },
      });
    }

    if (!row.Viewport) {
      add("VIEWPORT_MISSING", url, { evidence: "no name=\"viewport\" meta" });
    }
    if (!row["OG Image"]) {
      add("OG_IMAGE_MISSING", url, { evidence: "no og:image" });
    }
  }

  for (const edge of hreflangEdges ?? []) {
    if (edge.Reciprocal !== "no") continue;
    add("HREFLANG_NONRECIPROCAL", edge.URL, {
      evidence: `${edge.Target} (hreflang=${edge.Hreflang}) does not link back`,
      vars: { value: edge.Target },
    });
  }

  for (const row of sitemap ?? []) {
    if (!isError(row["HTTP Status"])) continue;
    add("SITEMAP_STALE", row.URL, {
      evidence: `sitemap <loc> returned ${row["HTTP Status"]}`,
    });
  }

  const failingAudits = (row, category) =>
    (row["Failing Audits"] ?? "")
      .split("; ")
      .find((entry) => entry.startsWith(`${category}:`))
      ?.slice(category.length + 1)
      .trim() ?? "";

  for (const row of psi ?? []) {
    if (row.Strategy !== "mobile" || row.Status !== "ok") continue;
    const url = row.URL;
    const lcp = num(row["LCP (s)"]);
    const cls = num(row.CLS);
    const tbt = num(row["TBT (ms)"]);
    const performance = num(row["Performance Score"]);
    const seo = num(row["SEO Score"]);
    const accessibility = num(row["Accessibility Score"]);
    const opportunities = row["Top Opportunities"] || failingAudits(row, "performance");

    if (lcp > 4) {
      add("CWV_LCP_POOR", url, {
        evidence: `LCP ${row["LCP (s)"]} s; PSI opportunities: ${opportunities || "none above 200 ms"}`,
        vars: { value: `${row["LCP (s)"]} s` },
      });
    } else if (lcp >= 2.5) {
      add("CWV_LCP_NI", url, {
        evidence: `LCP ${row["LCP (s)"]} s; PSI opportunities: ${opportunities || "none above 200 ms"}`,
        vars: { value: `${row["LCP (s)"]} s` },
      });
    }
    if (cls > 0.25) {
      add("CWV_CLS_POOR", url, { evidence: `CLS ${row.CLS}`, vars: { value: opportunities } });
    } else if (cls >= 0.1) {
      add("CWV_CLS_NI", url, { evidence: `CLS ${row.CLS}`, vars: { value: opportunities } });
    }
    if (tbt > 600) {
      add("CWV_TBT_POOR", url, { evidence: `TBT ${row["TBT (ms)"]} ms`, vars: { value: opportunities } });
    }
    if (performance < 50) {
      add("PSI_PERF_POOR", url, { evidence: `performance score ${row["Performance Score"]}`, vars: { value: opportunities } });
    } else if (performance < 90) {
      add("PSI_PERF_NI", url, { evidence: `performance score ${row["Performance Score"]}`, vars: { value: opportunities } });
    }
    if (seo < 90) {
      add("PSI_SEO_LOW", url, {
        evidence: `SEO score ${row["SEO Score"]}`,
        vars: { value: failingAudits(row, "seo") || "see the SEO category in core-web-vitals.csv" },
      });
    }
    if (accessibility < 90) {
      add("PSI_A11Y_LOW", url, {
        evidence: `accessibility score ${row["Accessibility Score"]}`,
        vars: { value: failingAudits(row, "accessibility") || "see the accessibility category in core-web-vitals.csv" },
      });
    }
  }

  const cruxRows = crux ?? [];
  const withoutFieldData = [
    ...new Set(cruxRows.filter((row) => row.Status === "no-data").map((row) => row.URL)),
  ];
  const withFieldData = cruxRows.filter((row) => row.Status === "ok").length;
  // A lookup that errored (API not enabled for the key, invalid metric name) is
  // not the same as a site with no field data, and an all-error batch would
  // otherwise produce no CRUX finding and no explanation at all.
  const erroredFieldData = cruxRows.filter((row) => String(row.Status).startsWith("error")).length;
  if (erroredFieldData) {
    console.warn(
      `  ${erroredFieldData} of ${cruxRows.length} CrUX lookup(s) failed — field data is unknown ` +
        "for those URLs, not absent for the site",
    );
  }

  if (withoutFieldData.length && !withFieldData && !erroredFieldData) {
    // Below CrUX's traffic threshold the whole site is missing field data; one
    // site-level finding explains that better than one row per URL.
    add("CRUX_NO_DATA", `https://${new URL(withoutFieldData[0]).hostname}`, {
      evidence: `no CrUX record for any of the ${withoutFieldData.length} audited URLs`,
      notes:
        "Site traffic is below the Chrome UX Report inclusion threshold (origin-level CrUX also returns no record), so real-user CWV cannot be measured from Google. Vercel Speed Insights or GA4 would supply it.",
    });
  } else {
    for (const url of withoutFieldData) {
      add("CRUX_NO_DATA", url, { evidence: "CrUX returned no record for this URL" });
    }
  }

  for (const row of gscPages ?? []) {
    const url = row.Page;
    const impressions = num(row.Impressions);
    const position = num(row.Position);
    const ctr = num(row.CTR);
    if (impressions >= 100 && ctr < 0.01) {
      add("GSC_LOW_CTR", url, {
        evidence: `${row.Impressions} impressions, CTR ${row.CTR}, position ${row.Position}`,
        vars: { value: row.Impressions, value2: `${(ctr * 100).toFixed(2)}%` },
        impact: impressions,
      });
    }
    if (position >= 5 && position <= 20 && impressions >= 20) {
      add("GSC_STRIKING_DISTANCE", url, {
        evidence: `position ${row.Position} on ${row.Impressions} impressions`,
        vars: { value: row.Impressions },
        impact: impressions,
      });
    }
  }

  const crawledCanonical = new Map(
    pages.filter((row) => row.Canonical).map((row) => [normalize(row.URL), row.Canonical]),
  );

  for (const row of gscInspection ?? []) {
    const url = row.URL;
    if (!url) continue;
    const verdict = row.Verdict.trim();
    // A URL whose inspection call failed is unknown, not un-indexed: the row
    // exists so the failure is visible, but it must not produce a finding.
    if (verdict.toUpperCase() === "ERROR") continue;
    const stateText = `${row["Coverage State"]} ${row["Page Fetch State"]}`.toLowerCase();

    if (verdict.toUpperCase() !== "PASS") {
      // "Unknown to Google" and "Duplicate without user-selected canonical" mean
      // the URL cannot rank as itself, which is the same outcome as an exclusion.
      const blocking = CRITICAL_COVERAGE_STATES.some((token) => stateText.includes(token));
      add("GSC_NOT_INDEXED", url, {
        evidence: [
          `verdict ${verdict || "(empty)"}`,
          row["Coverage State"] && `coverage: ${row["Coverage State"]}`,
          isSpecified(row["Page Fetch State"]) && `fetch: ${row["Page Fetch State"]}`,
          isSpecified(row["Robots Txt State"]) && `robots.txt: ${row["Robots Txt State"]}`,
          row["Last Crawl Time"] && `last crawl: ${row["Last Crawl Time"].slice(0, 10)}`,
        ]
          .filter(Boolean)
          .join("; "),
        severity: blocking ? "Critical" : undefined,
        vars: { value: row["Coverage State"] || verdict || "a non-indexable state" },
      });
    }

    // Google reports no "user canonical" when it picked its own target, so the
    // declared canonical comes from the crawl instead of from the API.
    const google = row["Google Canonical"].trim();
    const declared = row["User Canonical"].trim() || crawledCanonical.get(normalize(url)) || "";
    if (google && normalize(google) !== normalize(declared || url)) {
      add("GSC_CANONICAL_DIFFERS", url, {
        evidence: `Google canonical ${google} vs ${declared ? `declared ${declared}` : `inspected URL ${url}`}`,
        vars: { value: google },
      });
    }
  }

  return findings;
}

function writeTechnical(findings) {
  const sorted = [...findings].sort((a, b) => {
    const bySeverity =
      SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity);
    if (bySeverity) return bySeverity;
    const byImpact = (b.impact ?? 0) - (a.impact ?? 0);
    if (byImpact) return byImpact;
    const byUrl = a.url.localeCompare(b.url);
    if (byUrl) return byUrl;
    return a.code.localeCompare(b.code);
  });

  return sorted.map((finding, index) => ({
    ...finding,
    id: `T-${String(index + 1).padStart(3, "0")}`,
  }));
}

function writeActionPlan(rows) {
  const byCode = groupFindings(rows);
  return [...byCode.entries()]
    .map(([code, group]) => {
      const spec = CODES[code];
      const sample = group.slice(0, 5).map((finding) => finding.url);
      const isImpressionMetric = code === "GSC_LOW_CTR" || code === "GSC_STRIKING_DISTANCE";
      const impact = isImpressionMetric
        ? group.reduce((sum, finding) => sum + (finding.impact ?? 0), 0)
        : group.length;

      return {
        priority: PRIORITY_BY_SEVERITY[group[0].severity] ?? "P4",
        // The aggregated row keeps file anchors (identical for the whole group)
        // and drops per-URL values, which stay in the Evidence column.
        action: renderAction(spec.action ?? spec.fix, {
          url: group.length === 1 ? group[0].url : `<${group.length}> URLs`,
          pageFile: summarizeFiles(group.map((finding) => finding.pageFile)),
          h1File: summarizeFiles(group.map((finding) => finding.h1File)),
        }),
        category: spec.category,
        severity: group[0].severity,
        code,
        affected: group.length,
        sample,
        impact: isImpressionMetric ? `${impact} impressions` : String(impact),
        effort: spec.effort,
      };
    })
    .sort((a, b) => {
      const byPriority = a.priority.localeCompare(b.priority);
      if (byPriority) return byPriority;
      if (b.affected !== a.affected) return b.affected - a.affected;
      return a.code.localeCompare(b.code);
    });
}

function buildBaseline({ pages, psi, gscPages, gscInspection, findings, date }) {
  const counts = (code) => findings.filter((finding) => finding.code === code).length;
  const uniqueUrls = (code) =>
    new Set(findings.filter((finding) => finding.code === code).map((finding) => finding.url)).size;

  const mobile = (psi ?? []).filter((row) => row.Strategy === "mobile" && row.Status === "ok");
  const metric = (column) => median(mobile.map((row) => num(row[column])).filter(Number.isFinite));

  const clicks = (gscPages ?? []).reduce((sum, row) => sum + num(row.Clicks || 0), 0);
  const impressions = (gscPages ?? []).reduce((sum, row) => sum + num(row.Impressions || 0), 0);
  const window = gscPages?.[0] ? `${gscPages[0]["Start Date"]} → ${gscPages[0]["End Date"]}` : date;
  const noPsi = !mobile.length
    ? "No PSI data: PAGESPEED_API_KEY is not configured in .env.local."
    : "";
  const noGsc = !gscPages?.length ? "No Search Console data: GSC_SERVICE_ACCOUNT_PATH / GSC_PROPERTY are not configured." : "";
  const statusOf = (row) => num(row["HTTP Status"]);

  const redirecting = new Set(
    pages
      .filter((row) => statusOf(row) >= 300 && statusOf(row) < 400)
      .map((row) => normalize(row.URL)),
  );
  const impressionsOnRedirects = (gscPages ?? [])
    .filter((row) => redirecting.has(normalize(row.Page)))
    .reduce((sum, row) => sum + num(row.Impressions || 0), 0);

  const rows = [
    ["Crawl", "URLs audited", pages.length, "crawl", date],
    ["Crawl", "2xx", pages.filter((row) => statusOf(row) >= 200 && statusOf(row) < 300).length, "crawl", date],
    ["Crawl", "3xx", pages.filter((row) => statusOf(row) >= 300 && statusOf(row) < 400).length, "crawl", date],
    ["Crawl", "4xx+", pages.filter((row) => statusOf(row) >= 400 || row["HTTP Status"] === "ERR").length, "crawl", date],
    ["Headings", "pages with 0 H1", uniqueUrls("NO_H1"), "crawl", date],
    ["Headings", "pages with >1 H1", uniqueUrls("MULTI_H1"), "crawl", date],
    ["Headings", "pages with level skips", uniqueUrls("LEVEL_SKIP"), "crawl", date],
    ["Metadata", "titles missing", counts("TITLE_MISSING"), "crawl", date],
    ["Metadata", "titles duplicated", uniqueUrls("TITLE_DUP"), "crawl", date],
    ["Metadata", "titles > 60 chars", counts("TITLE_LONG"), "crawl", date],
    ["Metadata", "descriptions missing", counts("DESC_MISSING"), "crawl", date],
    ["Metadata", "descriptions duplicated", uniqueUrls("DESC_DUP"), "crawl", date],
    ["Metadata", "descriptions outside 70-160", counts("DESC_SHORT") + counts("DESC_LONG"), "crawl", date],
    ["Indexability", "canonical missing or non-self", uniqueUrls("CANONICAL_MISSING") + uniqueUrls("CANONICAL_MISMATCH"), "crawl", date],
    ["Indexability", "URLs missing from sitemap", uniqueUrls("SITEMAP_MISSING_URL"), "crawl", date],
    [
      "Indexability",
      "impressions on URLs that redirect",
      gscPages?.length ? impressionsOnRedirects : "n/a",
      "crawl+gsc",
      window,
      gscPages?.length
        ? `${((impressionsOnRedirects / (impressions || 1)) * 100).toFixed(1)}% of ${impressions} impressions sit on URLs that redirect away`
        : noGsc,
    ],
    ["Internationalisation", "pages with wrong html lang", uniqueUrls("LANG_MISMATCH"), "crawl", date],
    ["Images", "images missing alt", pages.reduce((sum, row) => sum + (num(row["Missing Alt Count"]) || 0), 0), "crawl", date],
    ["Images", "images with empty alt", pages.reduce((sum, row) => sum + (num(row["Empty Alt Count"]) || 0), 0), "crawl", date],
    ["Performance", "median mobile performance score", metric("Performance Score") || "n/a", "psi", date, noPsi],
    ["Performance", "median mobile LCP (s)", metric("LCP (s)") || "n/a", "psi", date, noPsi],
    ["Performance", "median mobile CLS", metric("CLS") || "n/a", "psi", date, noPsi],
    ["Performance", "median mobile TBT (ms)", metric("TBT (ms)") || "n/a", "psi", date, noPsi],
    ["GSC", "clicks (90d)", gscPages?.length ? clicks : "n/a", "gsc", window, noGsc],
    ["GSC", "impressions (90d)", gscPages?.length ? impressions : "n/a", "gsc", window, noGsc],
    ["GSC", "average CTR (90d)", gscPages?.length ? `${((clicks / impressions) * 100).toFixed(2)}%` : "n/a", "gsc", window, noGsc],
    ["GSC", "URLs not indexed", gscInspection?.length
      ? (gscInspection ?? []).filter((row) => {
          const verdict = row.Verdict.trim().toUpperCase();
          return verdict !== "PASS" && verdict !== "ERROR";
        }).length
      : "n/a", "gsc", window, noGsc],
  ];

  return rows.map(([section, name, value, source, range, note = ""]) => ({
    Section: section,
    Metric: name,
    Value: String(value),
    Source: source,
    "Date Range": range,
    Notes: note,
  }));
}

async function buildHistory(baseline, date) {
  const existing = (await readCsv(PATHS.baselineHistory)) ?? [];
  const historyHeader = ["Run Date", "Section", "Metric", "Value"];
  const kept = existing.filter((row) => row["Run Date"] !== date);
  const previousDates = [...new Set(kept.map((row) => row["Run Date"]))].sort();
  const previousDate = previousDates.at(-1);

  const previous = new Map(
    kept
      .filter((row) => row["Run Date"] === previousDate)
      .map((row) => [`${row.Section}/${row.Metric}`, row.Value]),
  );

  for (const row of baseline) {
    const before = previous.get(`${row.Section}/${row.Metric}`);
    row["Previous Period"] = previousDate ? before ?? "" : "";
    const from = num(before);
    const to = num(row.Value);
    row.Change = Number.isFinite(from) && Number.isFinite(to) ? String(to - from) : "";
  }

  const appended = [
    ...kept,
    ...baseline.map((row) => ({
      "Run Date": date,
      Section: row.Section,
      Metric: row.Metric,
      Value: row.Value,
    })),
  ];
  await writeCsv(
    PATHS.baselineHistory,
    historyHeader,
    appended.map((row) => historyHeader.map((column) => row[column])),
  );
}

async function main() {
  const date = new Date().toISOString().slice(0, 10);
  const pageStructure = await readCsvWithHeader(PATHS.pageStructure);
  if (!pageStructure?.rows.length) {
    console.error("docs/seo/page-structure.csv is empty — run npm run seo:crawl first.");
    process.exit(1);
  }
  const missingColumns = REQUIRED_PAGE_STRUCTURE_COLUMNS.filter(
    (column) => !pageStructure.header.includes(column),
  );
  if (missingColumns.length) {
    console.error(
      `docs/seo/page-structure.csv is missing ${missingColumns.join(", ")} — ` +
        "the crawl schema and the report schema have drifted; fix scripts/seo/crawl.mjs.",
    );
    process.exit(1);
  }

  const sources = {
    pages: pageStructure.rows.map((cells) =>
      Object.fromEntries(pageStructure.header.map((key, index) => [key, cells[index] ?? ""])),
    ),
    pageMap: (await readCsv(PATHS.pageMap)) ?? [],
    psi: await readCsv(PATHS.psi),
    crux: await readCsv(PATHS.crux),
    gscPages: await readCsv(PATHS.gscPages),
    gscInspection: await readCsv(PATHS.gscInspection),
    hreflangEdges: await readCsv(PATHS.hreflangEdges),
    sitemap: await readCsv(PATHS.sitemap),
  };

  // Each source is read as an empty array when the file is missing, so the test
  // has to be on length: a present-but-empty source emits findings that look
  // measured (blank file references, every URL "missing from the sitemap").
  for (const [name, rows, file] of [
    ["psi", sources.psi, PATHS.psi],
    ["crux", sources.crux, PATHS.crux],
    ["gsc-pages", sources.gscPages, PATHS.gscPages],
    ["gsc-inspection", sources.gscInspection, PATHS.gscInspection],
    ["sitemap", sources.sitemap, PATHS.sitemap],
    ["page-map", sources.pageMap, PATHS.pageMap],
  ]) {
    if (!rows?.length) {
      console.warn(`  no ${name} data (${file} missing or empty) — related findings are degraded`);
    }
  }

  const failedInspections = (sources.gscInspection ?? []).filter(
    (row) => row.Verdict.trim().toUpperCase() === "ERROR",
  ).length;
  if (failedInspections) {
    console.warn(
      `  ${failedInspections} URL Inspection call(s) failed — those URLs are excluded from the index findings`,
    );
  }

  const findings = buildFindings(sources);
  const technical = writeTechnical(findings);

  await writeCsv(
    PATHS.technical,
    TECHNICAL_HEADER,
    technical.map((row) => [
      row.id, row.url, row.locale, row.pageType, row.code, row.title, row.category,
      row.severity, row.evidence, row.tool, row.fix, row.effort, "", "", row.notes,
    ]),
  );

  const plan = writeActionPlan(technical);
  await writeCsv(
    PATHS.actionPlan,
    ACTION_PLAN_HEADER,
    plan.map((row) => [
      row.priority, row.action, row.category, row.severity, row.code, row.affected,
      row.sample.join("; "), row.impact, row.effort, "", "", "",
    ]),
  );

  const findingsByUrl = new Map();
  for (const row of technical) {
    if (!findingsByUrl.has(row.url)) findingsByUrl.set(row.url, []);
    findingsByUrl.get(row.url).push(row);
  }

  const pageRows = sources.pages.map((row) => {
    const own = (findingsByUrl.get(row.URL) ?? []).sort(
      (a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity),
    );
    const matched = resolveFromMap(sources.pageMap, new URL(row.URL).pathname);
    return pageStructure.header.map((column) => {
      if (column === "Severity") return own[0]?.severity ?? "";
      if (column === "Suggested Fix") return [...new Set(own.map((finding) => finding.fix))].join("; ");
      if (column === "File Reference") return matched?.["Page File"] ?? "";
      if (column === "Target Keyword" || column === "Status") return "";
      return row[column] ?? "";
    });
  });
  await writeCsv(PATHS.pageStructure, pageStructure.header, pageRows);

  const baseline = buildBaseline({
    pages: sources.pages,
    psi: sources.psi,
    gscPages: sources.gscPages,
    gscInspection: sources.gscInspection,
    findings: technical,
    date,
  });
  await buildHistory(baseline, date);
  await writeCsv(
    PATHS.baseline,
    BASELINE_HEADER,
    baseline.map((row) => BASELINE_HEADER.map((column) => row[column] ?? "")),
  );

  const bySeverity = SEVERITY_ORDER.map(
    (severity) => `${severity}: ${technical.filter((row) => row.severity === severity).length}`,
  ).join(", ");

  // `messages/{locale}.json` and `lang="{locale}"` are literal instructions,
  // not placeholders that should have been substituted.
  const unfilled = [...technical.map((row) => row.fix), ...plan.map((row) => row.action)]
    .filter((text) =>
      /\{\w+\}/.test(
        text
          .replaceAll("messages/{locale}.json", "messages/X.json")
          .replaceAll('lang="{locale}"', 'lang="X"'),
      ),
    );
  if (unfilled.length) {
    console.warn(`  ${unfilled.length} fix/action string(s) still contain a placeholder: ${unfilled[0]}`);
  }
  console.log(`Findings: ${technical.length} rows across ${new Set(technical.map((row) => row.code)).size} codes`);
  console.log(`By severity — ${bySeverity}`);
  console.log(`Wrote ${PATHS.technical}`);
  console.log(`Wrote ${PATHS.actionPlan} (${plan.length} rows)`);
  console.log(`Wrote ${PATHS.baseline} (${baseline.length} metrics)`);
  console.log(`Rewrote ${PATHS.pageStructure} with Severity / Suggested Fix / File Reference`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

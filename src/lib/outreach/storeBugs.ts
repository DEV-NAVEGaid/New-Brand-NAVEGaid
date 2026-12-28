import { createNodeFetcher } from "@/lib/audit/fetcher";
import { PUBLIC_BUDGET, runAudit } from "@/lib/audit/runner";
import type { AuditReport } from "@/lib/audit/types";

/**
 * Store bugs for the AI readiness report: a short run of the QA scanner's own audit (src/lib/audit), on any platform.
 * Ten pages and no speed test, so it fits in front of the engine's scan in one 300 s route; the full scan stays on the
 * scanner page. The engine writes the words (its copy.ts, BUGS) and shows them beside the score, never in it.
 */
export interface StoreBugs {
  pages: number; // pages checked, without cart, search and account pages
  found: { id: string; count: number; example: string }[]; // worst first
}

const USER_AGENT = "NAVEGaidAuditBot/1.0 (+https://www.navegaid.com/en/apps/shopify-qa-scanner)";
// The fetcher stops at MAX_MS and the audit then scores what it has (50-77 s on 12 stores, 14 Dec). GIVE_UP_MS is for a
// run that hangs anyway: aiEngine.ts needs the rest of the route's 300 s.
const MAX_MS = 75_000;
const GIVE_UP_MS = 85_000;

/**
 * What goes in a report to someone who didn't ask for one: only findings the owner can confirm in a browser, worst
 * first. "each": the finding is a destination (a dead link); "page": it is a page, and one page alone isn't worth a line.
 * Left out on purpose: policy links and empty menu links (often a menu's own button), and what the engine checks itself.
 */
const SHOWN: readonly (readonly [id: string, unit: "each" | "page"])[] = [
  ["link.internal.404", "each"],
  ["asset.image.broken", "each"],
  ["sd.price.mismatch", "page"],
  ["sd.availability.mismatch", "page"],
  ["seo.title.missing", "page"],
  ["seo.description.missing", "page"],
  ["seo.title.duplicate", "page"],
];
const WORTH_ONE = new Set(["sd.price.mismatch", "sd.availability.mismatch"]);
const UTILITY = /^(?:\/[a-z]{2}(?:-[a-z]{2})?)?\/(?:cart|checkout|basket|search|account|login|my-account)(?:\/|$)/i;
const isStorePage = (url: string) => URL.canParse(url) && !UTILITY.test(new URL(url).pathname);

export function bugsFrom(report: Pick<AuditReport, "checks" | "coverage">): StoreBugs | null {
  const found = SHOWN.flatMap(([id, unit]) => {
    const check = report.checks.find((c) => c.checkId === id && c.status === "fail");
    const seen = (check?.findings ?? []).flatMap((finding) => finding.evidence[0] ?? []);
    const urls = [...new Set(unit === "each" ? seen.map((e) => e.unit) : seen.map((e) => e.url).filter(isStorePage))];
    return urls.length > (unit === "each" || WORTH_ONE.has(id) ? 0 : 1) ? [{ id, count: urls.length, example: urls[0].slice(0, 300) }] : [];
  });
  // inspectedUrls lists a redirected page under both addresses, so the pages left out are counted by path.
  const skipped = new Set((report.coverage.inspectedUrls ?? []).filter((url) => !isStorePage(url)).map((url) => new URL(url).pathname.replace(/\/$/, "")));
  return found.length ? { pages: Math.max(1, report.coverage.pagesInspected - skipped.size), found } : null;
}

/** Null when nothing was found, or the store couldn't be read: the report then goes out without the section. */
export async function findStoreBugs(domain: string): Promise<StoreBugs | null> {
  let timer: NodeJS.Timeout | undefined;
  try {
    const audit = runAudit({
      auditId: `ai-readiness-${domain}`,
      target: `https://${domain}/`,
      userAgent: USER_AGENT,
      budget: { ...PUBLIC_BUDGET, maxPages: 10, maxPsiRuns: 0, maxLinkProbes: 60, maxSitemaps: 3, maxSitemapUrls: 500, maxTotalBytes: 12 * 1024 * 1024, maxDurationMs: MAX_MS },
      includeExternalLinks: false,
      capabilities: {
        now: () => new Date(),
        fetcher: createNodeFetcher({ userAgent: USER_AGENT, timeoutMs: 10_000, minRequestIntervalMs: 500, maxDurationMs: MAX_MS }),
      },
    });
    const gaveUp = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("took too long")), GIVE_UP_MS);
    });
    return bugsFrom(await Promise.race([audit, gaveUp]));
  } catch (err) {
    console.error("[ai-readiness] store bugs not checked", domain, err);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

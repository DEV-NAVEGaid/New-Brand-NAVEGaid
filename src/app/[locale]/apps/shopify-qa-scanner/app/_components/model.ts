import type { FixTemplate } from "@/lib/audit/fix-templates";
import type { AuditReport, Category } from "@/lib/audit/types";
import type { FindingHistory, ScanDigest, ScanTier, SqaPlan } from "@/lib/sqa-shopify/types";
import { auditCopy } from "../../copy";
import {
  baseCheck,
  checkLifecycle,
  findingDisplayId,
  hostOf,
  scanLabel,
  type AiState,
  type WsCheck,
  type WsFinding,
  type WsReport,
} from "../../_workspace/model";

export type ScanStatus = "queued" | "running" | "complete" | "failed";

export interface Billing {
  readonly plan: SqaPlan;
  readonly subscriptionStatus: string | null;
  readonly scansUsed: number;
  readonly freeScanLimit: number;
  readonly paidTier1Unlimited: boolean;
  readonly visualAvailable: boolean;
  readonly visualUsed: number;
  readonly visualLimit: number | null;
  readonly previewAvailable: boolean;
  readonly activeScanId: string | null;
}

export interface ShopProfile {
  readonly shop: string;
  readonly name: string;
  readonly domain: string;
}

export interface ScanSummary {
  readonly id: string;
  readonly status: ScanStatus;
  readonly tier: ScanTier;
  readonly stage: string | null;
  readonly pagesInspected: number;
  readonly pageBudget: number;
  readonly createdAtMs: number;
  readonly finishedAtMs: number | null;
  readonly error: string | null;
  readonly themeId: string | null;
  readonly pageLimit: number | null;
  readonly digest: ScanDigest | null;
}

export type HistoryEntry = FindingHistory & { readonly id: string | null };

export interface ScanDetail extends ScanSummary {
  readonly report?: AuditReport;
  readonly fixes?: readonly { key: string; severityLabel: string; instructions: FixTemplate | null }[];
  readonly history?: readonly HistoryEntry[];
}

export interface Theme {
  readonly id: string;
  readonly name: string;
  readonly role: string;
}

export const isActive = (status: ScanStatus) => status === "queued" || status === "running";

export const remainingScans = (billing: Billing | null) =>
  billing && !billing.paidTier1Unlimited ? Math.max(0, billing.freeScanLimit - billing.scansUsed) : null;

export const planLabel = (plan: SqaPlan) => (plan === "free" ? "Free plan" : plan === "starter" ? "Starter plan" : "Professional plan");

/** App wording and category order follow the SQA app frames (findings catalogue). */
export const APP_CATEGORY_ORDER: readonly Category[] = [
  "links", "seo", "storefront-js", "performance", "multilingual", "structured-data", "trust-conversion", "mobile",
];
export const appCopy = {
  ...auditCopy.en,
  categories: { ...auditCopy.en.categories, links: "Links & assets", "storefront-js": "JavaScript", "trust-conversion": "Trust & conversion" },
};
const copy = appCopy;

export function toFinding(entry: HistoryEntry): WsFinding {
  return {
    key: entry.key,
    displayId: findingDisplayId(entry.finding.category, entry.key),
    docId: entry.id,
    checkId: entry.finding.checkId,
    category: entry.finding.category,
    title: entry.finding.title,
    detail: entry.finding.detail,
    severity: entry.finding.severity,
    evidence: entry.finding.evidence,
    lifecycle: entry.state,
    firstSeenAt: entry.firstSeenAt,
    lastSeenAt: entry.lastSeenAt,
    resolvedAt: entry.resolvedAt,
    dismissed: entry.dismissed,
    dismissalReason: entry.dismissalReason,
  };
}

/** Completed scan + scan list → workspace view model. History gives lifecycle; digests give the comparison. */
export function toWorkspace(detail: ScanDetail, scans: readonly ScanSummary[], profile: ShopProfile, billing: Billing | null): WsReport | null {
  const report = detail.report;
  if (!report) return null;
  const history = detail.history ?? [];
  const byCheck = new Map<string, WsFinding[]>();
  for (const entry of history) {
    if (entry.state === "resolved") continue;
    const list = byCheck.get(entry.finding.checkId) ?? [];
    list.push(toFinding(entry));
    byCheck.set(entry.finding.checkId, list);
  }
  const fixFor = new Map((detail.fixes ?? []).map((fix) => [fix.key, fix.instructions]));
  const checks: WsCheck[] = report.checks
    .filter((check) => check.class === "verified")
    .map((check) => {
      const findings = byCheck.get(check.checkId) ?? [];
      return {
        ...baseCheck(copy, {
          checkId: check.checkId, category: check.category, status: check.status, severity: check.severity,
          unit: check.counts.unit, inspected: check.counts.inspected, failed: check.counts.failed,
          skipped: check.counts.skipped, unresolved: check.counts.unresolved, unknownReason: check.unknownReason,
        }),
        fix: findings.map((finding) => fixFor.get(finding.key)).find(Boolean) ?? null,
        findings,
        findingsTotal: findings.length,
        lifecycle: checkLifecycle(findings),
      };
    })
    .sort((a, b) => ["fail", "unknown", "pass", "not_applicable"].indexOf(a.status) - ["fail", "unknown", "pass", "not_applicable"].indexOf(b.status));

  const completed = scans.filter((scan) => scan.status === "complete").sort((a, b) => a.createdAtMs - b.createdAtMs);
  const index = completed.findIndex((scan) => scan.id === detail.id);
  const previous = index > 0 ? completed[index - 1] : null;
  const current = detail.digest;
  const compare = previous?.digest && current ? {
    date: new Date(previous.finishedAtMs ?? previous.createdAtMs).toISOString(),
    pages: previous.digest.pages,
    score: current.score !== null && previous.digest.score !== null ? { value: current.score, delta: current.score - previous.digest.score } : null,
    open: { value: current.open, delta: current.open - previous.digest.open },
    fresh: { value: current.fresh, delta: current.fresh - previous.digest.fresh },
    resolved: { value: current.resolved, delta: current.resolved - previous.digest.resolved },
  } : null;

  let ai: AiState;
  if (detail.tier === "visual") {
    ai = report.aiStatus === "complete" ? { kind: "complete", findings: report.aiFindings } :
      report.aiStatus === "failed" ? { kind: "failed", reason: "The AI review did not complete. Your visual quota was returned." } :
        { kind: "unavailable", reason: "No AI review was produced for this scan." };
  } else {
    ai = billing?.paidTier1Unlimited
      ? { kind: "unavailable", reason: "This was a Tier 1 scan. Run a Tier 2 visual scan to get AI-assisted observations." }
      : { kind: "upgrade" };
  }

  return {
    storeName: profile.name,
    host: hostOf(report.target),
    finishedAt: report.finishedAt,
    scanLabel: scanLabel(detail.id, detail.createdAtMs),
    durationMs: detail.finishedAtMs ? detail.finishedAtMs - detail.createdAtMs : null,
    targetLabel: detail.themeId ? "Theme preview" : "Live storefront",
    score: report.score.value,
    scoreReason: report.score.reason,
    severityCounts: report.severityCounts,
    pagesInspected: report.coverage.pagesInspected,
    brokenLinks: report.publicCounts.brokenDestinations,
    missingDescriptions: report.publicCounts.inspectedPagesMissingDescription,
    consoleErrors: report.publicCounts.consoleErrorSignatures,
    checks,
    unlocked: true,
    compare,
    history: completed.length ? {
      completed: completed.length,
      since: new Date(completed[0].createdAtMs).toISOString(),
      coverageDelta: previous?.digest && current ? current.pages - previous.digest.pages : null,
    } : null,
    ai,
  };
}

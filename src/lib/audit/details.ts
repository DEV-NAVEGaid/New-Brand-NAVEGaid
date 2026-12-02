import { fixTemplate, type FixLocale, type FixTemplate } from "./fix-templates";
import {
  CATEGORY_LABELS,
  SEVERITY_ORDER,
  type AuditReport,
  type Category,
  type CheckStatus,
  type FindingEvidence,
  type Severity,
} from "./types";

/**
 * Report projections for the two audiences. Both are built on the server:
 * the free list carries statuses and counts only, the unlocked list adds the
 * evidence and fix text. The client never receives detail it must hide.
 */

export interface CheckRow {
  readonly checkId: string;
  readonly category: Category;
  readonly status: CheckStatus;
  readonly severity: Severity;
  readonly unit: string;
  readonly inspected: number;
  readonly failed: number;
  /** Units deliberately not requested (outside the probe sample or robots-excluded). */
  readonly skipped: number;
  readonly unresolved: number;
  readonly unknownReason?: string;
}

export interface DetailedFinding {
  readonly key: string;
  readonly title: string;
  readonly detail?: string;
  readonly severity: Severity;
  readonly evidence: readonly FindingEvidence[];
}

export interface DetailedCheck extends CheckRow {
  readonly categoryLabel: string;
  readonly fix: FixTemplate | null;
  readonly findings: readonly DetailedFinding[];
  readonly findingsTotal: number;
}

/** Caps the unlocked payload; the count of the rest is always returned. */
export const MAX_FINDINGS_PER_CHECK = 60;

const STATUS_RANK: Record<CheckStatus, number> = { fail: 0, unknown: 1, pass: 2, not_applicable: 3 };

/** Unknown reasons may quote a URL from the store; the free list must not. */
function scrub(reason: string | undefined): string | undefined {
  return reason?.replace(/https?:\/\/\S+/g, "a page").slice(0, 200);
}

export function checkRows(report: AuditReport): CheckRow[] {
  return [...report.checks]
    .filter((check) => check.class === "verified")
    .sort(
      (a, b) =>
        STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
        SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity),
    )
    .map((check) => ({
      checkId: check.checkId,
      category: check.category,
      status: check.status,
      severity: check.severity,
      unit: check.counts.unit,
      inspected: check.counts.inspected,
      failed: check.counts.failed,
      skipped: check.counts.skipped,
      unresolved: check.counts.unresolved,
      unknownReason: scrub(check.unknownReason),
    }));
}

export function detailedChecks(report: AuditReport, locale: FixLocale): DetailedCheck[] {
  const rows = checkRows(report);
  return rows.map((row) => {
    const check = report.checks.find((entry) => entry.checkId === row.checkId);
    const findings = [...(check?.findings ?? [])].sort(
      (a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity),
    );
    return {
      ...row,
      unknownReason: check?.unknownReason?.slice(0, 300),
      categoryLabel: CATEGORY_LABELS[row.category],
      fix: fixTemplate(row.checkId, locale),
      findingsTotal: findings.length,
      findings: findings.slice(0, MAX_FINDINGS_PER_CHECK).map((finding) => ({
        key: finding.key,
        title: finding.title,
        detail: finding.detail,
        severity: finding.severity,
        evidence: finding.evidence.map((entry) => ({
          source: entry.source,
          observedAt: entry.observedAt,
          locale: entry.locale,
          url: entry.url,
          unit: entry.unit,
          selector: entry.selector,
          snippet: entry.snippet?.slice(0, 400),
          detail: entry.detail,
          statusCode: entry.statusCode,
          sourceLocation: entry.sourceLocation,
          viewport: entry.viewport,
        })),
      })),
    };
  });
}

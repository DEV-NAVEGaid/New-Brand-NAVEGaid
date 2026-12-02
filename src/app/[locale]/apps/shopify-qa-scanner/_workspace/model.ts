import type { FixTemplate } from "@/lib/audit/fix-templates";
import { SEVERITY_ORDER, type Category, type CheckStatus, type Finding, type FindingEvidence, type Severity, type SeverityCounts } from "@/lib/audit/types";
import type { AuditCopy, AuditLocale } from "../copy";

/**
 * View model for the "Store health" workspace. Two adapters feed it: the public
 * audit (counts free, details after email unlock) and the embedded Shopify app
 * (full report plus cross-scan history). Components only ever read this shape.
 */

export type Lifecycle = "new" | "recurring" | "resolved";

export interface WsFinding {
  readonly key: string;
  /** Human-readable stable ID derived from the stable key, e.g. SQA-LNK-3F2A9. */
  readonly displayId: string;
  /** Persisted finding document (app only); required to dismiss. */
  readonly docId: string | null;
  readonly checkId: string;
  readonly category: Category;
  readonly title: string;
  readonly detail?: string;
  readonly severity: Severity;
  readonly evidence: readonly FindingEvidence[];
  readonly lifecycle: Lifecycle | null;
  readonly firstSeenAt: string | null;
  readonly lastSeenAt: string | null;
  readonly resolvedAt: string | null;
  readonly dismissed: boolean;
  readonly dismissalReason: string | null;
}

export interface WsCheck {
  readonly checkId: string;
  readonly displayId: string;
  readonly label: string;
  readonly category: Category;
  readonly categoryLabel: string;
  readonly status: CheckStatus;
  readonly severity: Severity;
  readonly unitLabel: string;
  readonly inspected: number;
  readonly failed: number;
  /** Units deliberately not requested (outside the sample or robots-excluded). */
  readonly skipped: number;
  readonly unresolved: number;
  readonly unknownReason?: string;
  readonly fix: FixTemplate | null;
  /** Empty while the public report is locked. */
  readonly findings: readonly WsFinding[];
  readonly findingsTotal: number;
  readonly lifecycle: Lifecycle | null;
}

export type AiState =
  | { readonly kind: "locked" }
  | { readonly kind: "upgrade" }
  | { readonly kind: "unavailable"; readonly reason: string }
  | { readonly kind: "idle" }
  | { readonly kind: "pending" }
  | { readonly kind: "failed"; readonly reason: string }
  | { readonly kind: "complete"; readonly findings: readonly Finding[] };

export interface Delta {
  readonly value: number;
  readonly delta: number;
}

export interface WsCompare {
  readonly date: string;
  readonly pages: number;
  readonly score: Delta | null;
  readonly open: Delta;
  readonly fresh: Delta;
  readonly resolved: Delta;
}

export interface WsHistory {
  readonly completed: number;
  readonly since: string | null;
  readonly coverageDelta: number | null;
}

export interface WsReport {
  readonly storeName: string;
  readonly host: string;
  readonly finishedAt: string;
  readonly scanLabel: string;
  readonly durationMs: number | null;
  readonly targetLabel: string;
  readonly score: number | null;
  readonly scoreReason?: string;
  readonly severityCounts: SeverityCounts;
  readonly pagesInspected: number;
  readonly brokenLinks: number | null;
  readonly missingDescriptions: number | null;
  /** Distinct store-attributable console errors; the tile's number is the check row's pages with errors. */
  readonly consoleErrors: number | null;
  readonly checks: readonly WsCheck[];
  readonly unlocked: boolean;
  readonly compare: WsCompare | null;
  readonly history: WsHistory | null;
  readonly ai: AiState;
}

const CATEGORY_CODE: Record<Category, string> = {
  links: "LNK",
  performance: "PERF",
  seo: "SEO",
  "structured-data": "SD",
  "storefront-js": "JS",
  multilingual: "I18N",
  mobile: "MOB",
  "trust-conversion": "TRUST",
};

/** Stable keys are SHA-256 prefixes; 8 hex characters keep IDs short while collisions stay negligible per store. */
export function findingDisplayId(category: Category, key: string): string {
  const digest = key.replace(/[^a-f0-9]/gi, "").slice(0, 8).toUpperCase().padEnd(8, "0");
  return `SQA-${CATEGORY_CODE[category]}-${digest}`;
}

export function checkDisplayId(category: Category, checkId: string): string {
  return `SQA-${CATEGORY_CODE[category]}-${checkId.split(".").slice(1).join("-").toUpperCase()}`;
}

/** Scan labels read like "SQA-2026-1002-0417": date plus the scan ID's first characters. */
export function scanLabel(id: string, at: string | number): string {
  const date = new Date(at);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `SQA-${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}-${id.replace(/-/g, "").slice(0, 4).toUpperCase()}`;
}

export const severityRank = (severity: Severity) => SEVERITY_ORDER.indexOf(severity);

export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ""));
}

export function formatDateTime(value: string | number, locale: AuditLocale): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export function formatDate(value: string | number, locale: AuditLocale): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(value));
}

export function formatNumber(value: number, locale: AuditLocale): string {
  return new Intl.NumberFormat(locale).format(value);
}

export function formatDuration(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  return minutes ? `${minutes}m ${String(seconds % 60).padStart(2, "0")}s` : `${seconds}s`;
}

export const hostOf = (origin: string) => origin.replace(/^https?:\/\//, "").replace(/\/$/, "");

/** Lifecycle of a check is the most urgent lifecycle among its open findings. */
export function checkLifecycle(findings: readonly WsFinding[]): Lifecycle | null {
  const open = findings.filter((finding) => finding.lifecycle !== "resolved" && !finding.dismissed);
  if (open.some((finding) => finding.lifecycle === "new")) return "new";
  if (open.some((finding) => finding.lifecycle === "recurring")) return "recurring";
  return null;
}

export type ScoreTone = "good" | "attention" | "risk";
export const scoreTone = (score: number | null): ScoreTone =>
  score === null ? "attention" : score >= 80 ? "good" : score >= 50 ? "attention" : "risk";

export function openCount(report: WsReport): number {
  return report.checks.reduce((sum, check) => sum + (check.status === "fail" ? check.failed : 0), 0);
}

/** Top three failing checks, by severity then volume: the "Recommended next steps". */
export function nextSteps(report: WsReport): readonly WsCheck[] {
  return report.checks
    .filter((check) => check.status === "fail")
    .sort((a, b) => severityRank(a.severity) - severityRank(b.severity) || b.failed - a.failed)
    .slice(0, 3);
}

/** Builds rows from the shared check catalogue so both adapters label checks identically. */
export function baseCheck(copy: AuditCopy, row: {
  checkId: string; category: Category; status: CheckStatus; severity: Severity; unit: string;
  inspected: number; failed: number; skipped?: number; unresolved?: number; unknownReason?: string;
}): Omit<WsCheck, "fix" | "findings" | "findingsTotal" | "lifecycle"> {
  return {
    checkId: row.checkId,
    displayId: checkDisplayId(row.category, row.checkId),
    label: copy.checks[row.checkId] ?? row.checkId,
    category: row.category,
    categoryLabel: copy.categories[row.category],
    status: row.status,
    severity: row.severity,
    unitLabel: copy.units[row.unit] ?? row.unit,
    inspected: row.inspected,
    failed: row.failed,
    skipped: row.skipped ?? 0,
    unresolved: row.unresolved ?? 0,
    unknownReason: row.unknownReason,
  };
}

/** A tile reads "Not checked" unless its check actually established outcomes. */
export const isChecked = (check: WsCheck | undefined): check is WsCheck => check?.status === "pass" || check?.status === "fail";

/** Units the check actually established: `inspected` also counts skipped (never requested) and unresolved ones. */
export const checkedCount = (check: WsCheck): number => Math.max(0, check.inspected - check.skipped - check.unresolved);

import {
  AUDIT_SCHEMA_VERSION,
  type AuditReport,
  type Category,
  type CategoryScore,
  type CheckResult,
  type CheckDefinition,
  type PublicAuditSummary,
  type PublicCounts,
  type Severity,
  type SeverityCounts,
  type AuditScore,
  type Coverage,
  type CategorySummary,
  CATEGORY_LABELS,
} from "./types";
import { CATEGORY_WEIGHTS, REQUIRED_CHECK_IDS, SCORING_PROFILE_NAME } from "./scoring-profile";
import { ALL_CHECKS } from "./checks";
import { mostlyUnresolved } from "./registry";

export function countSeverities(results: readonly CheckResult[]): SeverityCounts {
  const counts: Record<Severity, number> = { critical: 0, major: 0, minor: 0, info: 0 };
  for (const result of results) {
    if (result.class !== "verified") continue;
    for (const finding of result.findings) counts[finding.severity] += 1;
  }
  return counts;
}

/**
 * A check's passing proportion over its inspected units. Units that were skipped
 * or unresolved earn no credit but are excluded from the denominator — they are
 * reported instead of guessed at.
 */
function checkScore(result: CheckResult): number | null {
  if (result.class !== "verified") return null;
  if (result.status !== "pass" && result.status !== "fail") return null;
  const { inspected, failed, skipped, unresolved } = result.counts;
  const scored = inspected - skipped - unresolved;
  if (scored <= 0) return null;
  return Math.max(0, scored - failed) / scored;
}

function categoryScore(results: readonly CheckResult[], weights: ReadonlyMap<string, number>): CategoryScore["score"] | null {
  const scored = results.flatMap((result) => {
    const value = checkScore(result);
    const weight = weights.get(result.checkId) ?? 1;
    return value === null || weight <= 0 ? [] : [{ value, weight }];
  });
  if (scored.length === 0) return null;
  return scored.reduce((sum, entry) => sum + entry.value * entry.weight, 0) /
    scored.reduce((sum, entry) => sum + entry.weight, 0);
}

/**
 * The score covers whatever was scored. `eligible` says whether every required
 * check completed; when it is false the report labels the score partial and
 * says what could not run. Only an audit that scored nothing has no number.
 */
export function computeScore(results: readonly CheckResult[], definitions: readonly CheckDefinition[] = ALL_CHECKS): AuditScore {
  const weights = new Map(definitions.map((definition) => [definition.id, definition.weight]));
  const missingRequired = REQUIRED_CHECK_IDS.filter((id) => {
    const result = results.find((entry) => entry.checkId === id && entry.class === "verified");
    if (!result) return true;
    // A sampled audit leaves units unprobed (skipped) and a few inconclusive.
    // Only withhold the score when most of a required check is unknown.
    if (result.status === "unknown" && result.counts.unresolved === 0) return true;
    return mostlyUnresolved(result.counts);
  });

  const categoryScores: CategoryScore[] = [];
  for (const category of Object.keys(CATEGORY_WEIGHTS) as Category[]) {
    const inCategory = results.filter((result) => result.category === category && result.class === "verified");
    if (inCategory.length === 0) continue;
    const score = categoryScore(inCategory, weights);
    if (score === null) continue;
    categoryScores.push({
      category,
      score,
      weight: CATEGORY_WEIGHTS[category],
      checks: inCategory.length,
      failed: inCategory.filter((result) => result.status === "fail").length,
      unresolved: inCategory.filter((result) => result.status === "unknown" || result.counts.unresolved > 0).length,
    });
  }

  if (results.length === 0 || categoryScores.length === 0) {
    return {
      value: null,
      eligible: false,
      reason: results.length === 0 ? "no checks ran" : "no scored units",
      profile: SCORING_PROFILE_NAME,
      categories: categoryScores,
    };
  }

  const totalWeight = categoryScores.reduce((sum, entry) => sum + entry.weight, 0);
  const weighted = categoryScores.reduce((sum, entry) => sum + entry.score * entry.weight, 0);

  return {
    value: Math.round((weighted / totalWeight) * 100),
    eligible: missingRequired.length === 0,
    ...(missingRequired.length > 0 && { reason: `required checks unresolved: ${missingRequired.join(", ")}` }),
    profile: SCORING_PROFILE_NAME,
    categories: categoryScores,
  };
}

/**
 * Public counts keep different units apart: a count of broken destinations is
 * never added to a count of affected pages or of console errors.
 */
export function computePublicCounts(results: readonly CheckResult[]): PublicCounts {
  const byId = (id: string) => results.find((result) => result.checkId === id);

  const brokenLinks = byId("link.internal.404");
  const brokenDestinations = new Set<string>();
  const affectedPages = new Set<string>();
  for (const finding of brokenLinks?.findings ?? []) {
    for (const evidence of finding.evidence) {
      brokenDestinations.add(evidence.unit);
      affectedPages.add(evidence.url);
    }
  }

  const descriptions = byId("seo.description.missing");
  const inspectedPagesMissingDescription = descriptions?.counts.failed ?? 0;

  // Third-party noise (info) is listed in the report but is not a store error.
  const consoleErrors = byId("js.console.error");
  const signatures = new Set<string>();
  let consoleErrorOccurrences = 0;
  for (const finding of consoleErrors?.findings ?? []) {
    if (finding.severity === "info") continue;
    for (const evidence of finding.evidence) {
      signatures.add(evidence.unit);
      consoleErrorOccurrences += 1;
    }
  }

  return {
    brokenDestinations: brokenDestinations.size,
    pagesAffected: affectedPages.size,
    inspectedPagesMissingDescription,
    consoleErrorSignatures: signatures.size,
    consoleErrorOccurrences,
  };
}

function summarizeCategory(results: readonly CheckResult[], category: Category): CategorySummary {
  const inCategory = results.filter((result) => result.category === category);
  return {
    category,
    label: CATEGORY_LABELS[category],
    checks: inCategory.length,
    passed: inCategory.filter((result) => result.status === "pass").length,
    failed: inCategory.filter((result) => result.status === "fail").length,
    unknown: inCategory.filter((result) => result.status === "unknown").length,
    notApplicable: inCategory.filter((result) => result.status === "not_applicable").length,
    severityCounts: countSeverities(inCategory),
  };
}

/**
 * Server-side redaction. The free payload keeps score, counts and coverage and
 * drops every URL, selector, snippet and fix reference. This runs on the server;
 * the client is never trusted to strip the detail it was sent.
 */
export function toPublicSummary(report: AuditReport): PublicAuditSummary {
  const categories = (Object.keys(CATEGORY_WEIGHTS) as Category[])
    .map((category) => summarizeCategory(report.checks, category))
    .filter((summary) => summary.checks > 0);

  return {
    schemaVersion: AUDIT_SCHEMA_VERSION,
    auditId: report.auditId,
    target: report.target,
    finishedAt: report.finishedAt,
    coverage: redactCoverage(report.coverage),
    score: report.score,
    severityCounts: report.severityCounts,
    publicCounts: report.publicCounts,
    categories,
    platform: report.platform,
  };
}

/** Coverage is kept but its per-page URL lists are stripped. */
function redactCoverage(coverage: Coverage): Coverage {
  return {
    pagesDiscovered: coverage.pagesDiscovered,
    pagesInspected: coverage.pagesInspected,
    truncated: coverage.truncated,
    sitemapUrlsFound: coverage.sitemapUrlsFound,
    robots: { fetched: coverage.robots.fetched, status: coverage.robots.status, allowsAll: coverage.robots.allowsAll },
    pagesSkipped: coverage.pagesSkipped.map(() => ({ url: "", reason: "Page could not be inspected; details are in the full report" })),
    notes: ["Counts describe the inspected sample. URL-specific coverage details are in the full report."],
    renderedPages: coverage.renderedPages?.map(() => ""),
    // The reason stays (minus any URL): it is what explains a partial score.
    failedRenderPages: coverage.failedRenderPages?.map((failure) => ({ url: "", reason: failure.reason.replace(/https?:\/\/\S+/g, "a page").slice(0, 200) })),
  };
}

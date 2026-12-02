import type {
  AuditContext,
  CheckCounts,
  CheckDefinition,
  CheckOutcome,
  CheckResult,
  EvidenceSource,
} from "./types";

/**
 * A sample always leaves a few outcomes open (throttled probes, a timeout). A
 * passing check is only "not checked" when unresolved units outnumber the ones
 * it actually established, or when it established none (every unit skipped,
 * e.g. robots.txt unreachable); the score uses the same line for required checks.
 */
export function mostlyUnresolved({ inspected, skipped, unresolved }: CheckCounts): boolean {
  const established = inspected - skipped - unresolved;
  // `unknown()` reports nothing inspected and one unresolved unit: nothing was established either.
  return (inspected > 0 || unresolved > 0) && (established <= 0 || unresolved >= established);
}

/**
 * The check registry. Adding a check means adding a definition and listing it —
 * the engine, the score and the report never change.
 *
 * The runner enforces two rules the evaluators cannot be trusted to remember:
 *   1. a check whose required evidence is unavailable resolves to `unknown`
 *      with a reason, instead of being dropped or quietly passing;
 *   2. a check whose applicability predicate is false resolves to
 *      `not_applicable`, which is reported but never scored.
 */

export interface CheckSelection {
  /** Include only checks carrying at least one of these tags. Empty means all. */
  readonly tags?: readonly string[];
  /** Exclude checks carrying any of these tags. */
  readonly excludeTags?: readonly string[];
  /** Include only deterministic or only AI-assisted checks. */
  readonly findingClass?: "verified" | "ai";
  /** Override the default profile's check set entirely. */
  readonly only?: readonly string[];
}

export function selectChecks(
  definitions: readonly CheckDefinition[],
  selection: CheckSelection = {},
): CheckDefinition[] {
  const required = new Set(selection.tags ?? []);
  const excluded = new Set(selection.excludeTags ?? []);
  const only = selection.only ? new Set(selection.only) : null;

  return definitions.filter((definition) => {
    if (only && !only.has(definition.id)) return false;
    if (selection.findingClass && definition.class !== selection.findingClass) return false;
    if (required.size > 0 && !definition.tags.some((tag) => required.has(tag))) return false;
    if (definition.tags.some((tag) => excluded.has(tag))) return false;
    return true;
  });
}

/**
 * Which evidence sources the injected capabilities can actually produce. This is
 * the difference between "we checked and it passed" and "we could not check".
 */
function availableEvidence(context: AuditContext): Record<EvidenceSource, boolean> {
  return {
    fetch: context.pages.length > 0,
    psi: context.capabilities.renderEvidence !== undefined,
    crux: context.capabilities.fieldMetrics !== undefined || context.fieldMetrics.length > 0,
    browser: context.renderEvidence.some((run) => run.browser !== undefined),
    policy: true,
    theme: context.themeFiles !== undefined,
  };
}

function unknownResult(definition: CheckDefinition, reason: string): CheckResult {
  return {
    checkId: definition.id,
    category: definition.category,
    class: definition.class,
    status: "unknown",
    severity: definition.severity,
    ruleVersion: definition.ruleVersion,
    counts: { unit: definition.countUnit, inspected: 0, failed: 0, skipped: 0, unresolved: 1 },
    findings: [],
    unknownReason: reason,
  };
}

export function runChecks(
  definitions: readonly CheckDefinition[],
  context: AuditContext,
): CheckResult[] {
  const available = availableEvidence(context);
  const results: CheckResult[] = [];

  for (const definition of definitions) {
    if (!definition.applicability(context)) {
      results.push({
        checkId: definition.id,
        category: definition.category,
        class: definition.class,
        status: "not_applicable",
        severity: definition.severity,
        ruleVersion: definition.ruleVersion,
        counts: { unit: definition.countUnit, inspected: 0, failed: 0, skipped: 0, unresolved: 0 },
        findings: [],
      });
      continue;
    }

    const missing = definition.requiredEvidence.filter((source) => !available[source]);
    if (missing.length > 0) {
      results.push(unknownResult(definition, `required evidence unavailable: ${missing.join(", ")}`));
      continue;
    }

    let outcome: CheckOutcome;
    try {
      outcome = definition.evaluate(context);
    } catch (error) {
      results.push(
        unknownResult(
          definition,
          `evaluator threw: ${error instanceof Error ? error.message : "unknown error"}`,
        ),
      );
      continue;
    }

    if (outcome.status === "fail" && (outcome.findings.length === 0 || outcome.findings.some((finding) => finding.evidence.length === 0))) {
      results.push(unknownResult(definition, "Evaluator failed without inspectable finding evidence"));
      continue;
    }

    const status = outcome.status === "pass" && mostlyUnresolved(outcome.counts) ? "unknown" : outcome.status === "pass" && outcome.counts.inspected === 0 ? "not_applicable" : outcome.status;
    results.push({
      checkId: definition.id,
      category: definition.category,
      class: definition.class,
      status,
      severity: definition.severity,
      ruleVersion: definition.ruleVersion,
      counts: outcome.counts,
      findings: outcome.findings,
      unknownReason: outcome.unknownReason ?? (outcome.counts.unresolved > 0
        ? `${outcome.counts.unresolved} ${outcome.counts.unit} outcomes could not be established`
        : status !== "unknown" ? undefined
          : outcome.counts.skipped > 0 ? `no ${outcome.counts.unit} could be requested (robots.txt, store rate limit or probe sample)`
            : "check evidence could not be established"),
    });
  }

  return results;
}

/** Helpers for evaluators, so the same counting mistake is not made per check. */
export function pass(countUnit: string, inspected: number, skipped = 0, unresolved = 0): CheckOutcome {
  return {
    status: "pass",
    counts: { unit: countUnit, inspected, failed: 0, skipped, unresolved },
    findings: [],
  };
}

export function unknown(checkUnit: string, reason: string): CheckOutcome {
  return {
    status: "unknown",
    counts: { unit: checkUnit, inspected: 0, failed: 0, skipped: 0, unresolved: 1 },
    findings: [],
    unknownReason: reason,
  };
}

export function notApplicable(checkUnit: string): CheckOutcome {
  return {
    status: "not_applicable",
    counts: { unit: checkUnit, inspected: 0, failed: 0, skipped: 0, unresolved: 0 },
    findings: [],
  };
}

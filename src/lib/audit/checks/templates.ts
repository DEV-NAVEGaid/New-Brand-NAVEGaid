import type { CheckDefinition, PageKind } from "../types";

/** Also the render-target order of `representativePages`, which the runner starts during the crawl. */
export const REQUIRED_TEMPLATES: readonly PageKind[] = ["home", "collection", "product", "cart"];
/** Skips that are policy or sampling decisions (our page and download budgets), not pages that failed to load. */
const NOT_A_FAILURE = /^(page budget reached|not HTML|robots\.txt disallows|fetch failed: (total download budget reached|(compressed )?response exceeded (the total download|byte) budget))/;

/** No healthy storefront score without inspecting each required shopping template. */
export const templateCoverage: CheckDefinition = {
  id: "audit.template.coverage", category: "storefront-js", class: "verified", severity: "major", weight: 0,
  tags: ["public", "internal", "shopify"], requiredEvidence: [], countUnit: "required coverage requirement", ruleVersion: 4,
  fixTemplateId: "audit.template.coverage", applicability: () => true,
  evaluate: (context) => {
    const missing = REQUIRED_TEMPLATES.filter((kind) => !context.pages.some((page) =>
      page.snapshot.kind === kind && context.renderEvidence.some((run) =>
        (run.requestedUrl ?? run.url) === page.snapshot.finalUrl && run.auditsPresent.includes("errors-in-console") && !run.browser?.incompleteReason && !run.browser?.blockedRequests,
      ),
    ));
    const failedPages = context.skipped.filter((entry) => !NOT_A_FAILURE.test(entry.reason) && !/^HTTP 4(04|10)$/.test(entry.reason) && !context.linkProbes.some((probe) => probe.url === entry.url && (probe.status === 404 || probe.status === 410)));
    // A sample survives a few pages that timed out or were throttled; a crawl that mostly failed does not.
    // A full-inventory audit (the app) promises every page, so there any failure leaves coverage open.
    const crawlFailed = failedPages.length > 0 && (context.inventoryComplete === true || failedPages.length >= context.pages.length);
    const incompleteInventory = context.inventoryComplete === true && (context.coverage?.truncated === true || context.skipped.length > 0);
    const reasons = [
      ...(missing.length ? [`No completed HTML and console evidence for required templates: ${missing.join(", ")}`] : []),
      ...(crawlFailed ? [`${failedPages.length} requested pages could not be inspected or their outcome established`] : []),
      ...(incompleteInventory ? ["Full inventory coverage was requested but omitted pages remain"] : []),
    ];
    const unresolved = missing.length + Number(crawlFailed) + Number(incompleteInventory);
    return {
      status: unresolved ? "unknown" : "pass",
      counts: { unit: "required coverage requirement", inspected: REQUIRED_TEMPLATES.length + 1 + Number(context.inventoryComplete === true), failed: 0, skipped: 0, unresolved },
      findings: [], unknownReason: reasons.length ? reasons.join("; ") : undefined,
    };
  },
};

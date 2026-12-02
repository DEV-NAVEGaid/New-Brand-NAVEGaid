import type { CheckDefinition, CheckOutcome, Finding, RenderEvidence, Severity } from "../types";
import { unknown } from "../registry";
import { normalizeSignature, stableKey } from "../stable-key";

/**
 * Storefront JS checks, driven by rendered evidence.
 *
 * An error message proves that an event happened in a browser; it does not by
 * itself prove the shopping flow is broken. So severity comes from a declared
 * impact rule, and third-party ad/tracker noise is downgraded rather than
 * presented as a store defect.
 */

const THIRD_PARTY_NOISE =
  /(doubleclick|googletagmanager|google-analytics|googleads|gtag|facebook\.net|connect\.facebook|hotjar|clarity\.ms|tiktok|pinterest|snapchat|criteo|klaviyo|attentive|yotpo\.com\/.*shopify|cdn\.shopify\.com\/.*analytics)/i;

const THIRD_PARTY_RESOURCE =
  /(doubleclick|googletagmanager|google-analytics|googleads|facebook\.net|hotjar|clarity\.ms|tiktok|pinterest|snapchat|criteo|klaviyo)/i;

/**
 * Shopify's own platform traffic: analytics (monorail, *.shopifysvc.com),
 * Shop Pay / shop.app and the /shopifycloud/ scripts Shopify injects. The
 * merchant cannot change these, and the lab browser often blocks or throttles
 * them, so they are not store findings and are left out of the counts.
 */
const SHOPIFY_PLATFORM =
  /(?:^|[/.@\s])(?:[a-z0-9-]+\.)*(?:shopifysvc\.com|shopifycloud\.com|shop\.app)\b|\/shopifycloud\/|\/\.well-known\/shopify\/|\bmonorail\b/i;

export function isShopifyPlatform(text: string): boolean {
  return SHOPIFY_PLATFORM.test(text);
}

function impactOf(entry: RenderEvidence["consoleErrors"][number]): Severity {
  if (entry.source === "exception") return "major";
  const haystack = `${entry.description} ${entry.sourceLocation?.url ?? ""}`;
  return THIRD_PARTY_NOISE.test(haystack) ? "info" : "major";
}

export const jsConsoleError: CheckDefinition = {
  id: "js.console.error",
  category: "storefront-js",
  class: "verified",
  severity: "major",
  weight: 3,
  tags: ["public"],
  requiredEvidence: ["psi"],
  countUnit: "rendered page run",
  ruleVersion: 3,
  fixTemplateId: "js.console.error",
  applicability: () => true,
  evaluate: (context): CheckOutcome => {
    if (context.renderEvidence.length === 0) {
      return unknown("rendered page run", "no rendered run completed, so no console could be observed");
    }

    const findings: Finding[] = [];
    let failedRuns = 0;
    const missingTargets = (context.renderTargets ?? []).filter((url) =>
      !context.renderEvidence.some((run) => (run.requestedUrl ?? run.url) === url),
    ).length;
    let unresolved = missingTargets;

    for (const run of context.renderEvidence) {
      if (!run.auditsPresent.includes("errors-in-console")) {
        unresolved += 1;
        continue;
      }
      if (run.browser?.incompleteReason || run.browser?.blockedRequests) unresolved += 1;
      const entries = run.consoleErrors.filter((entry) => !isShopifyPlatform(`${entry.description} ${entry.sourceLocation?.url ?? ""}`));
      if (entries.some((entry) => impactOf(entry) !== "info")) failedRuns += 1;
      // One finding per distinct error per page, however often it was logged.
      const seen = new Set<string>();
      for (const entry of entries) {
        const severity = impactOf(entry);
        const signature = normalizeSignature(`${entry.source}: ${entry.description}`);
        const key = stableKey({ checkId: "js.console.error", page: run.url, unit: signature, viewport: run.strategy });
        if (seen.has(key)) continue;
        seen.add(key);
        findings.push({
          key,
          checkId: "js.console.error",
          class: "verified",
          category: "storefront-js",
          severity,
          title: severity === "info" ? "Third-party script logged an error" : "Browser console error",
          detail:
            severity === "info"
              ? "A third-party or tracker script failed. Confirm whether the integration still works."
              : "This error was recorded while the page ran. Confirm the affected interaction still works.",
          fixTemplateId: "js.console.error",
          evidence: [
            {
              source: "psi",
              url: run.url,
              unit: signature,
              snippet: entry.description.slice(0, 400),
              sourceLocation: entry.sourceLocation,
              viewport: run.strategy,
              observedAt: run.fetchedAt,
            },
          ],
        });
      }
    }

    return {
      // A missing run or two is judged like any sample: the registry marks it "not checked" only when mostly unresolved.
      status: failedRuns > 0 ? "fail" : "pass",
      counts: { unit: "rendered page run", inspected: context.renderEvidence.length + missingTargets, failed: failedRuns, skipped: 0, unresolved },
      findings,
      unknownReason: unresolved > 0 ? `${unresolved} rendered page runs did not supply console evidence` : undefined,
    };
  },
};

export const jsNetworkFailure: CheckDefinition = {
  id: "js.network.failure",
  category: "storefront-js",
  class: "verified",
  severity: "major",
  weight: 2,
  tags: ["public"],
  requiredEvidence: ["psi"],
  countUnit: "script or data request",
  ruleVersion: 2,
  fixTemplateId: "js.network.failure",
  applicability: () => true,
  evaluate: (context): CheckOutcome => {
    if (context.renderEvidence.length === 0) {
      return unknown("script or data request", "no rendered run completed, so no request log was captured");
    }

    const findings: Finding[] = [];
    let inspected = 0;
    let unresolved = 0;

    for (const run of context.renderEvidence) {
      if (!run.auditsPresent.includes("network-requests")) {
        unresolved += 1;
        inspected += 1;
        continue;
      }
      for (const request of run.networkRequests) {
        const relevant = request.resourceType === "Script" || request.resourceType === "XHR" || request.resourceType === "Fetch";
        if (!relevant || isShopifyPlatform(request.url)) continue;
        inspected += 1;
        if (request.statusCode === 0) {
          unresolved += 1;
          continue;
        }
        if (request.statusCode < 400) continue;

        const thirdParty = THIRD_PARTY_RESOURCE.test(request.url);
        findings.push({
          key: stableKey({
            checkId: "js.network.failure",
            page: run.url,
            unit: `${request.resourceType}:${request.url}`,
            viewport: run.strategy,
          }),
          checkId: "js.network.failure",
          class: "verified",
          category: "storefront-js",
          severity: thirdParty ? "info" : "major",
          title: `${request.resourceType} request failed with ${request.statusCode}`,
          detail: thirdParty
            ? "A third-party request failed. The store may still work without it."
            : "A first-party script or data request failed while the page ran.",
          fixTemplateId: "js.network.failure",
          evidence: [
            {
              source: "psi",
              url: run.url,
              unit: request.url,
              detail: `${request.resourceType} ${request.statusCode} (${request.mimeType})`,
              statusCode: request.statusCode,
              viewport: run.strategy,
              observedAt: run.fetchedAt,
            },
          ],
        });
      }
    }

    if (inspected === unresolved && unresolved > 0) {
      return unknown("script or data request", `all ${unresolved} request outcomes were inconclusive`);
    }

    // Third-party failures stay listed as info but do not fail the store's check.
    const failed = findings.filter((finding) => finding.severity !== "info").length;
    return {
      status: failed > 0 ? "fail" : "pass",
      counts: { unit: "script or data request", inspected, failed, skipped: 0, unresolved },
      findings,
    };
  },
};

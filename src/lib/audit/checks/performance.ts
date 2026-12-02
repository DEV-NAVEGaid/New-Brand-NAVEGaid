import type { AuditContext, CheckDefinition, Finding, RenderEvidence } from "../types";
import { unknown } from "../registry";
import { stableKey } from "../stable-key";

function measuredFinding(id: string, run: RenderEvidence, unit: string, title: string, detail: string, severity: Finding["severity"] = "minor"): Finding {
  return {
    key: stableKey({ checkId: id, page: run.url, unit, viewport: run.strategy }),
    checkId: id, class: "verified", category: "performance", severity, title, detail, fixTemplateId: id,
    evidence: [{ source: "psi", url: run.url, unit, detail, viewport: run.strategy, observedAt: run.fetchedAt }],
  };
}

function networkCheck(id: string, unit: string, evaluate: (run: RenderEvidence) => { inspected: number; findings: Finding[] }): CheckDefinition {
  return {
    id, category: "performance", class: "verified", severity: "minor", weight: id === "perf.image.large" ? 1 : 0,
    tags: ["public", "internal"], requiredEvidence: ["psi"], countUnit: unit, ruleVersion: 1, fixTemplateId: id,
    applicability: () => true,
    evaluate: (context) => {
      if (!context.renderEvidence.length) return unknown(unit, "No rendered network log was collected");
      let inspected = 0;
      let unresolved = 0;
      const findings: Finding[] = [];
      for (const run of context.renderEvidence) {
        if (!run.auditsPresent.includes("network-requests")) { unresolved += 1; continue; }
        const result = evaluate(run);
        inspected += result.inspected;
        findings.push(...result.findings);
      }
      return { status: findings.length ? "fail" : "pass", counts: { unit, inspected: inspected + unresolved, failed: findings.length, skipped: 0, unresolved }, findings, unknownReason: unresolved ? `${unresolved} runs lacked network evidence` : undefined };
    },
  };
}

export const perfImageLarge = networkCheck("perf.image.large", "rendered image request", (run) => {
  const images = run.networkRequests.filter((request) => request.resourceType === "Image" && request.statusCode >= 200 && request.statusCode < 300);
  return {
    inspected: images.length,
    findings: images.filter((request) => request.transferSize > 500_000).map((request) => measuredFinding(
      "perf.image.large", run, request.url, `Image transferred ${Math.round(request.transferSize / 1000)} KB`,
      "This image exceeded the 500 KB transfer-size threshold in this lab run. Review its dimensions and compression.",
    )),
  };
});

export const perfImageFormat = networkCheck("perf.image.format", "rendered image request", (run) => {
  const images = run.networkRequests.filter((request) => request.resourceType === "Image" && request.statusCode >= 200 && request.statusCode < 300);
  return {
    inspected: images.length,
    findings: images.filter((request) => ["image/jpeg", "image/png"].includes(request.mimeType.toLowerCase())).map((request) => measuredFinding(
      "perf.image.format", run, request.url, `Image was served as ${request.mimeType}`,
      "The observed response used JPEG or PNG. Compare WebP or AVIF for this image; format alone does not establish an error or a size saving.", "info",
    )),
  };
});

export const perfScriptCount = networkCheck("perf.script.count", "rendered page run", (run) => {
  const scripts = new Set(run.networkRequests.filter((request) => request.resourceType === "Script").map((request) => request.url));
  return {
    inspected: 1,
    findings: scripts.size > 20 ? [measuredFinding("perf.script.count", run, "script-requests", `${scripts.size} distinct script URLs requested`,
      "This run exceeded the 20-script review threshold. Attribution to Shopify apps and performance impact require review.", "info")] : [],
  };
});

export const perfRenderBlocking: CheckDefinition = {
  id: "perf.render.blocking", category: "performance", class: "verified", severity: "minor", weight: 1,
  tags: ["public", "internal"], requiredEvidence: ["psi"], countUnit: "rendered page run", ruleVersion: 1, fixTemplateId: "perf.render.blocking",
  applicability: () => true,
  evaluate: (context) => {
    if (!context.renderEvidence.length) return unknown("rendered page run", "No rendered resource audit was collected");
    let unresolved = 0;
    const findings: Finding[] = [];
    let failed = 0;
    for (const run of context.renderEvidence) {
      // Lighthouse 13 replaced the audit with an insight of the same table shape.
      const audit = run.auditDetails?.["render-blocking-insight"] ?? run.auditDetails?.["render-blocking-resources"];
      if (!audit?.items) { unresolved += 1; continue; }
      const blocking = audit.items.filter((item) => item.wastedMs !== 0);
      if (blocking.length) failed += 1;
      for (const [index, item] of blocking.entries()) {
        const unit = typeof item.url === "string" ? item.url : `resource-${index + 1}`;
        findings.push(measuredFinding("perf.render.blocking", run, unit, "Lighthouse reported a render-blocking resource",
          typeof item.url === "string" ? item.url : "The Lighthouse resource audit listed this resource as render-blocking."));
      }
    }
    return { status: findings.length ? "fail" : "pass", counts: { unit: "rendered page run", inspected: context.renderEvidence.length, failed, skipped: 0, unresolved }, findings, unknownReason: unresolved ? "Render-blocking audit was unavailable in one or more runs" : undefined };
  },
};

function fieldCheck(metric: "lcpMs" | "inpMs" | "cls", limit: number): CheckDefinition {
  const id = `perf.${metric === "lcpMs" ? "lcp" : metric === "inpMs" ? "inp" : "cls"}.field`;
  return {
    id, category: "performance", class: "verified", severity: "major", weight: 2,
    tags: ["public", "internal"], requiredEvidence: ["crux"], countUnit: "field metric URL", ruleVersion: 1, fixTemplateId: id,
    // Google publishes field data only for pages with enough real visitors: without it there is nothing to check.
    applicability: (context) => context.fieldMetrics.length > 0 || context.capabilities.fieldMetrics !== undefined,
    evaluate: (context: AuditContext) => {
      if (!context.fieldMetrics.length) return unknown("field metric URL", "No real-user field metrics are available; lab measurements are separate");
      let unresolved = 0;
      let unpublished = 0;
      const findings: Finding[] = [];
      for (const entry of context.fieldMetrics) {
        const value = entry[metric];
        // Google leaves out a metric it has too few real visits for (2026-10-30 morgenfreude.com: no INP for the
        // whole store). As for a store without field data, there is nothing to check: not counted, not unknown.
        if (value === undefined) { unpublished += 1; continue; }
        if (!Number.isFinite(value) || value < 0) { unresolved += 1; continue; }
        if (value <= limit) continue;
        findings.push({
          key: stableKey({ checkId: id, page: entry.url, unit: metric }), checkId: id, class: "verified", category: "performance", severity: "major",
          title: `Field ${metric.replace("Ms", "").toUpperCase()} exceeds the good threshold`, detail: `${value}${metric === "cls" ? "" : " ms"}; threshold ${limit}.`, fixTemplateId: id,
          evidence: [{ source: "crux", url: entry.url, unit: metric, detail: `value=${value}; ${entry.url === context.origin ? "scope=whole store (origin)" : "scope=this page"}; collectionPeriod=${entry.collectionPeriod ?? "not supplied"}`, observedAt: context.capabilities.now().toISOString() }],
        });
      }
      return { status: findings.length ? "fail" : "pass", counts: { unit: "field metric URL", inspected: context.fieldMetrics.length - unpublished, failed: findings.length, skipped: 0, unresolved }, findings, unknownReason: unresolved ? `The ${metric} metric was unusable for ${unresolved} URLs` : undefined };
    },
  };
}

export const perfLcpField = fieldCheck("lcpMs", 2500);
export const perfInpField = fieldCheck("inpMs", 200);
export const perfClsField = fieldCheck("cls", 0.1);

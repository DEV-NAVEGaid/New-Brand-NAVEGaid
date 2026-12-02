import { describe, expect, it } from "vitest";
import type { AuditReport, Finding } from "@/lib/audit/types";
import { renderAuditReportHtml } from "./report-html";

const observedAt = "2026-10-06T12:00:00Z";
const finding: Finding = {
  key: "verified", checkId: "seo.description.missing", class: "verified", category: "seo", severity: "major", title: "Missing description",
  evidence: [{ source: "fetch", url: "https://shop.test/products/a", unit: "inspected page", observedAt, selector: "head", snippet: "<script>alert('bad')</script>", sourceLocation: { url: "https://shop.test/theme.js", line: 10, column: 2 }, viewport: "mobile", locale: "en" }],
};
function report(): AuditReport {
  return {
    schemaVersion: 1, auditId: "test", target: "https://shop.test", startedAt: observedAt, finishedAt: observedAt, cacheAgeSeconds: null,
    coverage: { pagesDiscovered: 90, pagesInspected: 40, pagesSkipped: [{ url: "https://shop.test/private", reason: "robots exclusion" }], truncated: true, robots: { fetched: true, allowsAll: false }, sitemapUrlsFound: 1, notes: ["Limited sample"], failedRenderPages: [{ url: "https://shop.test/cart", reason: "Renderer timed out" }] },
    score: { eligible: false, value: null, reason: "Cart could not be inspected", profile: "public", categories: [] },
    severityCounts: { critical: 0, major: 1, minor: 0, info: 0 }, publicCounts: { brokenDestinations: 0, pagesAffected: 0, inspectedPagesMissingDescription: 1, consoleErrorSignatures: 0, consoleErrorOccurrences: 0 },
    checks: [{ checkId: "js.console.error", category: "storefront-js", class: "verified", severity: "major", status: "unknown", ruleVersion: 1, counts: { unit: "page", inspected: 0, failed: 0, skipped: 0, unresolved: 1 }, findings: [], unknownReason: "Cart renderer unavailable" }],
    findings: [finding], aiFindings: [], aiStatus: "not_requested",
  };
}

describe("complete private HTML report", () => {
  it("escapes all store-controlled content and prohibits scripts, external assets, indexing and referrers", () => {
    const source = report();
    const html = renderAuditReportHtml({ ...source, target: '<img src=x onerror="alert(1)">', findings: [{ ...finding, title: "<svg/onload=alert(1)>", detail: "<iframe>bad</iframe>" }] }, "en");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<svg/onload");
    expect(html).not.toContain("<iframe>");
    expect(html).toContain("&#60;script&#62;");
    expect(html).toContain('name="robots" content="noindex,nofollow"');
    expect(html).toContain('name="referrer" content="no-referrer"');
    expect(html).toContain("default-src 'none'");
  });

  it("exports every finding with source, exact URL, timestamp and fix instructions", () => {
    const html = renderAuditReportHtml({ ...report(), findings: Array.from({ length: 75 }, (_, index) => ({ ...finding, key: String(index), title: `Finding ${index}` })) }, "en");
    expect(html).toContain("Deterministic findings (75)");
    expect(html).toContain("Finding 74");
    expect(html).toContain("https://shop.test/products/a");
    expect(html).toContain(`fetch / ${observedAt}`);
    expect(html).toContain("https://shop.test/theme.js:10:2");
    expect(html).toContain("<ol>");
  });

  it("shows incomplete coverage without a numeric score and keeps suggestions separate", () => {
    const ai: Finding = { ...finding, key: "ai", class: "ai", title: "Possible clipping", reviewLabel: "Review screenshot" };
    const html = renderAuditReportHtml({ ...report(), findings: [finding, ai], aiFindings: [ai], aiStatus: "complete" }, "en");
    expect(html).toContain("Audit incomplete — score unavailable");
    expect(html).toContain("40 pages inspected of 90 discovered");
    expect(html).toContain("this is a sample, not full-catalogue coverage");
    expect(html).toContain("Cart renderer unavailable");
    expect(html).toContain("robots exclusion");
    expect(html).toContain("Renderer timed out");
    expect(html).toContain("Deterministic findings (1)");
    expect(html.indexOf("Possible clipping")).toBeGreaterThan(html.indexOf("AI-assisted observations — possible issues, review these"));
    expect(html).toContain("Possible issue, review this.");
  });

  it("empty AI review never implies visual correctness", () => {
    expect(renderAuditReportHtml(report(), "de")).toContain("This does not establish that the storefront has no visual or copy problems.");
  });
});

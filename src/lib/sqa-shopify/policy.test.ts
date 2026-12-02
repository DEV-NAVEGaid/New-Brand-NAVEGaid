import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuditReport, Finding } from "@/lib/audit/types";
import type { FindingHistory, ShopifyTenant } from "./types";
import { assertScanAllowed, reconcileFindings } from "./policy";

const now = Date.parse("2026-10-06T10:00:00Z");
const tenant: ShopifyTenant = { shop: "merchant.myshopify.com", installed: true, installationId: "generation", installedAtMs: now,
  encryptedToken: "ciphertext", scopes: ["read_products"], tokenExpiresAtMs: null, plan: "free", subscriptionId: null,
  subscriptionStatus: null, billingPeriodEndMs: null, usageMonth: "2026-10", scansUsed: 0, visualUsed: 0, activeScanId: null, updatedAtMs: now };
const finding: Finding = { key: "stable", checkId: "link.internal.broken", class: "verified", category: "links", severity: "critical", title: "Broken link", detail: "404 observed",
  evidence: [{ source: "fetch", url: "https://merchant.test/", observedAt: new Date(now).toISOString(), unit: "/gone" }] };
const old: FindingHistory = { key: finding.key, finding, state: "new", firstSeenAt: "2026-10-01T00:00:00Z", lastSeenAt: "2026-10-01T00:00:00Z", lastSeenScanId: "old", resolvedAt: null,
  dismissed: true, dismissedAt: "2026-10-01T01:00:00Z", dismissalReason: "Known issue", ruleVersion: 1, rulesSignature: "rules" };
function report(): AuditReport {
  return { schemaVersion: 1, auditId: "new", target: "https://merchant.test/", startedAt: new Date(now).toISOString(), finishedAt: new Date(now).toISOString(), cacheAgeSeconds: null,
    coverage: { pagesDiscovered: 1, pagesInspected: 1, inspectedUrls: ["https://merchant.test/"], pagesSkipped: [], truncated: false, robots: { fetched: true, allowsAll: true }, sitemapUrlsFound: 0, notes: [] },
    checks: [{ checkId: finding.checkId, class: "verified", category: "links", severity: "critical", ruleVersion: 1, status: "pass", counts: { unit: "link", inspected: 1, failed: 0, skipped: 0, unresolved: 0 }, findings: [] }],
    findings: [], aiFindings: [], aiStatus: "not_requested", score: { value: null, eligible: false, profile: "test", categories: [] },
    severityCounts: { critical: 0, major: 0, minor: 0, info: 0 }, publicCounts: { brokenDestinations: 0, pagesAffected: 0, inspectedPagesMissingDescription: 0, consoleErrorSignatures: 0, consoleErrorOccurrences: 0 } };
}
afterEach(() => vi.unstubAllEnvs());
describe("Shopify scan quota", () => {
  it("enforces ten free scans, calendar reset and one active scan", () => {
    expect(assertScanAllowed({ ...tenant, scansUsed: 9 }, "deterministic", now).used).toBe(9);
    expect(() => assertScanAllowed({ ...tenant, scansUsed: 10 }, "deterministic", now)).toThrow("10 deterministic");
    expect(assertScanAllowed({ ...tenant, scansUsed: 10, usageMonth: "2026-09" }, "deterministic", now).used).toBe(0);
    expect(() => assertScanAllowed({ ...tenant, activeScanId: "running" }, "deterministic", now)).toThrow("already active");
  });
  it("requires active paid billing and ready visual execution before consumption", () => {
    const paid = { ...tenant, plan: "starter" as const, subscriptionStatus: "ACTIVE", subscriptionId: "subscription", billingPeriodEndMs: now + 86400000 };
    expect(() => assertScanAllowed(tenant, "visual", now, true)).toThrow("active paid");
    expect(() => assertScanAllowed(paid, "visual", now)).toThrow("No quota");
    expect(assertScanAllowed({ ...paid, scansUsed: 50_000 }, "deterministic", now).used).toBe(0);
    expect(() => assertScanAllowed(paid, "visual", now, true)).toThrow("quotas");
    vi.stubEnv("SQA_STARTER_VISUAL_LIMIT", "2");
    expect(assertScanAllowed(paid, "visual", now, true).period).toContain("subscription:");
    expect(() => assertScanAllowed({ ...paid, usageMonth: `subscription:subscription:${paid.billingPeriodEndMs}`, visualUsed: 2 }, "visual", now, true)).toThrow("visual quota");
    expect(() => assertScanAllowed({ ...paid, subscriptionStatus: "CANCELLED" }, "visual", now, true)).toThrow("active paid");
  });
});
describe("persistent finding history", () => {
  it("preserves first seen and dismissals on recurring issues, including worker retries", () => {
    const current = { ...report(), findings: [finding] };
    const history = reconcileFindings([old], current, "rules")[0];
    expect(history).toMatchObject({ state: "recurring", firstSeenAt: old.firstSeenAt, dismissed: true, dismissalReason: "Known issue", lastSeenScanId: "new" });
    const initial = reconcileFindings([], current, "rules")[0];
    expect(reconcileFindings([initial], current, "rules")[0].state).toBe("new");
  });
  it("resolves only matching rule versions and inspected locations with no unknown coverage", () => {
    expect(reconcileFindings([old], report(), "rules")[0].state).toBe("resolved");
    for (const change of ["unknown", "skipped", "unresolved", "truncated", "uninspected", "rule"]) {
      const base = report();
      const altered: AuditReport = { ...base,
        coverage: { ...base.coverage, truncated: change === "truncated", inspectedUrls: change === "uninspected" ? [] : base.coverage.inspectedUrls },
        checks: base.checks.map((check) => ({ ...check, status: change === "unknown" ? "unknown" : check.status, ruleVersion: change === "rule" ? 2 : check.ruleVersion,
          counts: { ...check.counts, skipped: change === "skipped" ? 1 : 0, unresolved: change === "unresolved" ? 1 : 0 } })) };
      expect(reconcileFindings([old], altered, "rules")).toEqual([]);
    }
    expect(reconcileFindings([old], report(), "changed-rules")).toEqual([]);
  });
});

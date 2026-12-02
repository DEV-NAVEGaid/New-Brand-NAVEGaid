import { gunzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hashOptimizerToken } from "@/lib/product-optimizer/auth";
import type { AuditReport, Finding } from "@/lib/audit/types";
import type { StoreAuditJobRecord } from "./types";

const state = vi.hoisted(() => ({ records: new Map<string, StoreAuditJobRecord>(), getFile: vi.fn(), putFile: vi.fn(), deleteFile: vi.fn(), db: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/firebase/storage", () => ({ getPrivate: state.getFile, putPrivate: state.putFile, deletePrivate: state.deleteFile, deletePrivatePrefix: vi.fn() }));
vi.mock("@/lib/firebase/admin", () => ({ initFirebaseAdmin: state.db }));
import { auditToPublic, getAuthorizedAudit, readCheckpoint, readReport, saveCheckpoint, saveReport } from "./server";

const now = new Date("2026-10-06T10:00:00Z");
const jobId = "46cb07f8-82e1-4b06-a97e-86c23b5c2991";
const token = "private-job-token";
const privateUrl = "https://shop.example/products/private-product";
const finding: Finding = {
  key: "private-finding-key", checkId: "seo.description.missing", class: "verified", category: "seo", severity: "minor",
  title: "Missing description", detail: "private finding detail", fixTemplateId: "private-fix-id",
  evidence: [{ source: "fetch", observedAt: now.toISOString(), url: privateUrl, unit: privateUrl, selector: "#private-selector", snippet: "private HTML snippet", sourceLocation: { url: "https://shop.example/private-script.js", line: 15 } }],
};
const report: AuditReport = {
  schemaVersion: 1, auditId: "original-owner", target: "https://shop.example/", startedAt: now.toISOString(), finishedAt: now.toISOString(), cacheAgeSeconds: null,
  coverage: {
    pagesDiscovered: 10, pagesInspected: 3, pagesSkipped: [{ url: privateUrl, reason: `Failed at ${privateUrl}` }], truncated: true,
    robots: { fetched: true, allowsAll: false, status: 200, reason: `Policy for ${privateUrl}` }, sitemapUrlsFound: 5,
    notes: [`Discovered ${privateUrl}`], inspectedUrls: [privateUrl], renderedPages: [privateUrl], failedRenderPages: [{ url: privateUrl, reason: "private render failure" }],
  },
  score: { value: null, eligible: false, reason: "required checks unresolved", profile: "test", categories: [] },
  severityCounts: { critical: 0, major: 0, minor: 1, info: 0 },
  publicCounts: { brokenDestinations: 0, pagesAffected: 0, inspectedPagesMissingDescription: 1, consoleErrorSignatures: 0, consoleErrorOccurrences: 0 },
  checks: [
    { checkId: finding.checkId, category: "seo", class: "verified", status: "fail", severity: "minor", ruleVersion: 1, counts: { unit: "inspected page", inspected: 3, failed: 1, skipped: 0, unresolved: 0 }, findings: [finding] },
    { checkId: "js.console.error", category: "storefront-js", class: "verified", status: "unknown", severity: "major", ruleVersion: 1, counts: { unit: "rendered page", inspected: 3, failed: 0, skipped: 0, unresolved: 3 }, findings: [], unknownReason: `Could not render ${privateUrl}` },
  ],
  findings: [finding], aiFindings: [{ ...finding, class: "ai", title: "private AI suggestion", reviewLabel: "possible issues, review these" }], aiStatus: "complete",
};
function record(overrides: Partial<StoreAuditJobRecord> = {}): StoreAuditJobRecord {
  return {
    tokenHash: hashOptimizerToken(token), locale: "en", origin: "https://shop.example", ipHash: "private-ip-hash", status: "complete", stage: null,
    pagesInspected: 3, pageBudget: 40, attempts: 1, leaseUntilMs: 0, unlocked: false,
    reportPath: "private/report-path.json", checkpointPath: "private/checkpoint-path.json", leaseId: "private-lease-id", emailDigest: "private-email-digest",
    createdAt: now, updatedAt: now, expiresAt: new Date(now.getTime() + 86400000), ...overrides,
  };
}

describe("audit authorization and public projection", () => {
  beforeEach(() => {
    vi.useFakeTimers(); vi.setSystemTime(now); state.records.clear(); state.records.set(jobId, record());
    state.getFile.mockReset().mockImplementation(async () => Buffer.from(JSON.stringify(report)));
    state.putFile.mockReset(); state.deleteFile.mockReset(); state.db.mockReset().mockReturnValue({
      collection: () => ({ doc: (id: string) => ({ id, get: async () => ({ exists: state.records.has(id), data: () => state.records.get(id) }) }) }),
    });
  });
  afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

  it("free results contain counts and statuses without evidence, fix text or private job fields", async () => {
    const result = await auditToPublic(jobId, record());
    expect(result).toMatchObject({ unlocked: false, summary: { publicCounts: { inspectedPagesMissingDescription: 1 }, coverage: { pagesInspected: 3 } }, checks: [{ checkId: "seo.description.missing", failed: 1 }, { status: "unknown" }] });
    expect(result.details).toBeUndefined();
    const json = JSON.stringify(result);
    for (const secret of [privateUrl, "#private-selector", "private HTML snippet", "private finding detail", "private-finding-key", "private-script.js", "private AI suggestion", "private-fix-id", token, record().tokenHash, "private-ip-hash", "private/report-path.json", "private/checkpoint-path.json", "private-email-digest", "private-lease-id"]) {
      expect(json).not.toContain(secret);
    }
    expect(result.summary?.coverage.inspectedUrls).toBeUndefined();
    expect(result.checks?.[1].unknownReason).toBe("Could not render a page");
  });

  it("sharing an unlocked owner's artifact does not unlock another visitor", async () => {
    const owner = await auditToPublic("owner", record({ unlocked: true }));
    expect(owner.details?.[0].findings[0].evidence[0].url).toBe(privateUrl);
    const follower = await auditToPublic(jobId, record({ cachedFromId: "owner", unlocked: false }));
    expect(follower.details).toBeUndefined(); expect(follower.cacheAgeSeconds).toBe(0);
    expect(JSON.stringify(follower)).not.toContain(privateUrl);
    expect(state.getFile).toHaveBeenCalledWith("private/report-path.json");
  });

  it("reads a visitor's AI artifact only after unlock and separates observations from deterministic checks", async () => {
    const aiPath = "private/visitor-ai-report.json";
    const unlocked = await auditToPublic(jobId, record({ unlocked: true, aiReportPath: aiPath, observations: { status: "complete", attempts: 1, leaseUntilMs: 0 } }));
    expect(state.getFile).toHaveBeenLastCalledWith(aiPath);
    expect(unlocked).toMatchObject({ observationsStatus: "complete", aiFindings: [{ class: "ai", title: "private AI suggestion" }] });
    expect(unlocked.checks).toHaveLength(2);
    const locked = await auditToPublic(jobId, record({ unlocked: false, aiReportPath: aiPath, observations: { status: "failed", attempts: 3, leaseUntilMs: 0, error: "private AI failure" } }));
    expect(state.getFile).toHaveBeenLastCalledWith("private/report-path.json");
    expect(locked.aiFindings).toBeUndefined(); expect(locked.observationsStatus).toBeUndefined();
    expect(JSON.stringify(locked)).not.toContain("private AI");
  });

  it("never reads private artifacts for unfinished or failed jobs", async () => {
    for (const status of ["queued", "running", "failed"] as const) {
      const result = await auditToPublic(jobId, record({ status, error: "Scan unavailable" }));
      expect(result.details).toBeUndefined(); expect(result.summary).toBeUndefined();
      expect(result.error).toBe(status === "failed" ? "Scan unavailable" : undefined);
    }
    expect(state.getFile).not.toHaveBeenCalled();
  });

  it("requires the matching bearer token and an existing, unexpired job", async () => {
    expect(await getAuthorizedAudit(jobId, token)).toMatchObject({ ref: { id: jobId } });
    expect(await getAuthorizedAudit(jobId, "wrong-token")).toBeNull();
    expect(await getAuthorizedAudit(jobId, "")).toBeNull();
    expect(await getAuthorizedAudit("invalid-id", token)).toBeNull();
    expect(await getAuthorizedAudit("eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee", token)).toBeNull();
    state.records.set(jobId, record({ expiresAt: new Date(now.getTime() - 1) }));
    expect(await getAuthorizedAudit(jobId, token)).toBeNull();
    expect(state.getFile).not.toHaveBeenCalled();
  });

  it("expires access at the exact retention boundary, including Firestore timestamps", async () => {
    state.records.set(jobId, record({ expiresAt: now }));
    expect(await getAuthorizedAudit(jobId, token)).toBeNull();
    state.records.set(jobId, { ...record(), expiresAt: { toDate: () => now } } as unknown as StoreAuditJobRecord);
    expect(await getAuthorizedAudit(jobId, token)).toBeNull();
  });

  it("does not turn missing report or checkpoint files into empty successful data", async () => {
    state.getFile.mockResolvedValue(null);
    await expect(readReport("missing.json")).rejects.toThrow("Report not found");
    await expect(readCheckpoint("missing.json")).rejects.toThrow("Checkpoint not found");
  });

  it("stores reports and checkpoints only as private gzipped JSON files, and reads them back", async () => {
    await saveReport("report.json", report);
    await saveCheckpoint("checkpoint.json", { version: 1, auditId: jobId, target: report.target, configuration: "test", startedAt: now.toISOString(), stage: "crawl", fetches: [], probes: [], renders: [], fields: [] });
    for (const call of state.putFile.mock.calls) {
      expect(call[2]).toBe("application/gzip");
      expect(() => JSON.parse(gunzipSync(call[1]).toString("utf8"))).not.toThrow();
    }
    expect(state.putFile).toHaveBeenCalledTimes(2);
    state.getFile.mockResolvedValueOnce(state.putFile.mock.calls[0][1]);
    expect(await readReport("report.json")).toEqual(report);
  });
  it("still reads reports saved before compression", async () => {
    state.getFile.mockResolvedValueOnce(Buffer.from(JSON.stringify(report)));
    expect(await readReport("legacy.json")).toEqual(report);
  });
});

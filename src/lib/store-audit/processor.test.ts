import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DocumentReference } from "firebase-admin/firestore";
import type { AuditCheckpoint, RunAuditInput } from "@/lib/audit/runner";
import type { AuditReport } from "@/lib/audit/types";
import type { StoreAuditJobRecord } from "./types";

type Doc = Record<string, unknown>;
type Ref = { id: string; key: string };
type Tx = { get(ref: Ref): Promise<{ data(): Doc | undefined }>; update(ref: Ref, value: Doc): void };
const state = vi.hoisted(() => ({
  docs: new Map<string, Doc>(), queue: Promise.resolve(), run: vi.fn(), saveCheckpoint: vi.fn(),
  readCheckpoint: vi.fn(), saveReport: vi.fn(), deleteReport: vi.fn(), fetcher: vi.fn(), renderer: vi.fn(),
  browser: vi.fn(), closeBrowser: vi.fn(), browserRender: vi.fn(), putFile: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/audit/fetcher", () => ({ createNodeFetcher: state.fetcher }));
vi.mock("@/lib/audit/psi", () => ({ createPsiRenderer: state.renderer }));
vi.mock("@/lib/firebase/storage", () => ({ putPrivate: state.putFile }));
vi.mock("./browser", () => ({ createBrowserAuditRenderer: state.browser, isBrowserAuditConfigured: () => process.env.STORE_AUDIT_BROWSER_ENABLED === "1" }));
vi.mock("@/lib/audit/runner", () => ({ runAudit: state.run, PUBLIC_BUDGET: { maxPages: 40 } }));
vi.mock("./server", () => ({
  checkpointPath: (id: string, lease: string) => `${id}/checkpoints/${lease}.json`,
  reportPath: (id: string, lease: string) => `${id}/reports/${lease}.json`,
  toDate: (value: Date | { toDate(): Date } | undefined) => value instanceof Date ? value : value?.toDate() ?? new Date(0),
  saveCheckpoint: state.saveCheckpoint, readCheckpoint: state.readCheckpoint,
  saveReport: state.saveReport, deleteReport: state.deleteReport,
  digestOf: () => ({ score: null, eligible: false, pagesInspected: 3, checksFailed: 0, severityCounts: { critical: 0, major: 0, minor: 0, info: 0 } }),
}));
import { runStoreAuditJob, settleFollower } from "./processor";

const now = new Date("2026-10-06T10:00:00Z");
const report: AuditReport = {
  schemaVersion: 1, auditId: "audit", target: "https://shop.example/", startedAt: now.toISOString(), finishedAt: now.toISOString(), cacheAgeSeconds: null,
  coverage: { pagesDiscovered: 3, pagesInspected: 3, pagesSkipped: [], truncated: false, robots: { fetched: true, allowsAll: true }, sitemapUrlsFound: 0, notes: [] },
  score: { value: null, eligible: false, profile: "test", categories: [] },
  severityCounts: { critical: 0, major: 0, minor: 0, info: 0 },
  publicCounts: { brokenDestinations: 0, pagesAffected: 0, inspectedPagesMissingDescription: 0, consoleErrorSignatures: 0, consoleErrorOccurrences: 0 },
  checks: [], findings: [], aiFindings: [], aiStatus: "not_requested",
};
const checkpoint: AuditCheckpoint = { version: 1, auditId: "audit", target: "https://shop.example/", configuration: "test", startedAt: now.toISOString(), stage: "probe", fetches: [], probes: [], renders: [], fields: [] };
const db = {
  runTransaction: async (callback: (tx: Tx) => Promise<unknown>) => {
    const previous = state.queue;
    let release!: () => void;
    state.queue = new Promise<void>((resolve) => { release = resolve; });
    await previous;
    try {
      const writes = new Map<string, Doc>();
      const result = await callback({
        get: async (ref) => ({ data: () => state.docs.get(ref.key) }),
        update: (ref, value) => { writes.set(ref.key, { ...state.docs.get(ref.key), ...value }); },
      });
      for (const [key, value] of writes) state.docs.set(key, value);
      return result;
    } finally { release(); }
  },
};
function ref(id = "audit"): DocumentReference {
  return {
    id, key: id, firestore: db, parent: { doc: ref },
    get: async () => ({ data: () => state.docs.get(id) }),
    update: async (value: Doc) => { state.docs.set(id, { ...state.docs.get(id), ...value }); },
  } as unknown as DocumentReference;
}
function record(id = "audit") { return state.docs.get(id) as unknown as StoreAuditJobRecord; }

describe("durable audit worker", () => {
  beforeEach(() => {
    vi.useFakeTimers(); vi.setSystemTime(now); vi.stubEnv("PAGESPEED_API_KEY", "");
    vi.stubEnv("STORE_AUDIT_BROWSER_ENABLED", "");
    state.docs.clear();
    for (const mock of [state.run, state.saveCheckpoint, state.readCheckpoint, state.saveReport, state.deleteReport, state.fetcher, state.renderer]) mock.mockReset();
    state.run.mockResolvedValue(report); state.readCheckpoint.mockResolvedValue(checkpoint);
    state.browser.mockReset().mockResolvedValue({ renderEvidence: state.browserRender, close: state.closeBrowser });
    state.closeBrowser.mockReset().mockResolvedValue(undefined); state.putFile.mockReset().mockResolvedValue(undefined);
    state.saveCheckpoint.mockResolvedValue(undefined); state.saveReport.mockResolvedValue(undefined); state.deleteReport.mockResolvedValue(undefined);
    state.docs.set("audit", {
      tokenHash: "hash", locale: "en", origin: "https://shop.example", ipHash: "ip", status: "queued", stage: null,
      pagesInspected: 0, pageBudget: 40, attempts: 0, leaseUntilMs: 0, unlocked: false,
      createdAt: now, updatedAt: now, expiresAt: new Date(now.getTime() + 86400000),
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.useRealTimers(); });

  it("publishes a leased report and resumes its private checkpoint", async () => {
    state.docs.set("audit", { ...state.docs.get("audit"), checkpointPath: "audit/checkpoints/old.json" });
    expect(await runStoreAuditJob(ref())).toBe("complete");
    expect(state.readCheckpoint).toHaveBeenCalledWith("audit/checkpoints/old.json");
    expect(state.run).toHaveBeenCalledWith(expect.objectContaining({ checkpoint, auditId: "audit", target: "https://shop.example" }));
    expect(state.saveReport).toHaveBeenCalledWith(`audit/reports/${record().leaseId}.json`, report);
    expect(record()).toMatchObject({ status: "complete", leaseUntilMs: 0, pagesInspected: 3, attempts: 1 });
    expect(state.deleteReport).toHaveBeenCalledWith("audit/checkpoints/old.json");
  });

  it("does not execute while another worker owns an active lease", async () => {
    state.docs.set("audit", { ...state.docs.get("audit"), status: "running", leaseId: "other", leaseUntilMs: now.getTime() + 5000 });
    expect(await runStoreAuditJob(ref())).toBe("busy");
    expect(state.run).not.toHaveBeenCalled(); expect(record().leaseId).toBe("other");
  });

  it("uses the configured browser, saves private JPEGs and closes it after publication", async () => {
    vi.stubEnv("STORE_AUDIT_BROWSER_ENABLED", "1"); vi.stubEnv("PAGESPEED_API_KEY", "psi-key");
    expect(await runStoreAuditJob(ref())).toBe("complete");
    expect(state.run.mock.calls[0][0].capabilities.renderEvidence).toBe(state.browserRender);
    expect(state.renderer).not.toHaveBeenCalled();
    const sink = state.browser.mock.calls[0][0].screenshotSink;
    const bytes = Buffer.from("jpeg");
    const path = await sink({ bytes });
    expect(path).toMatch(/^store-audit\/audit\/screenshots\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/);
    expect(state.putFile).toHaveBeenCalledWith(path, bytes, "image/jpeg", false);
    expect(state.closeBrowser).toHaveBeenCalledOnce();
  });

  it("closes the configured browser when deterministic processing fails", async () => {
    vi.stubEnv("STORE_AUDIT_BROWSER_ENABLED", "1"); state.run.mockRejectedValue(new Error("failed"));
    expect(await runStoreAuditJob(ref())).toBe("yielded");
    expect(state.closeBrowser).toHaveBeenCalledOnce();
  });

  it.each(["complete", "failed", "follower", "cached"])("skips %s jobs", async (kind) => {
    state.docs.set("audit", {
      ...state.docs.get("audit"), ...(kind === "follower" ? { followsId: "leader" } : kind === "cached" ? { cachedFromId: "leader" } : { status: kind }),
    });
    expect(await runStoreAuditJob(ref())).toBe("skipped");
    expect(state.run).not.toHaveBeenCalled();
  });

  it("persists a checkpoint before yielding and does not spend a failure attempt", async () => {
    state.run.mockImplementation(async (input: RunAuditInput) => {
      vi.setSystemTime(now.getTime() + 230000);
      await input.onCheckpoint!(checkpoint);
      return report;
    });
    expect(await runStoreAuditJob(ref())).toBe("yielded");
    expect(state.saveCheckpoint).toHaveBeenCalledWith(`audit/checkpoints/${record().leaseId}.json`, checkpoint);
    expect(record()).toMatchObject({ status: "queued", attempts: 0, stage: "probe", leaseUntilMs: 0 });
    expect(record().checkpointPath).toContain("/checkpoints/");
    expect(state.saveReport).not.toHaveBeenCalled();
  });

  it("throttles checkpoint writes to one per interval", async () => {
    state.run.mockImplementation(async (input: RunAuditInput) => {
      for (let i = 0; i < 5; i++) await input.onCheckpoint!(checkpoint);
      vi.setSystemTime(now.getTime() + 61_000);
      await input.onCheckpoint!(checkpoint);
      return report;
    });
    expect(await runStoreAuditJob(ref())).toBe("complete");
    expect(state.saveCheckpoint).toHaveBeenCalledTimes(2);
  });

  it("fences checkpoint pointers when an expired worker was superseded", async () => {
    state.run.mockImplementation(async (input: RunAuditInput) => {
      state.docs.set("audit", { ...state.docs.get("audit"), leaseId: "successor", checkpointPath: "successor/private.json" });
      await input.onCheckpoint!(checkpoint);
      return report;
    });
    expect(await runStoreAuditJob(ref())).toBe("busy");
    expect(record()).toMatchObject({ status: "running", leaseId: "successor", checkpointPath: "successor/private.json" });
    expect(state.deleteReport).not.toHaveBeenCalled(); expect(state.saveReport).not.toHaveBeenCalled();
  });

  it("fences final publication and never overwrites a successor's completed report", async () => {
    state.saveReport.mockImplementation(async () => {
      state.docs.set("audit", { ...state.docs.get("audit"), status: "complete", leaseId: "successor", reportPath: "successor/report.json" });
    });
    expect(await runStoreAuditJob(ref())).toBe("busy");
    expect(record()).toMatchObject({ status: "complete", leaseId: "successor", reportPath: "successor/report.json" });
  });

  it("counts actual failures and stops retrying after three attempts", async () => {
    state.run.mockRejectedValue(new Error("Network unavailable"));
    expect(await runStoreAuditJob(ref())).toBe("yielded");
    expect(record()).toMatchObject({ status: "queued", attempts: 1 });
    expect(await runStoreAuditJob(ref())).toBe("yielded");
    expect(await runStoreAuditJob(ref())).toBe("failed");
    expect(record()).toMatchObject({ status: "failed", attempts: 3, leaseUntilMs: 0 });
    expect(await runStoreAuditJob(ref())).toBe("skipped");
    expect(state.run).toHaveBeenCalledTimes(3);
  });

  it("does not publish when checkpoint storage fails", async () => {
    state.saveCheckpoint.mockRejectedValue(new Error("Storage unavailable"));
    state.run.mockImplementation(async (input: RunAuditInput) => { await input.onCheckpoint!(checkpoint); return report; });
    expect(await runStoreAuditJob(ref())).toBe("yielded");
    expect(record()).toMatchObject({ status: "queued", attempts: 1 });
    expect(record()).not.toHaveProperty("checkpointPath"); expect(state.saveReport).not.toHaveBeenCalled();
  });

  it.each([
    { expiresAt: now }, { attempts: 3 }, { firstStartedAtMs: now.getTime() - 1800000 },
  ])("rejects exhausted execution budgets before making network calls: %j", async (overrides) => {
    state.docs.set("audit", { ...state.docs.get("audit"), ...overrides });
    expect(await runStoreAuditJob(ref())).toBe("failed");
    expect(state.run).not.toHaveBeenCalled(); expect(state.fetcher).not.toHaveBeenCalled();
  });

  it("completed followers inherit expiry and coverage while remaining locked", async () => {
    const expiry = new Date(now.getTime() + 5000);
    state.docs.set("leader", { ...state.docs.get("audit"), status: "complete", reportPath: "leader/report.json", pagesInspected: 12, unlocked: true, emailDigest: "owner-email", expiresAt: expiry, finishedAt: now });
    state.docs.set("audit", { ...state.docs.get("audit"), followsId: "leader" });
    const follower = await settleFollower(ref(), record());
    expect(follower).toMatchObject({ status: "complete", unlocked: false, pagesInspected: 12, expiresAt: expiry, cachedFromId: "leader" });
    expect(follower).not.toHaveProperty("emailDigest");
  });

  it("fails followers of expired sources instead of extending private artifact access", async () => {
    state.docs.set("leader", { ...state.docs.get("audit"), status: "complete", reportPath: "leader/report.json", expiresAt: now });
    state.docs.set("audit", { ...state.docs.get("audit"), followsId: "leader" });
    expect(await settleFollower(ref(), record())).toMatchObject({ status: "failed", unlocked: false });
    expect(record()).not.toHaveProperty("reportPath");
  });
});

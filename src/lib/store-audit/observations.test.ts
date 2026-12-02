import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DocumentReference } from "firebase-admin/firestore";
import type { AuditReport, Finding } from "@/lib/audit/types";
import type { StoreAuditJobRecord } from "./types";

type Doc = Record<string, unknown>;
type Ref = { id: string };
const state = vi.hoisted(() => ({ docs: new Map<string, Doc>(), authorized: vi.fn(), readReport: vi.fn(), saveReport: vi.fn(), getFile: vi.fn(), review: vi.fn(), configured: vi.fn(), consume: vi.fn(), queue: Promise.resolve() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/rate-limit/limiter", () => ({ consume: state.consume }));
vi.mock("@/lib/firebase/storage", () => ({ getPrivate: state.getFile }));
vi.mock("./ai", () => ({ isVisionConfigured: state.configured, reviewAuditScreenshots: state.review }));
vi.mock("./server", () => ({
  getAuthorizedAudit: state.authorized, readReport: state.readReport, saveReport: state.saveReport,
  toDate: (value: Date | undefined) => value ?? new Date(0), storeAuditJobs: vi.fn(),
}));
import { queueAuditObservations, runAuditObservations } from "./observations";

const id = "46cb07f8-82e1-4b06-a97e-86c23b5c2991";
const sourceId = "92cb07f8-82e1-4b06-a97e-86c23b5c2991";
const leaseId = "08cb07f8-82e1-4b06-a97e-86c23b5c2991";
const now = new Date("2026-10-06T10:00:00Z");
function report(owner = id): AuditReport {
  return {
    schemaVersion: 1, auditId: owner, target: "https://shop.example/", startedAt: now.toISOString(), finishedAt: now.toISOString(), cacheAgeSeconds: null,
    coverage: { pagesDiscovered: 3, pagesInspected: 3, pagesSkipped: [], truncated: false, robots: { fetched: true, allowsAll: true }, sitemapUrlsFound: 0, notes: [] },
    score: { value: 54, eligible: true, profile: "test", categories: [] },
    severityCounts: { critical: 0, major: 0, minor: 0, info: 0 }, publicCounts: { brokenDestinations: 0, pagesAffected: 0, inspectedPagesMissingDescription: 0, consoleErrorSignatures: 0, consoleErrorOccurrences: 0 },
    checks: [], findings: [], aiFindings: [], aiStatus: "not_requested",
    screenshots: [{ url: "https://shop.example/", strategy: "mobile", observedAt: now.toISOString(), ref: `store-audit/${owner}/screenshots/${leaseId}/${leaseId}.jpg`, text: "Example page copy" }],
  };
}
const finding: Finding = {
  key: "ai-key", checkId: "ai.layout.review", class: "ai", category: "mobile", severity: "minor", title: "Possible overlap", reviewLabel: "Possible issues, review these", evidence: [],
};
const db = {
  collection: () => ({ doc: () => ({ id: "worker" }) }),
  async runTransaction(callback: (tx: { get(ref: Ref): Promise<{ data(): Doc | undefined }>; update(ref: Ref, data: Doc): void }) => Promise<unknown>) {
    const prior = state.queue;
    let release!: () => void;
    state.queue = new Promise<void>((resolve) => { release = resolve; });
    await prior;
    try {
      const writes = new Map<string, Doc>();
      const result = await callback({ get: async (ref) => ({ data: () => state.docs.get(ref.id) }), update: (ref, data) => writes.set(ref.id, { ...state.docs.get(ref.id), ...data }) });
      for (const [key, data] of writes) state.docs.set(key, data);
      return result;
    } finally { release(); }
  },
};
function ref(): DocumentReference { return { id, firestore: db } as unknown as DocumentReference; }
function current(): StoreAuditJobRecord { return state.docs.get(id) as unknown as StoreAuditJobRecord; }

describe("public optional observations", () => {
  beforeEach(() => {
    vi.useFakeTimers(); vi.setSystemTime(now); state.docs.clear(); state.queue = Promise.resolve();
    state.docs.set(id, {
      tokenHash: "hash", locale: "en", origin: "https://shop.example", ipHash: "ip", status: "complete", stage: null, pagesInspected: 3, pageBudget: 40,
      attempts: 1, leaseUntilMs: 0, unlocked: true, reportPath: `store-audit/${id}/reports/${leaseId}.json`,
      createdAt: now, updatedAt: now, expiresAt: new Date(now.getTime() + 86400000),
    });
    state.docs.set("worker", { expiresAt: new Date(now.getTime() + 60000) });
    state.authorized.mockReset().mockImplementation(async (_id, token) => token === "valid" ? { ref: ref(), record: current() } : null);
    state.configured.mockReset().mockReturnValue(true);
    state.readReport.mockReset().mockResolvedValue(report()); state.saveReport.mockReset().mockResolvedValue(undefined);
    state.getFile.mockReset().mockImplementation(async () => Buffer.from("jpeg"));
    state.review.mockReset().mockResolvedValue({ status: "complete", findings: [finding] });
    state.consume.mockReset().mockResolvedValue(true);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("caps new paid reviews per day, while finished reviews stay free to reopen", async () => {
    state.consume.mockResolvedValue(false);
    await expect(queueAuditObservations(id, "valid")).rejects.toMatchObject({ status: 429 });
    expect(current().observations).toBeUndefined();
    state.docs.set(id, { ...current(), observations: { status: "complete", attempts: 1, leaseUntilMs: 0 } });
    state.consume.mockClear();
    expect((await queueAuditObservations(id, "valid")).observations?.status).toBe("complete");
    expect(state.consume).not.toHaveBeenCalled();
  });
  it("checks the visitor's own daily cap before the site-wide one", async () => {
    state.consume.mockImplementation(async (key: string) => !key.startsWith("store-audit:ai:ip:"));
    await expect(queueAuditObservations(id, "valid")).rejects.toMatchObject({ status: 429 });
    expect(state.consume.mock.calls.map(([key, max]) => [String(key).replace(/ip:.*/, "ip:<hash>"), max])).toEqual([["store-audit:ai:ip:<hash>", 3]]);
  });
  afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

  it("requires an authorized, unlocked completed report", async () => {
    await expect(queueAuditObservations(id, "wrong")).rejects.toMatchObject({ status: 404 });
    state.docs.set(id, { ...current(), unlocked: false });
    await expect(queueAuditObservations(id, "valid")).rejects.toMatchObject({ status: 403 });
    state.docs.set(id, { ...current(), unlocked: true, status: "running" });
    await expect(queueAuditObservations(id, "valid")).rejects.toMatchObject({ status: 409 });
    expect(state.readReport).not.toHaveBeenCalled(); expect(state.review).not.toHaveBeenCalled();
  });

  it("queues concurrent requests once and does not call the model before the worker", async () => {
    const results = await Promise.all([queueAuditObservations(id, "valid"), queueAuditObservations(id, "valid")]);
    expect(results.map((result) => result.observations?.status)).toEqual(["queued", "queued"]);
    expect(current().observations?.attempts).toBe(0); expect(state.review).not.toHaveBeenCalled();
  });

  it("records unavailable capabilities as failed and returns 503", async () => {
    state.configured.mockReturnValue(false);
    await expect(queueAuditObservations(id, "valid")).rejects.toMatchObject({ status: 503 });
    expect(current().observations).toMatchObject({ status: "failed", attempts: 0 });
    expect(current().reportPath).toContain("/reports/"); expect(state.review).not.toHaveBeenCalled();
  });

  it("keeps a completed review idempotent while the worker is offline", async () => {
    await queueAuditObservations(id, "valid"); await runAuditObservations(ref());
    state.docs.set("worker", { expiresAt: now });
    const repeated = await queueAuditObservations(id, "valid");
    expect(repeated.observations?.status).toBe("complete"); expect(state.review).toHaveBeenCalledOnce();
  });

  it("records absence of screenshots without claiming an AI pass", async () => {
    state.readReport.mockResolvedValue({ ...report(), screenshots: [] });
    await expect(queueAuditObservations(id, "valid")).rejects.toMatchObject({ status: 503 });
    expect(current().observations?.status).toBe("failed"); expect(state.review).not.toHaveBeenCalled();
  });

  it("writes a separate enriched report while preserving deterministic score, counts and cached report", async () => {
    const source = report(); await queueAuditObservations(id, "valid");
    expect(await runAuditObservations(ref())).toBe(true);
    const [path, enriched] = state.saveReport.mock.calls[0] as [string, AuditReport];
    expect(path).toMatch(new RegExp(`^store-audit/${id}/observations/[0-9a-f-]{36}\\.json$`));
    expect(current().aiReportPath).toBe(path); expect(current().reportPath).toContain("/reports/");
    expect(enriched).toMatchObject({ score: source.score, findings: source.findings, publicCounts: source.publicCounts, aiFindings: [finding], aiStatus: "complete" });
    expect(source.aiStatus).toBe("not_requested"); expect(source.aiFindings).toEqual([]);
    expect(state.review.mock.calls[0][0][0]).toMatchObject({ text: "Example page copy", screenshotRef: source.screenshots![0].ref });
    expect(current().observations).toMatchObject({ status: "complete", attempts: 1, leaseUntilMs: 0 });
    expect(await runAuditObservations(ref())).toBe(false); expect(state.review).toHaveBeenCalledOnce();
  });

  it("allows an unlocked follower to review its owner's validated private screenshots", async () => {
    state.docs.set(id, { ...current(), cachedFromId: sourceId, reportPath: `store-audit/${sourceId}/reports/${leaseId}.json` });
    state.readReport.mockResolvedValue(report(sourceId));
    await queueAuditObservations(id, "valid"); await runAuditObservations(ref());
    expect(state.getFile).toHaveBeenCalledWith(report(sourceId).screenshots![0].ref, 1_000_000);
    expect(current().aiReportPath).toContain(`store-audit/${id}/observations/`);
  });

  it.each(["store-audit/unrelated/screenshots/x/y.jpg", "https://attacker.example/image.jpg", `store-audit/${id}/screenshots/../secret.jpg`])("rejects out-of-scope screenshot %s before storage IO", async (badRef) => {
    state.readReport.mockResolvedValue({ ...report(), screenshots: [{ ...report().screenshots![0], ref: badRef }] });
    await expect(queueAuditObservations(id, "valid")).rejects.toMatchObject({ status: 503 });
    expect(state.getFile).not.toHaveBeenCalled(); expect(state.review).not.toHaveBeenCalled();
  });

  it("caps provider failures at three attempts and preserves the base report", async () => {
    await queueAuditObservations(id, "valid"); state.review.mockResolvedValue({ status: "failed", findings: [], reason: "provider unavailable" });
    for (let attempt = 1; attempt <= 3; attempt++) {
      expect(await runAuditObservations(ref())).toBe(true);
      expect(current().observations).toMatchObject({ status: attempt < 3 ? "queued" : "failed", attempts: attempt });
    }
    expect(await runAuditObservations(ref())).toBe(false);
    expect(current().aiReportPath).toBeUndefined(); expect(state.saveReport).not.toHaveBeenCalled();
    expect(current().status).toBe("complete"); expect(current().reportPath).toContain("/reports/");
    await expect(queueAuditObservations(id, "valid")).rejects.toMatchObject({ status: 503 });
    expect(current().observations?.attempts).toBe(3);
  });

  it("fences a superseded worker's AI publication", async () => {
    await queueAuditObservations(id, "valid");
    state.review.mockImplementation(async () => {
      state.docs.set(id, { ...current(), observations: { status: "running", leaseId: "successor", attempts: 2, leaseUntilMs: now.getTime() + 60000 } });
      return { status: "complete", findings: [finding] };
    });
    await runAuditObservations(ref());
    expect(current().aiReportPath).toBeUndefined(); expect(current().observations?.leaseId).toBe("successor");
  });

  it("rejects oversized stored images before sending data to the model", async () => {
    await queueAuditObservations(id, "valid");
    state.getFile.mockImplementation(async () => Buffer.alloc(1_000_001));
    await runAuditObservations(ref());
    expect(state.review).not.toHaveBeenCalled(); expect(state.saveReport).not.toHaveBeenCalled();
    expect(current().observations).toMatchObject({ status: "queued", attempts: 1 });
  });

  it("expires an abandoned third attempt without creating a fourth provider call", async () => {
    state.docs.set(id, { ...current(), observations: { status: "running", attempts: 3, leaseId: "crashed", leaseUntilMs: now.getTime() - 1 } });
    expect(await runAuditObservations(ref())).toBe(false);
    expect(current().observations).toMatchObject({ status: "failed", attempts: 3, leaseUntilMs: 0 });
    expect(state.review).not.toHaveBeenCalled();
  });

  it("does not run a locked follower or a job with another live review lease", async () => {
    await queueAuditObservations(id, "valid");
    state.docs.set(id, { ...current(), unlocked: false }); expect(await runAuditObservations(ref())).toBe(false);
    state.docs.set(id, { ...current(), unlocked: true, observations: { status: "running", attempts: 1, leaseId: "other", leaseUntilMs: now.getTime() + 60000 } });
    expect(await runAuditObservations(ref())).toBe(false); expect(state.review).not.toHaveBeenCalled();
  });
});

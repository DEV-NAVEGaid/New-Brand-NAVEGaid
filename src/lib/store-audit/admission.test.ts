import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hashOptimizerToken } from "@/lib/product-optimizer/auth";
import type { StoreAuditJobRecord } from "./types";

type Doc = Record<string, unknown>;
type Ref = { id: string };
type Tx = { get(ref: Ref): Promise<{ data(): Doc | undefined }>; set(ref: Ref, value: Doc): void };
const state = vi.hoisted(() => ({ docs: new Map<string, Doc>(), fail: false, failInit: false, queue: Promise.resolve(), lookup: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("node:dns/promises", () => ({ lookup: state.lookup }));
vi.mock("./server", () => ({
  STORE_AUDIT_COLLECTION: "jobs",
  toDate: (value: Date | { toDate(): Date } | undefined) => value instanceof Date ? value : value?.toDate() ?? new Date(0),
}));
vi.mock("@/lib/firebase/admin", () => ({
  initFirebaseAdmin: () => {
    if (state.failInit) throw new Error("Firebase configuration missing");
    return {
      collection: (collection: string) => ({ doc: (id: string) => ({ id: `${collection}/${id}` }) }),
      runTransaction: async (callback: (tx: Tx) => Promise<unknown>) => {
        const previous = state.queue;
        let release!: () => void;
        state.queue = new Promise<void>((resolve) => { release = resolve; });
        await previous;
        try {
          if (state.fail) throw new Error("Firestore unavailable");
          const writes = new Map<string, Doc>();
          const result = await callback({
            get: async (ref) => ({ data: () => state.docs.get(ref.id) }),
            set: (ref, value) => { writes.set(ref.id, value); },
          });
          for (const [id, value] of writes) state.docs.set(id, value);
          return result;
        } finally { release(); }
      },
    };
  },
}));
import { admitStoreAudit, auditCacheKey, auditDomainId } from "./admission";

const input = { domain: "shop.example", locale: "en" as const, ipHash: "visitor-one" };
const now = new Date("2026-10-06T10:00:00Z");
function budgets() { return [...state.docs.entries()].filter(([id]) => id.startsWith("store_audit_budgets/")); }
function jobs() { return [...state.docs.entries()].filter(([id]) => id.startsWith("jobs/")); }
function leader(overrides: Partial<StoreAuditJobRecord> = {}) {
  state.docs.set("jobs/leader", {
    origin: "https://shop.example", locale: "en", tokenHash: hashOptimizerToken("owner-token"), ipHash: "owner",
    status: "complete", stage: null, pagesInspected: 25, pageBudget: 40, attempts: 1, leaseUntilMs: 0,
    unlocked: true, marketingConsent: true, emailDigest: "private-email-digest", reportPath: "private/leader.json",
    checkpointPath: "private/checkpoint.json", finishedAt: new Date(now.getTime() - 1000),
    createdAt: now, updatedAt: now, expiresAt: new Date(now.getTime() + 5000), ...overrides,
  });
  state.docs.set(`store_audit_domains/${auditDomainId("https://shop.example")}`, {
    jobId: "leader", cacheKey: auditCacheKey(), expiresAt: new Date(now.getTime() + 5000),
  });
}

describe("public scan admission", () => {
  beforeEach(() => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    vi.stubEnv("PAGESPEED_API_KEY", "");
    state.docs.clear(); state.fail = false; state.failInit = false;
    state.lookup.mockReset().mockResolvedValue([{ address: "93.184.216.34", family: 4 }]);
    state.docs.set("sqa_runtime/worker", { expiresAt: new Date(now.getTime() + 60000) });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.useRealTimers(); });

  it("concurrent requests reserve one crawl and consume domain/global budgets once", async () => {
    const results = await Promise.all([admitStoreAudit(input), admitStoreAudit({ ...input, ipHash: "visitor-two" })]);
    expect(results.every((result) => result.ok)).toBe(true);
    const accepted = results.filter((result) => result.ok);
    expect(accepted.filter((result) => result.run)).toHaveLength(1);
    const owner = accepted.find((result) => result.run)!;
    const follower = accepted.find((result) => !result.run)!;
    expect(follower.record.followsId).toBe(owner.id);
    expect(follower.token).not.toBe(owner.token);
    expect(jobs()).toHaveLength(2);
    const counters = budgets().map(([, doc]) => doc.count);
    expect(counters).toHaveLength(6);
    expect(counters.every((count) => count === 1)).toBe(true);
    expect(JSON.stringify([...state.docs.values()])).not.toContain(owner.token);
  });

  it("cache followers have independent entitlements and inherit artifact expiry", async () => {
    leader();
    state.docs.delete("sqa_runtime/worker");
    const result = await admitStoreAudit(input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.run).toBe(false);
    expect(result.record).toMatchObject({ status: "complete", cachedFromId: "leader", unlocked: false, reportPath: "private/leader.json", expiresAt: new Date(now.getTime() + 5000) });
    expect(result.record).not.toHaveProperty("emailDigest");
    expect(result.record).not.toHaveProperty("marketingConsent");
    expect(result.record).not.toHaveProperty("checkpointPath");
    expect(result.record.tokenHash).not.toBe(state.docs.get("jobs/leader")?.tokenHash);
    expect(budgets()).toHaveLength(2);
  });

  it.each([
    { name: "expired source", expiresAt: new Date(now.getTime() - 1) },
    { name: "24-hour cache", finishedAt: new Date(now.getTime() - 86400000) },
  ])("starts fresh work for $name", async (testCase) => {
    const overrides = "expiresAt" in testCase ? { expiresAt: testCase.expiresAt } : { finishedAt: testCase.finishedAt };
    leader(overrides);
    const result = await admitStoreAudit(input);
    expect(result).toMatchObject({ ok: true, run: true });
    if (result.ok) expect(result.record).not.toHaveProperty("cachedFromId");
    expect(budgets()).toHaveLength(4);
  });

  it("configuration changes invalidate completed caches and do not overlap active work", async () => {
    leader();
    const oldKey = auditCacheKey();
    vi.stubEnv("PAGESPEED_API_KEY", "renderer-key");
    expect(auditCacheKey()).not.toBe(oldKey);
    state.docs.set("jobs/leader", { ...state.docs.get("jobs/leader"), status: "running" });
    expect(await admitStoreAudit(input)).toMatchObject({ ok: false, code: "busy" });
    expect(budgets()).toHaveLength(0);
    state.docs.set("jobs/leader", { ...state.docs.get("jobs/leader"), status: "complete" });
    expect(await admitStoreAudit(input)).toMatchObject({ ok: true, run: true });
  });

  it("admits a fresh crawl without a persistent worker; execution runs on request", async () => {
    state.docs.delete("sqa_runtime/worker");
    expect(await admitStoreAudit(input)).toMatchObject({ ok: true, run: true });
  });

  it("rejects any private DNS answer, including mixed public/private responses", async () => {
    state.lookup.mockResolvedValue([{ address: "93.184.216.34", family: 4 }, { address: "127.0.0.1", family: 4 }]);
    expect(await admitStoreAudit(input)).toMatchObject({ ok: false, code: "invalid" });
    expect(jobs()).toHaveLength(0); expect(budgets()).toHaveLength(0);
    state.lookup.mockRejectedValue(new Error("DNS unavailable"));
    expect(await admitStoreAudit(input)).toMatchObject({ ok: false, code: "unresolvable" });
  });

  it("audits at www. when only that name has DNS, under the bare domain's budget, and still checks its addresses", async () => {
    state.lookup.mockImplementation(async (host: string) => {
      if (host === "www.shop.example") return [{ address: "93.184.216.34", family: 4 }];
      throw new Error("ENOTFOUND");
    });
    expect(await admitStoreAudit(input)).toMatchObject({ ok: true, run: true, record: { origin: "https://www.shop.example" } });
    expect(state.docs.has(`store_audit_domains/${auditDomainId("https://shop.example")}`)).toBe(true);
    state.lookup.mockImplementation(async (host: string) => host === "www.shop.example" ? [{ address: "10.0.0.1", family: 4 }] : []);
    expect(await admitStoreAudit({ ...input, ipHash: "visitor-two" })).toMatchObject({ ok: false, code: "invalid" });
    state.lookup.mockReset().mockRejectedValue(new Error("ENOTFOUND"));
    expect(await admitStoreAudit({ ...input, domain: "www.shop.example" })).toMatchObject({ ok: false, code: "unresolvable" });
    expect(state.lookup).toHaveBeenCalledTimes(1);
  });

  it("fails closed when budget storage cannot commit", async () => {
    state.fail = true;
    expect(await admitStoreAudit(input)).toMatchObject({ ok: false, code: "unavailable" });
    expect(jobs()).toHaveLength(0); expect(budgets()).toHaveLength(0);
  });

  it("fails closed when database configuration is unavailable", async () => {
    state.failInit = true;
    expect(await admitStoreAudit(input)).toMatchObject({ ok: false, code: "unavailable" });
    expect(jobs()).toHaveLength(0); expect(budgets()).toHaveLength(0);
  });

  it("refuses further requests at the IP burst allowance without partial writes", async () => {
    vi.stubEnv("STORE_AUDIT_BURST_MAX", "1");
    expect(await admitStoreAudit(input)).toMatchObject({ ok: true });
    const size = state.docs.size;
    expect(await admitStoreAudit(input)).toMatchObject({ ok: false, code: "burst" });
    expect(state.docs.size).toBe(size);
    expect(budgets().every(([, doc]) => doc.count === 1)).toBe(true);
  });
});

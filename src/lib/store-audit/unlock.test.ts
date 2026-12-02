import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashOptimizerToken } from "@/lib/product-optimizer/auth";
import type { StoreAuditJobRecord } from "./types";

type Doc = Record<string, unknown>;
type Ref = { id: string };
type Tx = { get(ref: Ref): Promise<{ data(): Doc | undefined }>; set(ref: Ref, value: Doc): void; update(ref: Ref, value: Doc): void };
const state = vi.hoisted(() => ({ docs: new Map<string, Doc>(), fail: false, queue: Promise.resolve() }));
vi.mock("server-only", () => ({}));
vi.mock("./server", () => ({
  STORE_AUDIT_COLLECTION: "jobs",
  toDate: (value: Date | { toDate(): Date }) => value instanceof Date ? value : value.toDate(),
}));
vi.mock("@/lib/firebase/admin", () => ({
  initFirebaseAdmin: () => ({
    collection: (collection: string) => ({ doc: (id: string) => ({ id: `${collection}/${id}` }) }),
    runTransaction: async (callback: (tx: Tx) => Promise<unknown>) => {
      const previous = state.queue;
      let release!: () => void;
      state.queue = new Promise<void>((resolve) => { release = resolve; });
      await previous;
      try {
        if (state.fail) throw new Error("Firestore unavailable");
        const pending = new Map<string, Doc>();
        const result = await callback({
          get: async (ref) => ({ data: () => state.docs.get(ref.id) }),
          set: (ref, value) => { pending.set(ref.id, value); },
          update: (ref, value) => { pending.set(ref.id, { ...state.docs.get(ref.id), ...value }); },
        });
        for (const [id, value] of pending) state.docs.set(id, value);
        return result;
      } finally { release(); }
    },
  }),
}));
import { AUDIT_CONSENT_VERSION, DELIVERY_LEASE_MS, finishAuditDelivery, unlockAudit, unlockBodySchema } from "./unlock";

const token = "secret-access-token";
const input = { email: "merchant@example.com", deliveryConsent: true as const, marketingConsent: false };
function record() { return state.docs.get("jobs/audit") as unknown as StoreAuditJobRecord; }

describe("atomic report unlock and delivery", () => {
  beforeEach(() => {
    state.docs.clear(); state.fail = false;
    vi.stubEnv("STORE_AUDIT_UNLOCK_DAILY_MAX", "5");
    state.docs.set("jobs/audit", {
      tokenHash: hashOptimizerToken(token), origin: "https://shop.example", locale: "en", status: "complete",
      reportPath: "private/report.json", unlocked: false, createdAt: new Date(), expiresAt: new Date(Date.now() + 86400000),
    });
  });

  it("requires delivery consent and defaults separate marketing consent to false", () => {
    expect(unlockBodySchema.safeParse({ email: input.email }).success).toBe(false);
    expect(unlockBodySchema.parse({ email: " MERCHANT@example.com ", deliveryConsent: true })).toEqual(input);
  });

  it("commits consent and a single delivery record without storing the bearer token", async () => {
    const result = await unlockAudit("audit", token, input);
    expect(result.send).toBe(true);
    expect(record()).toMatchObject({ unlocked: true, marketingConsent: false, consentVersion: AUDIT_CONSENT_VERSION, delivery: { status: "sending", attempts: 1 } });
    expect(state.docs.get("email_submissions/store_audit_audit")).toMatchObject({ email: input.email, deliveryConsent: true, marketingConsent: false, consentVersion: AUDIT_CONSENT_VERSION });
    // The lead stays 30 days for the admin list, after the report's 3 days.
    expect((state.docs.get("email_submissions/store_audit_audit")!.expiresAt as Date).getTime() - Date.now()).toBeGreaterThan(29 * 86400000);
    expect(JSON.stringify([...state.docs.values()])).not.toContain(token);
    expect(record()).not.toHaveProperty("email");
  });

  it("concurrent unlocks claim one send and consume one daily allowance", async () => {
    const results = await Promise.all([unlockAudit("audit", token, input), unlockAudit("audit", token, input)]);
    expect(results.filter((result) => result.send)).toHaveLength(1);
    expect([...state.docs.entries()].filter(([id]) => id.startsWith("email_submissions/"))).toHaveLength(1);
    expect([...state.docs.entries()].find(([id]) => id.startsWith("store_audit_unlock_limits/"))?.[1].count).toBe(1);
  });

  it("sent deliveries are idempotent and another recipient cannot hijack an unlock", async () => {
    await unlockAudit("audit", token, input);
    await finishAuditDelivery("audit", 1, true);
    expect((await unlockAudit("audit", token, { ...input, marketingConsent: true })).send).toBe(false);
    expect(record().marketingConsent).toBe(false);
    await expect(unlockAudit("audit", token, { ...input, email: "other@example.com" })).rejects.toMatchObject({ status: 409 });
    expect(record().delivery?.status).toBe("sent");
  });

  it("marks only the first unlock as a new lead, not delivery retries", async () => {
    expect((await unlockAudit("audit", token, input)).firstUnlock).toBe(true);
    await finishAuditDelivery("audit", 1, false);
    expect(await unlockAudit("audit", token, input)).toMatchObject({ send: true, firstUnlock: false });
  });

  it("records failed sends and retries with a bounded lease and attempt count", async () => {
    await unlockAudit("audit", token, input);
    await finishAuditDelivery("audit", 1, false);
    expect(record().delivery?.status).toBe("failed");
    expect((await unlockAudit("audit", token, input)).record.delivery?.attempts).toBe(2);
    await finishAuditDelivery("audit", 2, false);
    expect((await unlockAudit("audit", token, input)).record.delivery?.attempts).toBe(3);
    await finishAuditDelivery("audit", 3, false);
    expect((await unlockAudit("audit", token, input)).send).toBe(false);
  });

  it("recovers an expired lease and ignores stale completion writes", async () => {
    await unlockAudit("audit", token, input);
    const delivery = record().delivery!;
    expect(delivery.leaseUntilMs - delivery.lastAttemptAt!.getTime()).toBe(DELIVERY_LEASE_MS);
    state.docs.set("jobs/audit", { ...state.docs.get("jobs/audit"), delivery: { ...delivery, leaseUntilMs: 0 } });
    await unlockAudit("audit", token, input);
    await finishAuditDelivery("audit", 1, true);
    expect(record().delivery).toMatchObject({ status: "sending", attempts: 2 });
  });

  it("fails closed on rate-limit configuration and infrastructure failure", async () => {
    vi.stubEnv("STORE_AUDIT_UNLOCK_DAILY_MAX", "NaN");
    await expect(unlockAudit("audit", token, input)).rejects.toMatchObject({ status: 503 });
    vi.stubEnv("STORE_AUDIT_UNLOCK_DAILY_MAX", "5");
    state.fail = true;
    await expect(unlockAudit("audit", token, input)).rejects.toThrow("Firestore unavailable");
    expect(record().unlocked).toBe(false);
    expect(state.docs.size).toBe(1);
  });

  it("does not partially persist consent when the daily allowance is exhausted", async () => {
    vi.stubEnv("STORE_AUDIT_UNLOCK_DAILY_MAX", "1");
    await unlockAudit("audit", token, input);
    state.docs.set("jobs/second", { ...state.docs.get("jobs/audit"), unlocked: false, emailDigest: undefined, delivery: undefined });
    await expect(unlockAudit("second", token, input)).rejects.toMatchObject({ status: 429 });
    expect(state.docs.get("jobs/second")?.unlocked).toBe(false);
    expect(state.docs.has("email_submissions/store_audit_second")).toBe(false);
  });

  it("rejects wrong tokens, expired reports and unavailable artifacts", async () => {
    await expect(unlockAudit("audit", "wrong", input)).rejects.toMatchObject({ status: 404 });
    state.docs.set("jobs/audit", { ...state.docs.get("jobs/audit"), expiresAt: new Date(0) });
    await expect(unlockAudit("audit", token, input)).rejects.toMatchObject({ status: 404 });
    state.docs.set("jobs/audit", { ...state.docs.get("jobs/audit"), expiresAt: new Date(Date.now() + 86400000), reportPath: undefined });
    await expect(unlockAudit("audit", token, input)).rejects.toMatchObject({ status: 409 });
  });
});

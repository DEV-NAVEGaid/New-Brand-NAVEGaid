import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type FakeRef = { id: string };
type FakeTimestamp = { toMillis: () => number };
type FakeValue = { key?: string; count: number; resetAt: FakeTimestamp };
type FakeTx = {
  get: (ref: FakeRef) => Promise<{ exists: boolean; data: () => FakeValue | undefined }>;
  set: (ref: FakeRef, value: FakeValue) => void;
  update: (ref: FakeRef, value: { count: number }) => void;
};

const h = vi.hoisted(() => ({
  docs: new Map<string, { key?: string; count: number; resetAt: { toMillis: () => number } }>(),
  failNext: false,
  writes: 0,
}));

vi.mock("@/lib/firebase/admin", () => ({
  initFirebaseAdmin: () => ({
    collection: () => ({
      doc: (id: string) => ({ id }),
    }),
    runTransaction: async (fn: (tx: FakeTx) => Promise<boolean>) => {
      if (h.failNext) throw new Error("firestore unavailable");
      const tx: FakeTx = {
        get: async (ref) => {
          const data = h.docs.get(ref.id);
          return { exists: Boolean(data), data: () => data };
        },
        set: (ref, value) => {
          h.writes += 1;
          h.docs.set(ref.id, { ...value });
        },
        update: (ref, value) => {
          h.writes += 1;
          const existing = h.docs.get(ref.id);
          if (!existing) throw new Error("document missing");
          h.docs.set(ref.id, { ...existing, ...value });
        },
      };
      return fn(tx);
    },
  }),
}));

vi.mock("firebase-admin/firestore", () => ({
  Timestamp: { fromMillis: (ms: number) => ({ toMillis: () => ms }) },
}));

vi.mock("@/lib/monitoring/logger", () => ({
  createLogger: () => ({
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  }),
}));

import { consume } from "./limiter";

const FIREBASE_ENV = [
  "FIREBASE_ADMIN_PROJECT_ID",
  "FIREBASE_ADMIN_CLIENT_EMAIL",
  "FIREBASE_ADMIN_PRIVATE_KEY",
] as const;

function useFirebaseEnv() {
  process.env.FIREBASE_ADMIN_PROJECT_ID = "test-project";
  process.env.FIREBASE_ADMIN_CLIENT_EMAIL = "test@test.iam.gserviceaccount.com";
  process.env.FIREBASE_ADMIN_PRIVATE_KEY = "-----BEGIN PRIVATE KEY-----test";
}

function clearFirebaseEnv() {
  for (const name of FIREBASE_ENV) delete process.env[name];
}

describe("consume (in-memory fallback)", () => {
  beforeEach(() => {
    clearFirebaseEnv();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("allows up to the limit and blocks the next request", async () => {
    await expect(consume("mem:basic", 2, 60)).resolves.toBe(true);
    await expect(consume("mem:basic", 2, 60)).resolves.toBe(true);
    await expect(consume("mem:basic", 2, 60)).resolves.toBe(false);
  });

  it("counts weighted amounts", async () => {
    await expect(consume("mem:weighted", 5, 60, 3)).resolves.toBe(true);
    await expect(consume("mem:weighted", 5, 60, 2)).resolves.toBe(true);
    await expect(consume("mem:weighted", 5, 60, 1)).resolves.toBe(false);
  });

  it("resets once the window expires", async () => {
    await expect(consume("mem:window", 1, 60)).resolves.toBe(true);
    await expect(consume("mem:window", 1, 60)).resolves.toBe(false);
    vi.setSystemTime(new Date("2026-01-01T00:01:01Z"));
    await expect(consume("mem:window", 1, 60)).resolves.toBe(true);
  });

  it("tracks keys independently", async () => {
    await expect(consume("mem:a", 1, 60)).resolves.toBe(true);
    await expect(consume("mem:b", 1, 60)).resolves.toBe(true);
    await expect(consume("mem:a", 1, 60)).resolves.toBe(false);
  });
});

describe("consume (Firestore-backed)", () => {
  beforeEach(() => {
    useFirebaseEnv();
    h.docs.clear();
    h.failNext = false;
    h.writes = 0;
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
    clearFirebaseEnv();
  });

  it("persists counters and enforces the limit across calls", async () => {
    await expect(consume("fs:basic", 2, 60)).resolves.toBe(true);
    await expect(consume("fs:basic", 2, 60)).resolves.toBe(true);
    await expect(consume("fs:basic", 2, 60)).resolves.toBe(false);

    expect(h.docs.size).toBe(1);
    expect([...h.docs.values()][0].count).toBe(2);
  });

  it("does not write or spend the bucket when over budget", async () => {
    await expect(consume("fs:over", 1, 60)).resolves.toBe(true);
    await expect(consume("fs:over", 1, 60)).resolves.toBe(false);
    await expect(consume("fs:over", 1, 60)).resolves.toBe(false);

    expect(h.writes).toBe(1);
    expect([...h.docs.values()][0].count).toBe(1);
  });

  it("handles weighted amounts", async () => {
    await expect(consume("fs:weighted", 5, 60, 4)).resolves.toBe(true);
    await expect(consume("fs:weighted", 5, 60, 2)).resolves.toBe(false);
  });

  it("resets the window once resetAt has passed", async () => {
    await expect(consume("fs:reset", 1, 60)).resolves.toBe(true);
    await expect(consume("fs:reset", 1, 60)).resolves.toBe(false);
    vi.setSystemTime(new Date("2026-01-01T00:01:01Z"));
    await expect(consume("fs:reset", 1, 60)).resolves.toBe(true);

    expect([...h.docs.values()][0].count).toBe(1);
  });

  it("falls back to memory when Firestore is unavailable", async () => {
    h.failNext = true;
    await expect(consume("fs:fallback", 1, 60)).resolves.toBe(true);
    await expect(consume("fs:fallback", 1, 60)).resolves.toBe(false);
  });

  it("refuses instead of falling back when failClosed is set", async () => {
    h.failNext = true;
    await expect(consume("fs:closed", 5, 60, 1, { failClosed: true })).resolves.toBe(false);
  });
});

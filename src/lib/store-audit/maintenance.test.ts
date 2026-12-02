import { describe, expect, it, vi } from "vitest";
import type { StoreAuditJobRecord } from "./types";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/firebase/admin", () => ({ initFirebaseAdmin: vi.fn() }));
vi.mock("./processor", () => ({ settleFollower: vi.fn() }));
vi.mock("./server", () => ({
  deleteAuditArtifacts: vi.fn(), storeAuditJobs: vi.fn(),
  toDate: (value: Date | undefined) => value ?? new Date(0),
}));
import { auditsToClose } from "./maintenance";

const DAY = 86_400_000;
const now = Date.parse("2026-10-30T12:00:00Z");
const at = (daysAgo: number) => new Date(now - daysAgo * DAY);

function job(id: string, overrides: Partial<StoreAuditJobRecord> = {}): { id: string; record: StoreAuditJobRecord } {
  return {
    id,
    record: {
      tokenHash: "hash", locale: "en", origin: "https://shop.example", ipHash: "ip", status: "complete", stage: null,
      pagesInspected: 40, pageBudget: 40, attempts: 1, leaseUntilMs: 0, unlocked: false, reportPath: `store-audit/${id}/report.json`,
      createdAt: at(1), updatedAt: at(1), finishedAt: at(1), expiresAt: new Date(now + 2 * DAY), ...overrides,
    },
  };
}

describe("daily retention of public audits", () => {
  it("closes a store's older scan once a newer one is complete, with the visitors who read its report", () => {
    const older = job("older", { origin: "https://www.shop.example", finishedAt: at(2), createdAt: at(2) });
    const cached = job("cached", { cachedFromId: "older", reportPath: older.record.reportPath, createdAt: at(1.5) });
    const newer = job("newer", { finishedAt: at(1) });
    const joined = job("joined", { followsId: "newer", reportPath: newer.record.reportPath });
    expect(auditsToClose([older, cached, newer, joined], now).sort()).toEqual(["cached", "older"]);
  });
  it("keeps an older scan someone unlocked: its email promised the link until the expiry date", () => {
    const older = job("older", { finishedAt: at(2) });
    const unlockedVisitor = job("visitor", { cachedFromId: "older", reportPath: older.record.reportPath, unlocked: true });
    expect(auditsToClose([older, unlockedVisitor, job("newer")], now)).toEqual([]);
  });
  it("closes everything after 3 days, including records from before the 3-day retention, unless unlocked", () => {
    const legacy = job("legacy", { createdAt: at(4), finishedAt: at(4), expiresAt: new Date(now + 26 * DAY), origin: "https://a.example" });
    const legacyUnlocked = job("legacy-unlocked", { createdAt: at(4), finishedAt: at(4), expiresAt: new Date(now + 26 * DAY), origin: "https://b.example", unlocked: true });
    const failed = job("failed", { status: "failed", reportPath: undefined, createdAt: at(3), origin: "https://c.example" });
    expect(auditsToClose([legacy, legacyUnlocked, failed], now).sort()).toEqual(["failed", "legacy"]);
  });
  it("closes an unlocked scan at its expiry date", () => {
    expect(auditsToClose([job("expired", { unlocked: true, createdAt: at(3), expiresAt: at(0) })], now)).toEqual(["expired"]);
  });
  it("never touches a running scan or one already closed", () => {
    const running = job("running", { status: "running", reportPath: undefined, createdAt: at(4) });
    const closed = job("closed", { createdAt: at(4), filesDeletedAt: at(1), reportPath: undefined });
    expect(auditsToClose([running, closed, job("newest")], now)).toEqual([]);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
const state = vi.hoisted(() => ({
  unlocked: true, quoteRequestedAt: undefined as Date | undefined, alerts: [] as { email: string; quote?: boolean }[], updates: [] as object[],
}));
vi.mock("@/lib/store-audit/server", () => ({
  readStoreAuditToken: (request: NextRequest) => request.headers.get("x-store-audit-token") ?? "",
  getAuthorizedAudit: async (_id: string, token: string) => token === "test-token"
    ? { ref: { update: async (data: object) => { state.updates.push(data); } }, record: { unlocked: state.unlocked, quoteRequestedAt: state.quoteRequestedAt } }
    : null,
}));
vi.mock("@/lib/firebase/admin", () => ({
  initFirebaseAdmin: () => ({ collection: () => ({ doc: () => ({ get: async () => ({ data: () => ({ email: "owner@shop.example" }) }) }) }) }),
}));
vi.mock("@/lib/rate-limit/limiter", () => ({ consume: async () => true }));
vi.mock("@/lib/store-audit/delivery", () => ({
  notifySalesOfUnlock: async (args: { email: string; quote?: boolean }) => { state.alerts.push(args); return true; },
}));
vi.mock("@/lib/monitoring/logger", () => ({ createLogger: () => ({ error: vi.fn() }) }));
import { POST } from "./route";

const params = { params: Promise.resolve({ id: "12345678-1234-1234-1234-123456789abc" }) };
const request = (token = "test-token") => new NextRequest("https://navegaid.test/api/store-audit/jobs/12345678-1234-1234-1234-123456789abc/quote", {
  method: "POST", headers: { "x-store-audit-token": token },
});

describe("quote request from the report", () => {
  beforeEach(() => { state.unlocked = true; state.quoteRequestedAt = undefined; state.alerts.length = 0; state.updates.length = 0; });

  it("needs the report token and an unlocked report", async () => {
    expect((await POST(request("wrong"), params)).status).toBe(404);
    state.unlocked = false;
    expect((await POST(request(), params)).status).toBe(409);
    expect(state.alerts).toHaveLength(0);
  });

  it("sends the team one alert to the unlock email and records it", async () => {
    expect((await POST(request(), params)).status).toBe(200);
    expect(state.alerts).toEqual([expect.objectContaining({ email: "owner@shop.example", quote: true })]);
    expect(state.updates).toEqual([expect.objectContaining({ quoteRequestedAt: expect.any(Date) })]);
    state.quoteRequestedAt = new Date();
    expect((await POST(request(), params)).status).toBe(200);
    expect(state.alerts).toHaveLength(1);
  });
});

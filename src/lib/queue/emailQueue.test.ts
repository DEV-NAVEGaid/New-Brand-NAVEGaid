import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  budget: 0,
  sent: [] as string[],
  updates: [] as Array<{ id: string; data: Record<string, unknown> }>,
}));

vi.mock("@/lib/monitoring/sentry", () => ({ addBreadcrumb: () => {}, captureError: () => {} }));
vi.mock("@/lib/rate-limit/limiter", () => ({
  consume: async (key: string) => key === "forms:email" && state.budget-- > 0,
}));
vi.mock("@/lib/actions/addContact", () => ({ addContactToBrevo: async () => ({ success: true }) }));
vi.mock("@/lib/brevo/client", () => ({
  getTransactionalEmailsAPI: () => ({
    sendTransacEmail: async (m: { to: Array<{ email: string }> }) => {
      state.sent.push(m.to[0].email);
      return { messageId: "m" };
    },
  }),
}));
vi.mock("@/lib/firebase/admin", () => {
  const item = (id: string) => ({
    id,
    data: () => ({ email: `${id}@example.com`, status: "queued", attempts: 0, metadata: {} }),
    ref: { update: async (data: Record<string, unknown>) => { state.updates.push({ id, data }); } },
  });
  const query = { where: () => query, limit: () => query, get: async () => ({ size: 3, docs: ["a", "b", "c"].map(item) }) };
  return { initFirebaseAdmin: () => ({ collection: () => query }) };
});

import { processEmailQueue } from "./emailQueue";

describe("processEmailQueue", () => {
  beforeEach(() => {
    state.sent = [];
    state.updates = [];
  });

  it("stops at the daily budget and leaves the rest untouched for the next run", async () => {
    state.budget = 2;
    const result = await processEmailQueue();

    expect(result).toEqual({ processed: 2, succeeded: 2, failed: 0 });
    expect(state.sent).toEqual(["a@example.com", "b@example.com"]);
    expect(state.updates.some((u) => u.id === "c")).toBe(false);
  });
});

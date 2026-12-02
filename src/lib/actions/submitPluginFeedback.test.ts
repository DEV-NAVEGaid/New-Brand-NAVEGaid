import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Doc = Record<string, unknown>;
const state = vi.hoisted(() => ({ docs: new Map<string, Doc>(), emails: 0, allowed: true }));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-real-ip": "203.0.113.7" }) }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
vi.mock("@/lib/rate-limit/limiter", () => ({ consume: async () => state.allowed }));
vi.mock("@/lib/brevo/client", () => ({
  getTransactionalEmailsAPI: () => ({ sendTransacEmail: async () => { state.emails += 1; } }),
}));
vi.mock("@/lib/firebase/admin", () => ({
  initFirebaseAdmin: () => ({
    collection: () => ({
      doc: (id = "auto") => ({
        get: async () => ({ data: () => state.docs.get(id) }),
        set: async (value: Doc) => { state.docs.set(id, { ...state.docs.get(id), ...value }); },
      }),
    }),
  }),
}));

import { submitPluginFeedback } from "./submitPluginFeedback";

const base = { plugin: "prodspin", merchant: "test-store.myshopify.com", sig: "" } as const;
const doc = () => state.docs.get("prodspin_test-store.myshopify.com");

describe("submitPluginFeedback", () => {
  beforeEach(() => {
    state.docs.clear();
    state.emails = 0;
    state.allowed = true;
    vi.stubEnv("PLUGIN_FEEDBACK_SECRET", "");
  });

  it("files an answer under a store only when the link is signed for it", async () => {
    vi.stubEnv("PLUGIN_FEEDBACK_SECRET", "test-secret");
    const sig = createHmac("sha256", "test-secret").update(`prodspin:${base.merchant}`).digest("hex");

    await submitPluginFeedback({ ...base, sig, reason: "missing-feature", details: "" });
    expect(doc()).toMatchObject({ merchant: base.merchant, reason: "missing-feature" });

    // A forged signature, or one signed for another store, can't overwrite it.
    await submitPluginFeedback({ ...base, sig: "0".repeat(64), reason: "other", details: "" });
    await submitPluginFeedback({ ...base, merchant: "other-store.myshopify.com", sig, reason: "other", details: "" });
    expect(doc()).toMatchObject({ reason: "missing-feature" });
    expect(state.docs.get("auto")).toMatchObject({ merchant: null, reason: "other" });
    expect(state.docs.size).toBe(2);
  });

  it("keeps one doc per store, dedupes repeat clicks and never wipes details", async () => {
    expect(await submitPluginFeedback({ ...base, reason: "missing-feature", details: "" })).toEqual({ ok: true });
    expect(await submitPluginFeedback({ ...base, reason: "missing-feature", details: "" })).toEqual({ ok: true });
    expect(state.emails).toBe(1);

    await submitPluginFeedback({ ...base, reason: "missing-feature", details: "  Bulk spin <b>generation</b> " });
    expect(doc()).toMatchObject({ reason: "missing-feature", details: "Bulk spin generation" });

    // Re-opening the email link later saves the reason again without the text box.
    await submitPluginFeedback({ ...base, reason: "too-complicated", details: "" });
    expect(doc()).toMatchObject({ reason: "too-complicated", details: "Bulk spin generation" });
    expect(state.emails).toBe(3);
  });

  it("rejects bad input, drops bots quietly and honours the rate limit", async () => {
    expect(await submitPluginFeedback({ ...base, merchant: "evil.com", reason: "other", details: "" })).toEqual({ ok: false, error: "invalid" });
    expect(await submitPluginFeedback({ ...base, reason: "other", details: "" }, "http://spam")).toEqual({ ok: true });
    expect(state.docs.size).toBe(0);

    state.allowed = false;
    expect(await submitPluginFeedback({ ...base, reason: "other", details: "" })).toEqual({ ok: false, error: "rate_limited" });
  });
});

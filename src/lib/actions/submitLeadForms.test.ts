import { beforeEach, describe, expect, it, vi } from "vitest";

type Doc = Record<string, unknown>;
const state = vi.hoisted(() => ({
  budget: Infinity,
  ipAllowed: true,
  recaptchaPassed: true,
  firestoreDown: false,
  sent: [] as string[],
  contacts: [] as string[],
  added: [] as Array<{ collection: string; data: Doc }>,
  updates: [] as Array<{ collection: string; id: string; data: Doc }>,
}));

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-real-ip": "203.0.113.7", "user-agent": "test" }),
}));
vi.mock("@/lib/utils/validateEnv", () => ({
  validateServerEnv: () => ({ isValid: true, errors: [] }),
  getEnvErrorMessage: () => "",
}));
vi.mock("@/lib/monitoring/sentry", () => ({
  addBreadcrumb: () => {},
  captureError: () => {},
}));
vi.mock("@/lib/utils/recaptcha", () => ({
  verifyRecaptcha: async () =>
    state.recaptchaPassed ? { passed: true, score: 0.9, confidence: "high" } : { passed: false, score: 0.1, confidence: "high", reason: "low_score" },
}));
vi.mock("@/lib/rate-limit/limiter", () => ({
  consume: async (key: string) => (key === "forms:email" ? state.budget-- > 0 : state.ipAllowed),
}));
vi.mock("@/lib/actions/addContact", () => ({
  addContactToBrevo: async ({ email }: { email: string }) => {
    state.contacts.push(email);
    return { success: true, contactId: 1 };
  },
}));
vi.mock("@/lib/brevo/client", () => ({
  getTransactionalEmailsAPI: () => ({
    sendTransacEmail: async (m: { to: Array<{ email: string }> }) => {
      state.sent.push(m.to[0].email);
      return { messageId: `m${state.sent.length}` };
    },
  }),
}));
vi.mock("@/lib/firebase/admin", () => ({
  initFirebaseAdmin: () => ({
    collection: (collection: string) => {
      const ref = (id: string) => ({
        id,
        update: async (data: Doc) => { state.updates.push({ collection, id, data }); },
      });
      const query = {
        where: () => query,
        limit: () => query,
        get: async () => {
          if (state.firestoreDown) throw new Error("8 RESOURCE_EXHAUSTED: Quota exceeded");
          return { empty: true, size: 0, docs: [] };
        },
        add: async (data: Doc) => {
          if (state.firestoreDown) throw new Error("8 RESOURCE_EXHAUSTED: Quota exceeded");
          state.added.push({ collection, data });
          return ref(`${collection}-${state.added.length}`);
        },
        doc: ref,
      };
      return query;
    },
  }),
}));

import { submitContactForm } from "./submitContactForm";
import { submitRequest } from "./submitRequest";

const contact = { name: "Ann Lee", email: "victim@example.com", message: "Hello, I need a new store." };
const queued = () => state.added.filter((a) => a.collection === "email_queue").map((a) => a.data.email);
const submission = () => state.added.find((a) => a.collection !== "email_queue")?.data;

describe("lead forms without a reCAPTCHA token", () => {
  beforeEach(() => {
    state.budget = Infinity;
    state.ipAllowed = true;
    state.recaptchaPassed = true;
    state.firestoreDown = false;
    state.sent = [];
    state.contacts = [];
    state.added = [];
    state.updates = [];
    vi.stubEnv("BREVO_API_KEY", "xkeysib-test");
    vi.stubEnv("BREVO_SENDER_EMAIL", "dev@navegaid.com");
  });

  it("contact: stores the lead and notifies the admin, but never emails the address", async () => {
    const result = await submitContactForm(contact, "", undefined);

    expect(result.success).toBe(true);
    expect(submission()).toMatchObject({ email: "victim@example.com", recaptcha: "missing" });
    expect(queued()).toEqual(["dev@navegaid.com"]);
    expect(state.sent).not.toContain("victim@example.com");
    expect(state.sent).toHaveLength(1);
    expect(state.contacts).toEqual([]);
  });

  it("contact: a verified token still gets the thank-you email, and the queue copies are closed", async () => {
    await submitContactForm(contact, "", "token");

    expect(submission()).not.toHaveProperty("recaptcha");
    expect(state.sent).toContain("victim@example.com");
    const closed = state.updates.filter((u) => u.collection === "email_queue" && u.data.status === "sent");
    expect(closed).toHaveLength(2);
  });

  it("contact: a failed check keeps the lead like a missing token instead of rejecting it", async () => {
    state.recaptchaPassed = false;
    const result = await submitContactForm(contact, "", "low-score-token");

    expect(result.success).toBe(true);
    expect(submission()).toMatchObject({ email: "victim@example.com", recaptcha: "failed" });
    expect(state.sent).toEqual(["dev@navegaid.com"]);
    expect(state.contacts).toEqual([]);
  });

  it("hero: stores the lead with no queued or sent email", async () => {
    const result = await submitRequest("victim@example.com", "", undefined, "en");

    expect(result).toMatchObject({ success: true });
    expect(submission()).toMatchObject({ email: "victim@example.com", recaptcha: "missing" });
    expect(queued()).toEqual([]);
    expect(state.sent).toEqual([]);
  });

  it("an exhausted daily budget sends nothing and leaves the lead queued_for_retry", async () => {
    state.budget = 0;
    const result = await submitContactForm(contact, "", "token");

    expect(result.success).toBe(true);
    expect(state.sent).toEqual([]);
    expect(state.updates).toContainEqual(
      expect.objectContaining({ data: expect.objectContaining({ status: "queued_for_retry" }) }),
    );
  });

  it("the per-IP limit returns the same RateLimitError response", async () => {
    state.ipAllowed = false;
    const result = await submitContactForm(contact, "", "token");

    expect(result).toMatchObject({ success: false, errorCode: "RATE_LIMIT_ERROR", retryAfter: 3600 });
    expect(result).not.toHaveProperty("errorDetail");
    expect(state.added).toEqual([]);
  });

  it("hero: delivers via Brevo and saves contact when Firestore is over quota", async () => {
    state.firestoreDown = true;
    const result = await submitRequest("lead@example.com", "", "token", "en");

    expect(result).toMatchObject({ success: true, queued: false });
    expect(state.sent).toEqual(["lead@example.com"]);
    expect(state.contacts).toEqual(["lead@example.com"]);
    expect(state.added).toEqual([]);
  });

  it("contact: delivers via Brevo when Firestore is over quota", async () => {
    state.firestoreDown = true;
    const result = await submitContactForm(contact, "", "token");

    expect(result).toMatchObject({ success: true, queued: false });
    expect(state.sent).toEqual(["dev@navegaid.com", "victim@example.com"]);
    expect(state.contacts).toEqual(["victim@example.com"]);
    expect(state.added).toEqual([]);
  });

  it("hero: returns an error when both Firestore and Brevo fail (never fakes success)", async () => {
    state.firestoreDown = true;
    state.budget = 0;
    const result = await submitRequest("lead@example.com", "", "token", "en");

    expect(result.success).toBe(false);
    expect(state.sent).toEqual([]);
  });
});

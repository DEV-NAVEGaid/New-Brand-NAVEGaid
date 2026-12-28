import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Brevo } from "@getbrevo/brevo";
import type { StoreAuditJobRecord } from "./types";

const sent = vi.hoisted(() => ({ messages: [] as Brevo.SendTransacEmailRequest[] }));
vi.mock("server-only", () => ({}));
vi.mock("./server", () => ({ toDate: (value: Date) => value }));
vi.mock("@/lib/brevo/client", () => ({
  getTransactionalEmailsAPI: () => ({ sendTransacEmail: async (message: Brevo.SendTransacEmailRequest) => { sent.messages.push(message); } }),
}));
import { notifySalesOfUnlock } from "./delivery";

const record = {
  origin: "https://shop.example", locale: "de", createdAt: new Date("2026-10-29T06:00:00Z"), finishedAt: new Date("2026-10-29T06:02:00Z"),
  digest: { score: 71, eligible: true, severityCounts: { critical: 1, major: 4, minor: 9, info: 2 }, pagesInspected: 40, checksFailed: 6 },
} as unknown as StoreAuditJobRecord;
const id = "ca190e11-652c-4a63-91c2-c458bc763461";

describe("sales alert for a new unlock", () => {
  beforeEach(() => { sent.messages.length = 0; vi.stubEnv("SALES_NOTIFICATION_EMAIL", "sales@navegaid.test"); });

  it("lets sales reply to an opted-in lead and says so", async () => {
    expect(await notifySalesOfUnlock({ email: "owner@shop.example", id, record, marketingConsent: true })).toBe(true);
    const [message] = sent.messages;
    expect(message.to).toEqual([{ email: "sales@navegaid.test" }]);
    expect(message.replyTo).toEqual({ email: "owner@shop.example" });
    expect(message.subject).toBe("New SQA lead: shop.example · 71/100 · opted in");
    expect(message.htmlContent).toContain("1 critical · 4 major · 9 minor");
    expect(message.htmlContent).toContain("you may follow up");
  });

  it("never hands sales a delivery-only lead to reply to", async () => {
    await notifySalesOfUnlock({ email: "owner@shop.example", id, record: { ...record, digest: { ...record.digest!, score: null } }, marketingConsent: false });
    const [message] = sent.messages;
    expect(message.replyTo?.email).not.toBe("owner@shop.example");
    expect(message.subject).toBe("New SQA lead: shop.example · no score (incomplete)");
    expect(message.htmlContent).toContain("do not contact them for sales");
  });

  it("lets the team reply to a quote request even without a marketing opt-in", async () => {
    await notifySalesOfUnlock({ email: "owner@shop.example", id, record, marketingConsent: false, quote: true });
    const [message] = sent.messages;
    expect(message.replyTo).toEqual({ email: "owner@shop.example" });
    expect(message.subject).toBe("SQA quote request: shop.example · 71/100");
    expect(message.htmlContent).toContain("asked for a quote");
    expect(message.tags).toContain("quote-request");
  });

  it("escapes the visitor-typed email in the HTML", async () => {
    await notifySalesOfUnlock({ email: "a<b>@shop.example", id, record, marketingConsent: false });
    expect(sent.messages[0].htmlContent).not.toContain("a<b>");
    expect(sent.messages[0].htmlContent).toContain("a&#60;b&#62;@shop.example");
  });
});

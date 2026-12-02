import { createHmac } from "node:crypto";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ docs: new Map<string, Record<string, unknown>>(), transactions: 0, billing: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("./config", () => ({ shopifyConfig: () => ({ apiSecret: "secret" }) }));
vi.mock("./billing", () => ({ refreshBilling: state.billing }));
vi.mock("./artifacts", () => ({ deleteShopArtifacts: vi.fn() }));
vi.mock("./server", () => ({ sqaTenants: () => collection("sqa_shopify_tenants") }));
vi.mock("@/lib/firebase/admin", () => ({ initFirebaseAdmin: () => db }));
import { processWebhook } from "./webhooks";
type Ref = { path: string; update(data: Record<string, unknown>): Promise<void>; set(data: Record<string, unknown>, options?: { merge: boolean }): Promise<void> };
function collection(path: string) { return { doc: (id: string): Ref => ({ path: `${path}/${id}`,
  update: async (data) => { state.docs.set(`${path}/${id}`, { ...state.docs.get(`${path}/${id}`), ...data }); },
  set: async (data, options) => { state.docs.set(`${path}/${id}`, { ...(options?.merge ? state.docs.get(`${path}/${id}`) : {}), ...data }); } }) }; }
const db = { collection, runTransaction: async (callback: (transaction: { get(ref: Ref): Promise<{ data(): Record<string, unknown> | undefined }>; update(ref: Ref, data: Record<string, unknown>): void; set(ref: Ref, data: Record<string, unknown>): void }) => Promise<unknown>) => {
  state.transactions++;
  const changes = new Map<string, Record<string, unknown>>();
  const result = await callback({ get: async (ref) => ({ data: () => state.docs.get(ref.path) }), update: (ref, data) => { changes.set(ref.path, { ...state.docs.get(ref.path), ...data }); }, set: (ref, data) => { changes.set(ref.path, data); } });
  for (const [path, data] of changes) state.docs.set(path, data);
  return result;
} };
const shop = "merchant.myshopify.com";
function request(topic: string, body: Record<string, unknown>, signature?: string, headers: Record<string, string> = {}) {
  const raw = JSON.stringify(body);
  return new NextRequest("https://app.example/api/sqa/shopify/webhooks", { method: "POST", body: raw,
    headers: { ...headers, "x-shopify-shop-domain": shop, "x-shopify-topic": topic,
      "x-shopify-hmac-sha256": signature ?? createHmac("sha256", "secret").update(raw).digest("base64") } });
}
beforeEach(() => { state.docs.clear(); state.transactions = 0; state.billing.mockReset(); state.docs.set(`sqa_shopify_tenants/${shop}`, { shop, installed: true, installationId: "generation", encryptedToken: "ciphertext", activeScanId: "scan", subscriptionStatus: "ACTIVE" }); });
describe("Shopify signed lifecycle webhooks", () => {
  it("rejects invalid signatures before accessing tenant storage", async () => {
    await expect(processWebhook(request("app/uninstalled", { myshopify_domain: shop }, "invalid"))).rejects.toThrow("signature");
    expect(state.transactions).toBe(0);
  });
  it("immediately revokes authorization and queues installation-scoped durable erasure", async () => {
    await processWebhook(request("app/uninstalled", { myshopify_domain: shop }));
    expect(state.docs.get(`sqa_shopify_tenants/${shop}`)).toMatchObject({ installed: false, encryptedToken: "", activeScanId: null });
    const purge = [...state.docs.entries()].find(([path]) => path.startsWith("sqa_purge_jobs/"));
    expect(purge?.[1]).toMatchObject({ shop, installationId: "generation", complete: false });
    const purgeTime = purge?.[1].notBeforeMs;
    await processWebhook(request("app/uninstalled", { myshopify_domain: shop }));
    expect([...state.docs.entries()].filter(([path]) => path.startsWith("sqa_purge_jobs/"))).toHaveLength(1);
    expect(purge?.[1].notBeforeMs).toBe(purgeTime);
  });
  it("ignores a late uninstall triggered before the reinstall's token exchange", async () => {
    state.docs.set(`sqa_shopify_tenants/${shop}`, { ...state.docs.get(`sqa_shopify_tenants/${shop}`), authorizedAtMs: Date.parse("2026-10-27T10:00:00Z") });
    await processWebhook(request("app/uninstalled", { myshopify_domain: shop }, undefined, { "x-shopify-triggered-at": "2026-10-27T09:59:00.877041743Z" }));
    expect(state.docs.get(`sqa_shopify_tenants/${shop}`)).toMatchObject({ installed: true, encryptedToken: "ciphertext" });
    expect([...state.docs.keys()].some((path) => path.startsWith("sqa_purge_jobs/"))).toBe(false);
    await processWebhook(request("app/uninstalled", { myshopify_domain: shop, id: 1 }, undefined, { "x-shopify-triggered-at": "2026-10-27T10:00:01Z" }));
    expect(state.docs.get(`sqa_shopify_tenants/${shop}`)).toMatchObject({ installed: false, encryptedToken: "" });
  });
  it("rejects payload/header tenant mismatch and never retains customer request payloads", async () => {
    await expect(processWebhook(request("shop/redact", { shop_domain: "other.myshopify.com" }))).rejects.toThrow("does not match");
    expect(state.transactions).toBe(0);
    await processWebhook(request("customers/data_request", { shop_domain: shop, customer: { email: "private@example.test" } }));
    expect(JSON.stringify([...state.docs.values()])).not.toContain("private@example.test");
  });
  it("keeps failed billing refresh deliveries retryable", async () => {
    state.billing.mockRejectedValueOnce(new Error("Shopify unavailable")).mockResolvedValue(undefined);
    const payload = { app_subscription: { status: "CANCELLED" } };
    await expect(processWebhook(request("app_subscriptions/update", payload))).rejects.toThrow("unavailable");
    expect([...state.docs.entries()].find(([path]) => path.startsWith("sqa_webhook_events/"))?.[1].complete).toBe(false);
    await processWebhook(request("app_subscriptions/update", payload));
    expect(state.billing).toHaveBeenCalledTimes(2);
    expect([...state.docs.entries()].find(([path]) => path.startsWith("sqa_webhook_events/"))?.[1].complete).toBe(true);
  });
});

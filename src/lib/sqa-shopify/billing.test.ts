import type { DocumentReference } from "firebase-admin/firestore";
import { describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ transaction: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("./config", () => ({ shopifyConfig: () => ({}) }));
vi.mock("./admin", () => ({ adminQuery: async () => ({ currentAppInstallation: { activeSubscriptions: [] } }) }));
import { refreshBilling } from "./billing";
import type { ShopifyTenant } from "./types";
const ref = { collection: () => ({ get: async () => ({ docs: [] }) }), firestore: { runTransaction: state.transaction } } as unknown as DocumentReference;
const tenant = { shop: "merchant.myshopify.com", installed: true, installationId: "generation", plan: "free", subscriptionId: null, subscriptionStatus: null, billingPeriodEndMs: null } as ShopifyTenant;
describe("Shopify billing refresh", () => {
  it("writes only when the entitlement changed", async () => {
    await refreshBilling(ref, tenant);
    expect(state.transaction).not.toHaveBeenCalled();
    expect(await refreshBilling(ref, { ...tenant, plan: "starter", subscriptionStatus: "ACTIVE" })).toMatchObject({ plan: "free", subscriptionStatus: null });
    expect(state.transaction).toHaveBeenCalledTimes(1);
  });
});

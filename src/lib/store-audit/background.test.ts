import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/firebase/admin", () => ({ initFirebaseAdmin: vi.fn() }));
vi.mock("@/lib/sqa-shopify/scans", () => ({ runShopifyScan: vi.fn() }));
vi.mock("./observations", () => ({ runAuditObservations: vi.fn() }));
vi.mock("./processor", () => ({ runStoreAuditJob: vi.fn() }));

const { isBackgroundTarget, isContinuationAuthorized } = await import("./background");
const id = "0b6f3c7e-2a4d-4f3b-9c1e-5d6a7b8c9d0e";

afterEach(() => vi.unstubAllEnvs());

describe("background continuation boundary", () => {
  it("accepts only known job document paths", () => {
    expect(isBackgroundTarget("public", `store_audit_jobs/${id}`)).toBe(true);
    expect(isBackgroundTarget("shopify", `sqa_shopify_tenants/merchant.myshopify.com/scans/${id}`)).toBe(true);
    expect(isBackgroundTarget("shopify", `sqa_shopify_tenants/evil.com/scans/${id}`)).toBe(false);
    expect(isBackgroundTarget("public", `store_audit_jobs/${id}/../admin`)).toBe(false);
    expect(isBackgroundTarget("other", `store_audit_jobs/${id}`)).toBe(false);
    expect(isBackgroundTarget("public", 42)).toBe(false);
  });

  it("requires the exact cron secret and fails closed without one", () => {
    expect(isContinuationAuthorized("Bearer anything")).toBe(false);
    vi.stubEnv("CRON_SECRET", "s3cret-value");
    expect(isContinuationAuthorized("Bearer s3cret-value")).toBe(true);
    expect(isContinuationAuthorized("Bearer s3cret-valuX")).toBe(false);
    expect(isContinuationAuthorized(null)).toBe(false);
  });
});

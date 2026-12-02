import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DocumentReference } from "firebase-admin/firestore";
import type { AuditReport } from "@/lib/audit/types";
import type { ShopifyTenant } from "./types";
type Data = Record<string, unknown>;
const state = vi.hoisted(() => ({ docs: new Map<string, Data>(), blobs: new Map<string, unknown>(), queue: Promise.resolve(), audit: vi.fn(), catalogue: vi.fn(), theme: vi.fn(), heartbeat: true }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/firebase/admin", () => ({ initFirebaseAdmin: () => db }));
vi.mock("./server", () => ({ sqaTenants: () => collection("sqa_shopify_tenants") }));
vi.mock("./billing", () => ({ refreshBilling: async (_ref: unknown, tenant: unknown) => tenant }));
vi.mock("./admin", () => ({ startCatalogue: state.catalogue, cataloguePage: vi.fn() }));
vi.mock("./themes", () => ({ contentRules: () => ({}), startTheme: state.theme, themePage: vi.fn() }));
vi.mock("./artifacts", () => ({ artifactPrefix: (shop: string, installation: string) => `${shop}/${installation}/`,
  writeArtifact: async (path: string, data: unknown) => { state.blobs.set(path, data); }, readArtifact: async (path: string) => state.blobs.get(path), deleteArtifact: async (path: string) => { state.blobs.delete(path); }, writeScreenshot: vi.fn() }));
vi.mock("@/lib/audit/fetcher", () => ({ createNodeFetcher: vi.fn() }));
vi.mock("@/lib/audit/psi", () => ({ createPsiRenderer: vi.fn() }));
vi.mock("@/lib/audit/runner", () => ({ runAudit: state.audit }));
vi.mock("@/lib/store-audit/browser", () => ({ isBrowserAuditConfigured: () => false, createBrowserAuditRenderer: vi.fn() }));
vi.mock("@/lib/store-audit/ai", () => ({ isVisionConfigured: () => false, reviewAuditScreenshots: vi.fn() }));
import { createShopifyScan, readShopifyScan, runShopifyScan } from "./scans";
import { SqaError } from "./security";

function collection(path: string) {
  const result = { id: path.split("/").pop()!, doc: (id: string) => reference(`${path}/${id}`), parent: path.includes("/") ? reference(path.split("/").slice(0, -1).join("/")) : null,
    where: () => result, orderBy: () => result, limit: () => result, get: async () => ({ docs: [], empty: true, size: 0 }) };
  return result;
}
function reference(path: string): DocumentReference {
  return { id: path.split("/").pop()!, path, parent: collection(path.split("/").slice(0, -1).join("/")), firestore: db, collection: (name: string) => collection(`${path}/${name}`),
    get: async () => ({ exists: state.docs.has(path), data: () => path === "sqa_runtime/worker" ? state.heartbeat ? { expiresAt: { toMillis: () => now + 60_000 } } : undefined : state.docs.get(path) }) } as unknown as DocumentReference;
}
const db = {
  collection,
  runTransaction: async <T>(callback: (transaction: { get(ref: DocumentReference): Promise<{ exists: boolean; data(): Data | undefined }>; update(ref: DocumentReference, value: Data): void; create(ref: DocumentReference, value: Data): void; set(ref: DocumentReference, value: Data): void }) => Promise<T>) => {
    const previous = state.queue;
    let release!: () => void;
    state.queue = new Promise<void>((resolve) => { release = resolve; });
    await previous;
    try {
      const writes = new Map<string, Data>();
      const result = await callback({ get: async (ref) => ({ exists: state.docs.has(ref.path), data: () => state.docs.get(ref.path) }),
        update: (ref, value) => { writes.set(ref.path, { ...state.docs.get(ref.path), ...writes.get(ref.path), ...value }); },
        create: (ref, value) => { if (state.docs.has(ref.path)) throw new Error("Already exists"); writes.set(ref.path, value); }, set: (ref, value) => { writes.set(ref.path, value); } });
      for (const [path, data] of writes) state.docs.set(path, data);
      return result;
    } finally { release(); }
  },
};
const now = Date.parse("2026-10-06T10:00:00Z");
const shop = "merchant.myshopify.com";
const tenantPath = `sqa_shopify_tenants/${shop}`;
const tenant: ShopifyTenant = { shop, installed: true, installationId: "installation", installedAtMs: now, encryptedToken: "encrypted", scopes: [], tokenExpiresAtMs: null,
  plan: "free", subscriptionId: null, subscriptionStatus: null, billingPeriodEndMs: null, usageMonth: "2026-10", scansUsed: 0, visualUsed: 0, activeScanId: null, updatedAtMs: now };
const report: AuditReport = { schemaVersion: 1, auditId: "audit", target: "https://merchant.test/", startedAt: new Date(now).toISOString(), finishedAt: new Date(now).toISOString(), cacheAgeSeconds: null,
  coverage: { pagesDiscovered: 2, pagesInspected: 2, pagesSkipped: [], truncated: false, robots: { fetched: true, allowsAll: true }, sitemapUrlsFound: 0, notes: [] },
  score: { value: null, eligible: false, profile: "test", categories: [] }, checks: [], findings: [], aiFindings: [], aiStatus: "not_requested",
  severityCounts: { critical: 0, major: 0, minor: 0, info: 0 }, publicCounts: { brokenDestinations: 0, pagesAffected: 0, inspectedPagesMissingDescription: 0, consoleErrorSignatures: 0, consoleErrorOccurrences: 0 } };
beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(now); state.docs.clear(); state.blobs.clear(); state.heartbeat = true;
  state.docs.set(tenantPath, { ...tenant }); state.audit.mockReset(); state.catalogue.mockReset(); state.theme.mockReset();
  state.audit.mockResolvedValue(report);
  state.catalogue.mockResolvedValue({ origin: "https://merchant.test", productsDone: true, collectionsDone: true, seeds: ["https://merchant.test/", "https://merchant.test/cart"], enumeratedProducts: 0, enumeratedCollections: 0, unpublishedProducts: 0, complete: true, truncated: false });
  state.theme.mockResolvedValue({ themeId: "gid://shopify/OnlineStoreTheme/123", done: true, complete: true, files: [], notes: [] });
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });
describe("Shopify durable scans", () => {
  it("admits one tenant scan transactionally and reserves exactly one quota unit", async () => {
    const attempts = await Promise.allSettled([createShopifyScan(reference(tenantPath), tenant, {}), createShopifyScan(reference(tenantPath), tenant, {})]);
    expect(attempts.filter((item) => item.status === "fulfilled")).toHaveLength(1);
    expect(state.docs.get(tenantPath)).toMatchObject({ scansUsed: 1 });
  });
  it("rejects unsupported visual scans without consuming quota", async () => {
    await expect(createShopifyScan(reference(tenantPath), tenant, { tier: "visual" })).rejects.toThrow("active paid");
    expect(state.docs.get(tenantPath)?.scansUsed).toBe(0);
  });
  it("accepts a supported crawl ceiling and rejects others before consuming quota", async () => {
    await expect(createShopifyScan(reference(tenantPath), tenant, { pageLimit: 37 })).rejects.toThrow("Crawl scope");
    expect(state.docs.get(tenantPath)?.scansUsed).toBe(0);
    const scan = await createShopifyScan(reference(tenantPath), tenant, { pageLimit: 100 });
    expect(state.docs.get(`${tenantPath}/scans/${scan.id}`)).toMatchObject({ pageLimit: 100, digest: null });
  });
  it("publishes a private report, releases the tenant slot and rejects cross-installation report access", async () => {
    const scan = await createShopifyScan(reference(tenantPath), tenant, {});
    const ref = reference(`${tenantPath}/scans/${scan.id}`);
    expect(await runShopifyScan(ref)).toBe("complete");
    expect(state.docs.get(tenantPath)).toMatchObject({ scansUsed: 1, activeScanId: null });
    expect((await readShopifyScan(reference(tenantPath), scan.id, tenant.installationId)).report?.coverage.pagesInspected).toBe(2);
    await expect(readShopifyScan(reference(tenantPath), scan.id, "different-installation")).rejects.toThrow("not found");
    expect(await runShopifyScan(ref)).toBe("skipped");
  });
  it("refunds a terminal infrastructure failure exactly once", async () => {
    const scan = await createShopifyScan(reference(tenantPath), tenant, {});
    const ref = reference(`${tenantPath}/scans/${scan.id}`);
    state.audit.mockRejectedValue(new SqaError(503, "Renderer unavailable"));
    expect(await runShopifyScan(ref)).toBe("failed");
    expect(state.docs.get(tenantPath)).toMatchObject({ scansUsed: 0, activeScanId: null });
    expect(state.docs.get(ref.path)).toMatchObject({ quotaRefunded: true, status: "failed" });
    expect(await runShopifyScan(ref)).toBe("skipped");
    expect(state.docs.get(tenantPath)?.scansUsed).toBe(0);
  });
  it("keeps completed deterministic findings when optional visual execution becomes unavailable", async () => {
    const scan = await createShopifyScan(reference(tenantPath), tenant, {});
    const ref = reference(`${tenantPath}/scans/${scan.id}`);
    state.docs.set(ref.path, { ...state.docs.get(ref.path), tier: "visual" });
    state.docs.set(tenantPath, { ...state.docs.get(tenantPath), visualUsed: 1 });
    expect(await runShopifyScan(ref)).toBe("complete");
    const result = await readShopifyScan(reference(tenantPath), scan.id, tenant.installationId);
    expect(result.report).toMatchObject({ aiStatus: "failed", coverage: { pagesInspected: 2 } });
    expect(state.docs.get(tenantPath)).toMatchObject({ scansUsed: 1, visualUsed: 0 });
    expect(state.docs.get(ref.path)).toMatchObject({ visualQuotaRefunded: true, quotaRefunded: false });
  });
  it("fences a stale worker after another owner reclaims its lease", async () => {
    const scan = await createShopifyScan(reference(tenantPath), tenant, {});
    const ref = reference(`${tenantPath}/scans/${scan.id}`);
    state.audit.mockImplementation(async () => {
      state.docs.set(ref.path, { ...state.docs.get(ref.path), leaseOwner: "successor" });
      return report;
    });
    expect(await runShopifyScan(ref)).toBe("busy");
    expect(state.docs.get(ref.path)).toMatchObject({ status: "running", leaseOwner: "successor", reportPath: null });
  });
  it("marks catalogue truncation explicitly and the score partial", async () => {
    const catalogue = await state.catalogue();
    state.catalogue.mockResolvedValue({ ...catalogue, complete: false, truncated: true });
    const scan = await createShopifyScan(reference(tenantPath), tenant, {});
    expect(await runShopifyScan(reference(`${tenantPath}/scans/${scan.id}`))).toBe("complete");
    const result = await readShopifyScan(reference(tenantPath), scan.id, tenant.installationId);
    expect(result.report).toMatchObject({ coverage: { truncated: true }, score: { eligible: false, reason: "Catalogue enumeration was truncated." } });
  });
});

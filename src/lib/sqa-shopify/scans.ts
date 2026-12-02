import "server-only";
import { createHash, randomUUID } from "node:crypto";
import type { DocumentReference } from "firebase-admin/firestore";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { createNodeFetcher } from "@/lib/audit/fetcher";
import { createPsiRenderer } from "@/lib/audit/psi";
import { fixTemplate } from "@/lib/audit/fix-templates";
import { runAudit, type AuditCheckpoint } from "@/lib/audit/runner";
import type { AuditReport, ScreenshotReference } from "@/lib/audit/types";
import { createBrowserAuditRenderer, isBrowserAuditConfigured } from "@/lib/store-audit/browser";
import { isVisionConfigured, reviewAuditScreenshots } from "@/lib/store-audit/ai";
import { startCatalogue, cataloguePage } from "./admin";
import { artifactPrefix, deleteArtifact, readArtifact, writeArtifact, writeScreenshot } from "./artifacts";
import { refreshBilling } from "./billing";
import { shopifyConfig } from "./config";
import { assertScanAllowed, reconcileFindings } from "./policy";
import { decryptToken, encryptToken, SqaError } from "./security";
import { contentRules, startTheme, themePage, type ThemeState } from "./themes";
import type { CatalogueState, FindingHistory, ScanDigest, ShopifyScan, ShopifyTenant, ScanTier } from "./types";

const LEASE_MS = 290_000;
const SLICE_MS = 220_000;
// Audit checkpoints arrive after every fetch; each Storage upload counts against the bucket's operation quota.
const CHECKPOINT_EVERY_MS = 60_000;
export const PAGE_LIMITS: readonly number[] = [100, 250, 500, 1000];
const USER_AGENT = "NAVEGaidAuditBot/1.0 (+https://www.navegaid.com/en/apps/shopify-qa-scanner)";

class ScanYield extends Error {
  constructor(readonly lost = false) { super(lost ? "Scan lease lost" : "Scan time slice ended"); this.name = "AuditYieldError"; }
}

export async function createShopifyScan(ref: DocumentReference, tenant: ShopifyTenant, input: Record<string, unknown>) {
  const tier: ScanTier = input.tier === undefined || input.tier === "deterministic" ? "deterministic" : input.tier === "visual" ? "visual" : (() => { throw new SqaError(400, "Select deterministic or visual."); })();
  const themeId = input.themeId === undefined || input.themeId === null ? null : input.themeId;
  if (themeId !== null && (typeof themeId !== "string" || !/^gid:\/\/shopify\/OnlineStoreTheme\/\d+$/.test(themeId))) throw new SqaError(400, "A valid theme ID is required.");
  const password = input.previewPassword;
  if (password !== undefined && (typeof password !== "string" || !password || password.length > 256)) throw new SqaError(400, "Preview password must contain 1–256 characters.");
  const pageLimit = input.pageLimit === undefined || input.pageLimit === null ? null : input.pageLimit;
  if (pageLimit !== null && !PAGE_LIMITS.includes(pageLimit as number)) throw new SqaError(400, `Crawl scope must be one of ${PAGE_LIMITS.join(", ")} pages, or the full catalogue.`);
  if ((themeId || password) && !isBrowserAuditConfigured()) throw new SqaError(503, "Theme previews require browser capture (STORE_AUDIT_BROWSER_ENABLED). No quota was consumed.");
  tenant = await refreshBilling(ref, tenant);
  const rules = contentRules();
  const rulesSignature = createHash("sha256").update(JSON.stringify(rules)).digest("hex");
  const scanRef = ref.collection("scans").doc(randomUUID());
  await ref.firestore.runTransaction(async (transaction) => {
    const current = (await transaction.get(ref)).data() as ShopifyTenant | undefined;
    if (!current?.installed || current.installationId !== tenant.installationId) throw new SqaError(401, "Shop installation has changed.");
    const now = Date.now();
    const quota = assertScanAllowed(current, tier, now, isBrowserAuditConfigured() && isVisionConfigured());
    const scan: ShopifyScan = {
      shop: current.shop, installationId: current.installationId, status: "queued", tier, themeId,
      encryptedPreviewPassword: password ? encryptToken(password as string, current.shop, shopifyConfig().encryptionKey) : null,
      stage: "catalogue", origin: null, pagesInspected: 0, pageBudget: 0, leaseOwner: null, leaseUntilMs: 0, attempts: 0,
      cataloguePath: null, themePath: null, checkpointPath: null, reportPath: null, historyPath: null,
      error: null, createdAtMs: now, updatedAtMs: now, finishedAtMs: null, firstStartedAtMs: null,
      rulesSignature, pageLimit: pageLimit as number | null, digest: null, quotaPeriod: quota.period, quotaRefunded: false, visualQuotaRefunded: false,
    };
    transaction.create(scanRef, scan);
    transaction.update(ref, { activeScanId: scanRef.id, usageMonth: quota.period, scansUsed: quota.used + 1,
      visualUsed: (current.usageMonth === quota.period ? current.visualUsed : 0) + (tier === "visual" ? 1 : 0), updatedAtMs: now });
  });
  return { id: scanRef.id, path: scanRef.path, status: "queued" as const };
}

async function owned(ref: DocumentReference, owner: string, update: Record<string, unknown>) {
  await ref.firestore.runTransaction(async (transaction) => {
    const [scanDoc, tenantDoc] = await Promise.all([transaction.get(ref), transaction.get(ref.parent.parent!)]);
    const scan = scanDoc.data() as ShopifyScan | undefined;
    const tenant = tenantDoc.data() as ShopifyTenant | undefined;
    if (!scan || !tenant?.installed || tenant.installationId !== scan.installationId || scan.leaseOwner !== owner || scan.status !== "running" || scan.leaseUntilMs <= Date.now()) throw new ScanYield(true);
    transaction.update(ref, { ...update, updatedAtMs: Date.now() });
  });
}

async function finish(ref: DocumentReference, owner: string, update: Record<string, unknown>, refund: boolean, refundVisual = false) {
  const tenantRef = ref.parent.parent!;
  await ref.firestore.runTransaction(async (transaction) => {
    const [scanDoc, tenantDoc] = await Promise.all([transaction.get(ref), transaction.get(tenantRef)]);
    const scan = scanDoc.data() as ShopifyScan | undefined;
    const tenant = tenantDoc.data() as ShopifyTenant | undefined;
    if (!scan || scan.status !== "running" || scan.leaseOwner !== owner || scan.leaseUntilMs <= Date.now() || !tenant?.installed || tenant.installationId !== scan.installationId) throw new ScanYield(true);
    const returnQuota = refund && !scan.quotaRefunded && tenant.usageMonth === scan.quotaPeriod;
    const returnVisual = (returnQuota || refundVisual) && !scan.visualQuotaRefunded && scan.tier === "visual" && tenant.usageMonth === scan.quotaPeriod;
    transaction.update(ref, { ...update, leaseOwner: null, leaseUntilMs: 0, stage: null, finishedAtMs: Date.now(), updatedAtMs: Date.now(), encryptedPreviewPassword: null, quotaRefunded: refund || scan.quotaRefunded, visualQuotaRefunded: refundVisual || returnVisual || scan.visualQuotaRefunded });
    if (tenant.activeScanId === ref.id) transaction.update(tenantRef, { activeScanId: null, updatedAtMs: Date.now(), ...(returnQuota ? { scansUsed: Math.max(0, tenant.scansUsed - 1) } : {}), ...(returnVisual ? { visualUsed: Math.max(0, tenant.visualUsed - 1) } : {}) });
  });
}

/** One worker slice; every cursor and audit request is durable and fenced by the installation and lease. */
export async function runShopifyScan(ref: DocumentReference): Promise<"complete" | "failed" | "yielded" | "busy" | "skipped"> {
  const started = Date.now();
  const owner = randomUUID();
  const record = await ref.firestore.runTransaction(async (transaction) => {
    const [snapshot, tenantDoc] = await Promise.all([transaction.get(ref), transaction.get(ref.parent.parent!)]);
    const scan = snapshot.data() as ShopifyScan | undefined;
    const tenant = tenantDoc.data() as ShopifyTenant | undefined;
    if (!scan || ["complete", "failed"].includes(scan.status)) return null;
    if (!tenant?.installed || tenant.installationId !== scan.installationId) {
      transaction.update(ref, { status: "failed", error: "The app was uninstalled or reauthorized.", encryptedPreviewPassword: null, finishedAtMs: started, leaseUntilMs: 0 });
      return null;
    }
    if (scan.leaseUntilMs > started) return "busy" as const;
    transaction.update(ref, { status: "running", leaseOwner: owner, leaseUntilMs: started + LEASE_MS, attempts: scan.attempts + 1, firstStartedAtMs: scan.firstStartedAtMs ?? started, updatedAtMs: started });
    return { scan, tenant };
  });
  if (record === "busy") return "busy";
  if (!record) return "skipped";
  const { scan, tenant } = record;
  const prefix = artifactPrefix(scan.shop, scan.installationId) + `scans/${ref.id}/${owner}/`;
  let revision = 0;
  let lastCheckpointWrite = 0;
  const paths = new Map<string, string>(Object.entries({ cataloguePath: scan.cataloguePath, themePath: scan.themePath, checkpointPath: scan.checkpointPath, reportPath: scan.reportPath, historyPath: scan.historyPath }).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  const save = async (kind: string, value: unknown, field: string) => {
    const path = `${prefix}${kind}-${++revision}.json`;
    await writeArtifact(path, value);
    await owned(ref, owner, { [field]: path });
    const previous = paths.get(field);
    paths.set(field, path);
    if (previous && previous !== path) await deleteArtifact(previous).catch((error: unknown) => console.error("SQA artifact cleanup failed", { scanId: ref.id, error: error instanceof Error ? error.name : "UnknownError" }));
    if (Date.now() - started >= SLICE_MS) throw new ScanYield();
    return path;
  };
  let browser: Awaited<ReturnType<typeof createBrowserAuditRenderer>> | undefined;
  const screenshots: ScreenshotReference[] = [];
  try {
    if (scan.attempts >= 3 || Date.now() - (scan.firstStartedAtMs ?? started) > 24 * 60 * 60_000) {
      await finish(ref, owner, { status: "failed", error: "The scan exceeded its execution budget. Quota was returned." }, true);
      return "failed";
    }
    if (scan.reportPath && scan.historyPath) {
      const report = await readArtifact<AuditReport>(scan.reportPath);
      await finish(ref, owner, { status: "complete", error: null, pagesInspected: report.coverage.pagesInspected }, false, scan.tier === "visual" && report.aiStatus === "failed");
      return "complete";
    }
    const rules = contentRules();
    if (createHash("sha256").update(JSON.stringify(rules)).digest("hex") !== scan.rulesSignature) throw new SqaError(409, "Scan rules changed. Start a new scan.");
    let catalogue = scan.cataloguePath ? await readArtifact<CatalogueState>(scan.cataloguePath) : await startCatalogue(tenant);
    while (!catalogue.productsDone || !catalogue.collectionsDone) {
      catalogue = await cataloguePage(tenant, catalogue);
      await save("catalogue", catalogue, "cataloguePath");
    }
    let theme = scan.themePath ? await readArtifact<ThemeState>(scan.themePath) : await startTheme(tenant, scan.themeId);
    while (!theme.done) {
      theme = await themePage(tenant, theme);
      await save("theme", theme, "themePath");
    }
    const pageBudget = Math.min(scan.pageLimit ?? 50_000, 50_000, Math.max(40, catalogue.seeds.length + 40));
    await owned(ref, owner, { origin: catalogue.origin, pageBudget, resolvedThemeId: theme.themeId });
    const fetcher = createNodeFetcher({ userAgent: USER_AGENT, timeoutMs: 15_000 });
    if (isBrowserAuditConfigured()) browser = await createBrowserAuditRenderer({ fetcher, userAgent: USER_AGENT, target: catalogue.origin,
      previewThemeId: scan.themeId?.split("/").pop(), storefrontPassword: scan.encryptedPreviewPassword ? decryptToken(scan.encryptedPreviewPassword, tenant.shop, shopifyConfig().encryptionKey) : undefined, maxScreenshots: 12,
      screenshotSink: async (capture) => {
        const path = `${prefix}screenshots/${randomUUID()}.jpg`;
        await writeScreenshot(path, capture.bytes);
        screenshots.push({ url: capture.url, strategy: capture.strategy, observedAt: capture.observedAt, ref: path });
        return path;
      } });
    const report = await runAudit({ auditId: ref.id, target: catalogue.origin, userAgent: USER_AGENT,
      seeds: catalogue.seeds, inventoryComplete: catalogue.complete, themeFiles: theme.files, themeFilesComplete: theme.complete, contentRules: rules,
      selection: { tags: ["shopify"], findingClass: "verified" },
      budget: { maxPages: pageBudget, maxPsiRuns: 4, maxDepth: 8, maxLinkProbes: Math.min(50_000, pageBudget * 20), probeConcurrency: 2,
        maxTotalBytes: Math.min(512 * 1024 * 1024, pageBudget * 1024 * 1024), maxDurationMs: 24 * 60 * 60_000, maxSitemaps: 100, maxSitemapUrls: 50_000 },
      checkpoint: scan.checkpointPath ? await readArtifact<AuditCheckpoint>(scan.checkpointPath) : undefined,
      capabilities: { fetcher: browser?.fetcher ?? fetcher, now: () => new Date(), renderEvidence: browser?.renderEvidence ?? (process.env.PAGESPEED_API_KEY ? createPsiRenderer({ apiKey: process.env.PAGESPEED_API_KEY, now: () => new Date() }) : undefined) },
      onProgress: async (progress) => { await owned(ref, owner, { stage: progress.stage, pagesInspected: progress.pagesInspected }); },
      onCheckpoint: async (checkpoint) => {
        // ponytail: a crash loses at most CHECKPOINT_EVERY_MS of fetches; save() still yields at the slice end.
        if (Date.now() - started < SLICE_MS && Date.now() - lastCheckpointWrite < CHECKPOINT_EVERY_MS) return;
        lastCheckpointWrite = Date.now();
        await save("checkpoint", checkpoint, "checkpointPath");
      },
    });
    let finalReport: AuditReport = { ...report, coverage: { ...report.coverage,
      truncated: report.coverage.truncated || catalogue.truncated,
      notes: [...report.coverage.notes, `Shopify catalogue: ${catalogue.enumeratedProducts} products and ${catalogue.enumeratedCollections} collections enumerated; ${catalogue.unpublishedProducts} unpublished products excluded.`,
        ...(catalogue.truncated ? ["Catalogue enumeration reached its configured limit; this is a partial inventory audit."] : []), ...theme.notes] },
      ...(catalogue.truncated ? { score: { ...report.score, eligible: false, reason: "Catalogue enumeration was truncated." } } : {}) };
    if (scan.tier === "visual") {
      try {
        if (!browser || !isVisionConfigured()) throw new SqaError(503, "Visual review is unavailable.");
        const billingTenant = await refreshBilling(ref.parent.parent!, tenant);
        if (billingTenant.plan === "free" || billingTenant.subscriptionStatus !== "ACTIVE" || !billingTenant.billingPeriodEndMs || billingTenant.billingPeriodEndMs <= Date.now()) {
          throw new SqaError(402, "The paid subscription is no longer active.");
        }
        // Cached deterministic renders have no in-memory image bytes after a process restart.
        const inspected = report.coverage.inspectedUrls ?? [];
        const targets = [
          inspected.find((url) => new URL(url).pathname === "/"),
          inspected.find((url) => /(?:^|\/)collections\//.test(new URL(url).pathname)),
          inspected.find((url) => /(?:^|\/)products\//.test(new URL(url).pathname)),
          inspected.find((url) => /(?:^|\/)cart\/?$/.test(new URL(url).pathname)),
        ].filter((url): url is string => Boolean(url));
        for (const url of targets) for (const strategy of ["mobile", "desktop", "tablet"] as const) await browser.capture(url, strategy);
        const screenshotReferences = [...(report.screenshots ?? []), ...screenshots];
        const expected = targets.flatMap((url) => ["mobile", "desktop", "tablet"].map((strategy) => ({ url, strategy })));
        if (expected.some((view) => !browser!.captures.some((capture) => capture.url === view.url && capture.strategy === view.strategy && capture.bytes.length > 0))) {
          throw new SqaError(503, "Required storefront viewport screenshots are incomplete.");
        }
        const observations = await reviewAuditScreenshots(browser.captures.filter((capture) => expected.some((view) => view.url === capture.url && view.strategy === capture.strategy)).map((capture) => ({ ...capture,
          screenshotRef: screenshotReferences.find((reference) => reference.url === capture.url && reference.strategy === capture.strategy)?.ref })), { maxScreenshots: 12 });
        finalReport = { ...finalReport, aiStatus: observations.status, aiFindings: observations.findings, screenshots: [...(report.screenshots ?? []), ...screenshots],
          ...(observations.status === "failed" ? { coverage: { ...finalReport.coverage, notes: [...finalReport.coverage.notes, "AI-assisted review failed; deterministic findings remain available. Visual quota was returned."] } } : {}) };
      } catch (error) {
        if (error instanceof ScanYield) throw error;
        console.error("SQA optional visual pass failed", { scanId: ref.id, error: error instanceof Error ? error.name : "UnknownError" });
        finalReport = { ...finalReport, aiStatus: "failed", aiFindings: [], coverage: { ...finalReport.coverage, notes: [...finalReport.coverage.notes, "AI-assisted review failed; deterministic findings remain available. Visual quota was returned."] } };
      }
    }
    await owned(ref, owner, { stage: "history" });
    const previousDocs = await ref.parent.parent!.collection("findings").where("installationId", "==", scan.installationId).where("themeId", "==", theme.themeId).get();
    const previous = previousDocs.docs.map((doc) => doc.data().history as FindingHistory);
    const histories = reconcileFindings(previous, finalReport, scan.rulesSignature, theme.files.map((file) => file.key));
    for (let offset = 0; offset < histories.length; offset += 200) {
      const chunk = histories.slice(offset, offset + 200);
      await ref.firestore.runTransaction(async (transaction) => {
        const [currentScan, currentTenant] = await Promise.all([transaction.get(ref), transaction.get(ref.parent.parent!)]);
        if (currentScan.data()?.leaseOwner !== owner || currentScan.data()?.leaseUntilMs <= Date.now() || !currentTenant.data()?.installed || currentTenant.data()?.installationId !== scan.installationId) throw new ScanYield(true);
        const findingRefs = chunk.map((history) => ref.parent.parent!.collection("findings").doc(findingDocumentId(scan.installationId, theme.themeId, history.key)));
        const existing = await Promise.all(findingRefs.map((findingRef) => transaction.get(findingRef)));
        chunk.forEach((history, index) => {
          const old = existing[index].data()?.history as FindingHistory | undefined;
          transaction.set(findingRefs[index], { installationId: scan.installationId, themeId: theme.themeId,
            history: { ...history, dismissed: old?.dismissed ?? history.dismissed, dismissedAt: old?.dismissedAt ?? history.dismissedAt, dismissalReason: old?.dismissalReason ?? history.dismissalReason } });
        });
      });
    }
    const historyPath = await save("history", histories, "historyPath");
    const reportPath = await save("report", finalReport, "reportPath");
    const digest: ScanDigest = {
      score: finalReport.score.value,
      open: histories.filter((history) => history.state !== "resolved" && !history.dismissed).length,
      fresh: histories.filter((history) => history.state === "new").length,
      resolved: histories.filter((history) => history.state === "resolved" && history.resolvedAt === finalReport.finishedAt).length,
      pages: report.coverage.pagesInspected,
    };
    await finish(ref, owner, { status: "complete", error: null, reportPath, historyPath, digest, pagesInspected: report.coverage.pagesInspected }, false, scan.tier === "visual" && finalReport.aiStatus === "failed");
    return "complete";
  } catch (error) {
    if (error instanceof ScanYield && error.lost) return "busy";
    const yielded = error instanceof Error && error.name === "AuditYieldError";
    console.error("Shopify scan slice ended", { id: ref.id, error: error instanceof Error ? error.name : "UnknownError" });
    try {
      if (yielded || (!(error instanceof SqaError) && scan.attempts < 2)) {
        await owned(ref, owner, { status: "queued", leaseUntilMs: 0, leaseOwner: null, ...(yielded ? { attempts: scan.attempts } : {}) });
        return "yielded";
      }
      await finish(ref, owner, { status: "failed", error: error instanceof SqaError ? error.message : "The scan could not complete. Quota was returned." }, true);
      return "failed";
    } catch (releaseError) { if (releaseError instanceof ScanYield) return "busy"; throw releaseError; }
  } finally { await browser?.close(); }
}

/** Scans no live invocation holds (lease expired), for the cron to resume. */
export async function stalledShopifyScans(limit = 10): Promise<string[]> {
  const docs = await initFirebaseAdmin().collectionGroup("scans").where("status", "in", ["queued", "running"]).orderBy("createdAtMs").limit(limit * 4).get();
  return docs.docs.filter((doc) => doc.ref.parent.parent?.parent.id === "sqa_shopify_tenants" && Number(doc.data().leaseUntilMs) <= Date.now())
    .slice(0, limit).map((doc) => doc.ref.path);
}

export async function readShopifyScan(tenantRef: DocumentReference, id: string, installationId: string) {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw new SqaError(400, "Invalid scan ID.");
  const data = (await tenantRef.collection("scans").doc(id).get()).data() as ShopifyScan | undefined;
  if (!data || data.installationId !== installationId) throw new SqaError(404, "Scan not found.");
  const report = data.status === "complete" && data.reportPath ? await readArtifact<AuditReport>(data.reportPath) : undefined;
  const stalled = (data.status === "queued" || data.status === "running") && data.leaseUntilMs <= Date.now();
  return { id, stalled, status: data.status, tier: data.tier, stage: data.stage, themeId: data.themeId, pageLimit: data.pageLimit ?? null, digest: data.digest ?? null, pagesInspected: data.pagesInspected,
    pageBudget: data.pageBudget, createdAtMs: data.createdAtMs, finishedAtMs: data.finishedAtMs, error: data.error,
    ...(report ? { report, fixes: report.findings.map((finding) => ({ key: finding.key,
      severityLabel: finding.severity === "critical" ? "Critical" : finding.severity === "major" ? "Major" : finding.severity === "minor" ? "Warning" : "Informational",
      instructions: fixTemplate(finding.fixTemplateId ?? finding.checkId, "en") })),
      history: data.historyPath ? await withLiveDismissals(tenantRef, data, await readArtifact<FindingHistory[]>(data.historyPath)) : [] } : {}) };
}

export const findingDocumentId = (installationId: string, themeId: string, key: string) =>
  createHash("sha256").update(`${installationId}:${themeId}:${key}`).digest("hex");

/** History artifacts are snapshots; dismissals made after the scan live on the finding documents. */
async function withLiveDismissals(tenantRef: DocumentReference, scan: ShopifyScan, history: FindingHistory[]) {
  if (!scan.resolvedThemeId || !history.length) return history.map((entry) => ({ ...entry, id: null }));
  const ids = history.map((entry) => findingDocumentId(scan.installationId, scan.resolvedThemeId!, entry.key));
  const live = new Map<string, FindingHistory>();
  for (let offset = 0; offset < ids.length; offset += 300) {
    const docs = await tenantRef.firestore.getAll(...ids.slice(offset, offset + 300).map((id) => tenantRef.collection("findings").doc(id)));
    for (const doc of docs) if (doc.exists && doc.data()?.installationId === scan.installationId) live.set(doc.id, doc.data()!.history as FindingHistory);
  }
  return history.map((entry, index) => {
    const current = live.get(ids[index]);
    return { ...entry, id: current ? ids[index] : null, dismissed: current?.dismissed ?? entry.dismissed,
      dismissedAt: current?.dismissedAt ?? entry.dismissedAt, dismissalReason: current?.dismissalReason ?? entry.dismissalReason };
  });
}

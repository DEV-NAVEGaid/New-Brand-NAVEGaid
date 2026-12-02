import "server-only";
import { putPrivate } from "@/lib/firebase/storage";
import type { DocumentReference } from "firebase-admin/firestore";
import { createNodeFetcher } from "@/lib/audit/fetcher";
import { createPsiRenderer } from "@/lib/audit/psi";
import { PUBLIC_BUDGET, runAudit, type AuditCheckpoint, type AuditProgress } from "@/lib/audit/runner";
import { checkpointPath, deleteReport, digestOf, readCheckpoint, reportPath, saveCheckpoint, saveReport, toDate } from "./server";
import type { StoreAuditJobRecord } from "./types";
import { createBrowserAuditRenderer, isBrowserAuditConfigured } from "./browser";

export const AUDIT_USER_AGENT = `NAVEGaidAuditBot/1.0 (+${process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.navegaid.com"}/en/apps/shopify-qa-scanner)`;
const LEASE_MS = 290_000;
const SLICE_MS = 230_000;
// The runner offers a snapshot after every fetch/probe; each Storage upload counts
// against the bucket's operation quota, so only persist this often or at yield.
const CHECKPOINT_EVERY_MS = 60_000;
const MAX_ATTEMPTS = 3;
const MAX_JOB_MS = 30 * 60_000;

export class AuditYieldError extends Error {
  constructor(readonly leaseLost = false) {
    super(leaseLost ? "Worker lease was reclaimed." : "Worker time slice completed.");
    this.name = "AuditYieldError";
  }
}

export type RunOutcome = "complete" | "failed" | "yielded" | "busy" | "skipped";

/** Every persisted pointer is fenced; a late worker cannot publish over its successor. */
async function updateOwned(ref: DocumentReference, leaseId: string, data: Record<string, unknown>) {
  await ref.firestore.runTransaction(async (tx) => {
    const current = (await tx.get(ref)).data() as StoreAuditJobRecord | undefined;
    if (!current || current.leaseId !== leaseId || current.status !== "running" || current.leaseUntilMs <= Date.now()) {
      throw new AuditYieldError(true);
    }
    tx.update(ref, { ...data, updatedAt: new Date() });
  });
}

/** One bounded work slice. Evidence survives process death in private checkpoint files. */
export async function runStoreAuditJob(ref: DocumentReference): Promise<RunOutcome> {
  const leaseId = crypto.randomUUID();
  const started = Date.now();
  const record = await ref.firestore.runTransaction(async (tx) => {
    const current = (await tx.get(ref)).data() as StoreAuditJobRecord | undefined;
    if (!current || ["complete", "failed"].includes(current.status) || current.followsId || current.cachedFromId) return null;
    if (current.leaseUntilMs > started) return "busy" as const;
    if (toDate(current.expiresAt).getTime() <= started || current.attempts >= MAX_ATTEMPTS ||
      (current.firstStartedAtMs && started - current.firstStartedAtMs >= MAX_JOB_MS)) {
      tx.update(ref, { status: "failed", stage: null, leaseUntilMs: 0, error: "The scan could not complete within its execution budget.", updatedAt: new Date() });
      return "failed" as const;
    }
    tx.update(ref, {
      status: "running", attempts: current.attempts + 1, leaseId, leaseUntilMs: started + LEASE_MS,
      firstStartedAtMs: current.firstStartedAtMs ?? started, updatedAt: new Date(),
    });
    return current;
  });
  if (record === "busy" || record === "failed") return record;
  if (!record) return "skipped";

  let previousCheckpoint = record.checkpointPath;
  let lastProgressWrite = 0;
  let lastStage: AuditProgress["stage"] | null = null;
  const onProgress = async (progress: AuditProgress) => {
    // Page counts are throttled; a stage change is always written so the visitor's steps follow the worker.
    if (progress.stage === lastStage && Date.now() - lastProgressWrite < 1500) return;
    lastProgressWrite = Date.now();
    lastStage = progress.stage;
    await updateOwned(ref, leaseId, { stage: progress.stage, pagesInspected: progress.pagesInspected });
  };
  let lastCheckpointWrite = 0;
  const onCheckpoint = async (checkpoint: AuditCheckpoint) => {
    const yielding = Date.now() - started >= SLICE_MS;
    // ponytail: a crash loses at most CHECKPOINT_EVERY_MS of fetches; the resume re-fetches them.
    if (!yielding && Date.now() - lastCheckpointWrite < CHECKPOINT_EVERY_MS) return;
    lastCheckpointWrite = Date.now();
    const path = checkpointPath(ref.id, leaseId);
    await saveCheckpoint(path, checkpoint);
    await updateOwned(ref, leaseId, { checkpointPath: path, stage: checkpoint.stage });
    if (previousCheckpoint && previousCheckpoint !== path) {
      await deleteReport(previousCheckpoint);
    }
    previousCheckpoint = path;
    if (yielding) throw new AuditYieldError();
  };

  let browser: Awaited<ReturnType<typeof createBrowserAuditRenderer>> | undefined;
  try {
    const now = () => new Date();
    const apiKey = process.env.PAGESPEED_API_KEY;
    // ~2 requests a second per host: Shopify throttles unsigned bots hard, and a 429 costs more time than the pacing.
    const fetcher = createNodeFetcher({ userAgent: AUDIT_USER_AGENT, timeoutMs: 10_000, minRequestIntervalMs: 500 });
    // observations.ts only reviews screenshots stored under exactly this private layout.
    const storeScreenshot = async (bytes: Buffer) => {
      const path = `store-audit/${ref.id}/screenshots/${leaseId}/${crypto.randomUUID()}.jpg`;
      await putPrivate(path, bytes, "image/jpeg", false);
      return path;
    };
    if (isBrowserAuditConfigured()) {
      browser = await createBrowserAuditRenderer({
        target: record.origin, fetcher, userAgent: AUDIT_USER_AGENT,
        screenshotSink: (capture) => storeScreenshot(capture.bytes),
      });
    }
    const report = await runAudit({
      auditId: ref.id, target: record.origin, userAgent: AUDIT_USER_AGENT, budget: PUBLIC_BUDGET,
      checkpoint: record.checkpointPath ? await readCheckpoint(record.checkpointPath) : undefined,
      capabilities: {
        fetcher,
        renderEvidence: browser?.renderEvidence ?? (apiKey ? createPsiRenderer({ apiKey, now, screenshotSink: storeScreenshot }) : undefined),
        now,
      },
      onProgress, onCheckpoint,
    });
    const path = reportPath(ref.id, leaseId);
    await saveReport(path, report);
    await updateOwned(ref, leaseId, {
      status: "complete", stage: null, pagesInspected: report.coverage.pagesInspected, reportPath: path,
      digest: digestOf(report), finishedAt: new Date(report.finishedAt), leaseUntilMs: 0,
    });
    if (previousCheckpoint) await deleteReport(previousCheckpoint).catch((error: unknown) => {
      console.error("SQA checkpoint cleanup failed", { id: ref.id, error: error instanceof Error ? error.name : "UnknownError" });
    });
    return "complete";
  } catch (error) {
    if (error instanceof AuditYieldError && error.leaseLost) return "busy";
    const yielded = error instanceof Error && error.name === "AuditYieldError";
    const retryable = yielded || record.attempts + 1 < MAX_ATTEMPTS;
    console.error(yielded ? "SQA work slice yielded" : "SQA work slice failed", {
      id: ref.id, error: error instanceof Error ? error.name : "UnknownError",
    });
    try {
      await updateOwned(ref, leaseId, {
        status: retryable ? "queued" : "failed", leaseUntilMs: 0,
        ...(yielded ? { attempts: record.attempts } : { error: "The scanner could not finish this audit. Please try again later." }),
      });
    } catch (releaseError) {
      if (releaseError instanceof AuditYieldError) return "busy";
      throw releaseError;
    }
    return yielded ? "yielded" : retryable ? "yielded" : "failed";
  } finally {
    if (browser) await browser.close().catch((error: unknown) => {
      console.error("SQA browser cleanup failed", { id: ref.id, error: error instanceof Error ? error.name : "UnknownError" });
    });
  }
}

/** Followers inherit coverage and artifact expiry, but never the owner's email entitlement. */
export async function settleFollower(ref: DocumentReference, record: StoreAuditJobRecord): Promise<StoreAuditJobRecord> {
  if (!record.followsId || record.status === "complete" || record.status === "failed") return record;
  const leader = (await ref.parent.doc(record.followsId).get()).data() as StoreAuditJobRecord | undefined;
  if (!leader || leader.status === "failed" || toDate(leader.expiresAt).getTime() <= Date.now()) {
    const failed = { status: "failed" as const, stage: null, error: "The shared audit could not finish.", updatedAt: new Date() };
    await ref.update(failed);
    return { ...record, ...failed };
  }
  if (leader.status !== "complete" || !leader.reportPath) {
    return { ...record, status: leader.status, stage: leader.stage, pagesInspected: leader.pagesInspected, pageBudget: leader.pageBudget };
  }
  const adopted = {
    status: "complete" as const, stage: null, pagesInspected: leader.pagesInspected, reportPath: leader.reportPath,
    digest: leader.digest, finishedAt: leader.finishedAt, cachedFromId: record.followsId,
    expiresAt: toDate(leader.expiresAt), updatedAt: new Date(),
  };
  await ref.update(adopted);
  return { ...record, ...adopted };
}

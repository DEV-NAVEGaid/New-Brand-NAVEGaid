import "server-only";
import { getPrivate } from "@/lib/firebase/storage";
import { consume } from "@/lib/rate-limit/limiter";
import type { DocumentReference } from "firebase-admin/firestore";
import type { AuditReport, ScreenshotReference } from "@/lib/audit/types";
import { isVisionConfigured, reviewAuditScreenshots, type ReviewScreenshot } from "./ai";
import { getAuthorizedAudit, readReport, saveReport, storeAuditJobs, toDate } from "./server";
import type { StoreAuditJobRecord, StoreAuditObservations } from "./types";

const LEASE_MS = 120_000;
const MAX_ATTEMPTS = 3;
const UUID = /^[0-9a-f-]{36}$/i;

export class AuditObservationError extends Error {
  constructor(message: string, readonly status: number) { super(message); this.name = "AuditObservationError"; }
}

function screenshotsFor(id: string, record: StoreAuditJobRecord, report: AuditReport): readonly ScreenshotReference[] {
  const owner = report.auditId;
  if (!UUID.test(owner) || ![id, record.cachedFromId, record.followsId].includes(owner) ||
    !record.reportPath?.startsWith(`store-audit/${owner}/`) || new URL(report.target).origin !== record.origin) {
    throw new Error("Screenshot source does not belong to this audit");
  }
  const screenshots = report.screenshots ?? [];
  if (!screenshots.length) throw new Error("This report has no page screenshots for the AI review. Run a new scan to use it.");
  for (const screenshot of screenshots) {
    const parts = screenshot.ref.split("/");
    if (parts.length !== 5 || parts[0] !== "store-audit" || parts[1] !== owner || parts[2] !== "screenshots" ||
      !UUID.test(parts[3]) || !UUID.test(parts[4].replace(/\.jpg$/, "")) || !parts[4].endsWith(".jpg") ||
      new URL(screenshot.url).origin !== record.origin || !["mobile", "desktop", "tablet"].includes(screenshot.strategy)) {
      throw new Error("Screenshot reference is outside the audit's private artifact scope");
    }
  }
  return screenshots.slice(0, 8);
}

/** Email entitlement belongs to the requesting job, including followers of shared crawls. */
export async function queueAuditObservations(id: string, token: string): Promise<StoreAuditJobRecord> {
  const authorized = await getAuthorizedAudit(id, token);
  if (!authorized) throw new AuditObservationError("Audit not found.", 404);
  const { ref, record } = authorized;
  if (!record.unlocked) throw new AuditObservationError("Unlock the detailed report before requesting possible issues.", 403);
  if (record.status !== "complete" || !record.reportPath) throw new AuditObservationError("The deterministic audit must finish first.", 409);
  let unavailable: string | undefined;
  try {
    if (!isVisionConfigured()) throw new Error("Optional AI review is not configured.");
    screenshotsFor(id, record, await readReport(record.reportPath));
  } catch (error) {
    unavailable = error instanceof Error ? error.message : "Optional review source is unavailable.";
  }
  // Only a fresh or retryable review starts a paid model call; a site-wide daily cap keeps a burst
  // of unlocks from draining the API key, and a per-visitor cap keeps one person from using it all.
  // Repeat clicks on a finished review cost nothing.
  const observation = record.observations;
  const startsCall = !observation || (observation.status === "failed" && observation.attempts < MAX_ATTEMPTS);
  const dailyMax = Number(process.env.STORE_AUDIT_AI_DAILY_MAX ?? 30);
  if (!unavailable && startsCall && (
    !(await consume(`store-audit:ai:ip:${record.ipHash}`, 3, 86_400, 1, { failClosed: true })) ||
    !(await consume("store-audit:ai", Number.isSafeInteger(dailyMax) && dailyMax > 0 ? dailyMax : 30, 86_400, 1, { failClosed: true })))) {
    throw new AuditObservationError("Possible issues are paused for today. Your report is complete; try again tomorrow.", 429);
  }
  const current = await ref.firestore.runTransaction(async (tx) => {
    const latest = (await tx.get(ref)).data() as StoreAuditJobRecord | undefined;
    if (!latest || !latest.unlocked || latest.status !== "complete" || toDate(latest.expiresAt).getTime() <= Date.now()) {
      throw new AuditObservationError("The unlocked audit is no longer available.", 409);
    }
    if (latest.observations && (["complete", "running"].includes(latest.observations.status) || latest.observations.attempts >= MAX_ATTEMPTS)) return latest;
    const reason = unavailable;
    if (!reason && latest.observations?.status === "queued") return latest;
    const observations: StoreAuditObservations = {
      status: reason ? "failed" : "queued", attempts: latest.observations?.attempts ?? 0, leaseUntilMs: 0,
      ...(reason ? { error: reason } : {}),
    };
    tx.update(ref, { observations, updatedAt: new Date() });
    return { ...latest, observations };
  });
  if (current.observations?.status === "failed") {
    throw new AuditObservationError(current.observations.error ?? "Optional review exceeded its execution budget.", 503);
  }
  return current;
}

async function screenshotBytes(path: string): Promise<Buffer> {
  // The range read returns at most one byte over budget, so an oversized object is caught without downloading it.
  const bytes = await getPrivate(path, 1_000_000);
  if (!bytes) throw new Error("Private screenshot is unavailable");
  if (bytes.length > 1_000_000) throw new Error("Private screenshot exceeds its review budget");
  if (!bytes.length) throw new Error("Private screenshot is empty");
  return bytes;
}

async function updateObservation(ref: DocumentReference, leaseId: string, data: Record<string, unknown>): Promise<boolean> {
  return ref.firestore.runTransaction(async (tx) => {
    const current = (await tx.get(ref)).data() as StoreAuditJobRecord | undefined;
    if (!current?.unlocked || current.status !== "complete" || toDate(current.expiresAt).getTime() <= Date.now() ||
      current.observations?.status !== "running" || current.observations.leaseId !== leaseId || current.observations.leaseUntilMs <= Date.now()) return false;
    tx.update(ref, { ...data, updatedAt: new Date() });
    return true;
  });
}

export async function runAuditObservations(ref: DocumentReference): Promise<boolean> {
  const leaseId = crypto.randomUUID();
  const record = await ref.firestore.runTransaction(async (tx) => {
    const current = (await tx.get(ref)).data() as StoreAuditJobRecord | undefined;
    const observation = current?.observations;
    if (!current || !current.unlocked || current.status !== "complete" || !current.reportPath || !observation ||
      !["queued", "running"].includes(observation.status) || observation.leaseUntilMs > Date.now()) return null;
    if (observation.attempts >= MAX_ATTEMPTS || toDate(current.expiresAt).getTime() <= Date.now()) {
      tx.update(ref, { observations: { ...observation, status: "failed", leaseUntilMs: 0, error: "Optional review exceeded its execution budget." }, updatedAt: new Date() });
      return null;
    }
    tx.update(ref, { observations: { status: "running", attempts: observation.attempts + 1, leaseUntilMs: Date.now() + LEASE_MS, leaseId }, updatedAt: new Date() });
    return current;
  });
  if (!record) return false;
  const attempts = record.observations!.attempts + 1;
  try {
    if (!isVisionConfigured()) throw new Error("Optional AI review is not configured.");
    const report = await readReport(record.reportPath!);
    const captures: ReviewScreenshot[] = [];
    for (const screenshot of screenshotsFor(ref.id, record, report)) {
      captures.push({ url: screenshot.url, strategy: screenshot.strategy, observedAt: screenshot.observedAt,
        bytes: await screenshotBytes(screenshot.ref), mimeType: "image/jpeg", text: screenshot.text ?? "", screenshotRef: screenshot.ref });
    }
    const result = await reviewAuditScreenshots(captures);
    if (result.status !== "complete") throw new Error(result.reason ?? "Optional review did not complete.");
    const path = `store-audit/${ref.id}/observations/${leaseId}.json`;
    await saveReport(path, { ...report, aiStatus: "complete", aiFindings: result.findings });
    await updateObservation(ref, leaseId, { aiReportPath: path, observations: { status: "complete", attempts, leaseUntilMs: 0 } });
  } catch (error) {
    console.error("SQA optional observation work failed", { id: ref.id, error: error instanceof Error ? error.name : "UnknownError" });
    await updateObservation(ref, leaseId, { observations: {
      status: attempts < MAX_ATTEMPTS ? "queued" : "failed", attempts, leaseUntilMs: 0,
      error: "Possible issues could not be reviewed. Your deterministic report is still available.",
    } });
  }
  return true;
}

export async function stalledObservations(limit = 10): Promise<string[]> {
  const jobs = await storeAuditJobs().where("observations.status", "in", ["queued", "running"]).limit(30).get();
  return jobs.docs.filter((doc) => ((doc.data() as StoreAuditJobRecord).observations?.leaseUntilMs ?? 0) <= Date.now())
    .slice(0, limit).map((doc) => doc.ref.path);
}

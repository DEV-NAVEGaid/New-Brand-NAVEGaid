import "server-only";
import { promisify } from "node:util";
import { gunzip, gzip } from "node:zlib";
import { deletePrivate, deletePrivatePrefix, getPrivate, putPrivate } from "@/lib/firebase/storage";
import type { NextRequest } from "next/server";
import { checkRows, detailedChecks } from "@/lib/audit/details";
import { toPublicSummary } from "@/lib/audit/score";
import type { AuditReport } from "@/lib/audit/types";
import type { AuditCheckpoint } from "@/lib/audit/runner";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { tokenMatches } from "@/lib/product-optimizer/auth";
import {
  STORE_AUDIT_TOKEN_HEADER,
  type StoreAuditDigest,
  type StoreAuditJobPublic,
  type StoreAuditJobRecord,
} from "./types";

export const STORE_AUDIT_COLLECTION = "store_audit_jobs";
const gzipAsync = promisify(gzip);
const gunzipAsync = promisify(gunzip);

export function storeAuditJobs() {
  return initFirebaseAdmin().collection(STORE_AUDIT_COLLECTION);
}

export function readStoreAuditToken(request: NextRequest): string {
  return request.headers.get(STORE_AUDIT_TOKEN_HEADER) ?? "";
}

/** Same token scheme as the Product Optimizer: only the SHA-256 is stored. */
export async function getAuthorizedAudit(id: string, token: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id) || token.length === 0) return null;
  const ref = storeAuditJobs().doc(id);
  const snapshot = await ref.get();
  if (!snapshot.exists) return null;
  const record = snapshot.data() as StoreAuditJobRecord;
  if (!tokenMatches(token, record.tokenHash)) return null;
  if (toDate(record.expiresAt).getTime() <= Date.now()) return null;
  return { ref, record };
}

/** Firestore returns Timestamps for Date fields; normalise at the edge. */
export function toDate(value: Date | { toDate(): Date } | undefined): Date {
  if (!value) return new Date(0);
  return value instanceof Date ? value : value.toDate();
}

export function reportPath(jobId: string, leaseId?: string) {
  return leaseId ? `store-audit/${jobId}/reports/${leaseId}.json` : `store-audit/${jobId}/report.json`;
}

export function checkpointPath(jobId: string, leaseId: string) {
  return `store-audit/${jobId}/checkpoints/${leaseId}.json`;
}

// Checkpoints (fetched HTML) and reports are text: gzip level 1 stores them ~5x smaller (2026-10-30: 14.6 MB -> 2.8 MB
// in 110 ms), so a save is a fifth of the 1 MB Firestore chunks, each a write against Spark's 20K a day.
async function putJson(path: string, value: unknown) {
  await putPrivate(path, await gzipAsync(JSON.stringify(value), { level: 1 }), "application/gzip");
}

/** Null when missing. Files saved before compression are plain JSON, which never starts with gzip's 1f 8b. */
async function getJson<T>(path: string): Promise<T | null> {
  const bytes = await getPrivate(path);
  if (!bytes) return null;
  return JSON.parse((bytes[0] === 0x1f && bytes[1] === 0x8b ? await gunzipAsync(bytes) : bytes).toString("utf8")) as T;
}

export async function saveCheckpoint(path: string, checkpoint: AuditCheckpoint) {
  await putJson(path, checkpoint);
}

export async function readCheckpoint(path: string): Promise<AuditCheckpoint> {
  const checkpoint = await getJson<AuditCheckpoint>(path);
  if (!checkpoint) throw new Error("Checkpoint not found.");
  return checkpoint;
}

export async function saveReport(path: string, report: AuditReport) {
  await putJson(path, report);
}

export async function readReport(path: string): Promise<AuditReport> {
  const report = await getJson<AuditReport>(path);
  if (!report) throw new Error("Report not found.");
  return report;
}

export async function deleteReport(path: string) {
  await deletePrivate(path);
}

/** Prefix is derived from an internal UUID, never a path supplied by a visitor. */
export async function deleteAuditArtifacts(jobId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(jobId)) throw new Error("Invalid artifact owner");
  await deletePrivatePrefix(`store-audit/${jobId}/`);
}

export function digestOf(report: AuditReport): StoreAuditDigest {
  return {
    score: report.score.value,
    eligible: report.score.eligible,
    severityCounts: report.severityCounts,
    pagesInspected: report.coverage.pagesInspected,
    checksFailed: report.checks.filter((check) => check.status === "fail").length,
  };
}

/**
 * The visitor-facing projection. Redaction happens here, on the server: the
 * free payload is the summary plus check statuses; evidence and fix text are
 * attached only when the job is unlocked.
 */
export async function auditToPublic(id: string, record: StoreAuditJobRecord): Promise<StoreAuditJobPublic> {
  const base: StoreAuditJobPublic = {
    id,
    status: record.status,
    stage: record.stage,
    origin: record.origin,
    pagesInspected: record.pagesInspected,
    pageBudget: record.pageBudget,
    unlocked: record.unlocked,
    deliveryStatus: record.delivery?.status,
    observationsStatus: record.unlocked ? record.observations?.status : undefined,
    observationsError: record.unlocked ? record.observations?.error : undefined,
    error: record.status === "failed" ? record.error : undefined,
  };
  if (record.status !== "complete" || !record.reportPath) return base;

  const report = await readReport(record.unlocked && record.aiReportPath ? record.aiReportPath : record.reportPath);
  const finished = new Date(report.finishedAt);
  return {
    ...base,
    finishedAt: report.finishedAt,
    cacheAgeSeconds: record.cachedFromId ? Math.round((Date.now() - finished.getTime()) / 1000) : undefined,
    summary: toPublicSummary(report),
    checks: checkRows(report),
    details: record.unlocked ? detailedChecks(report, record.locale) : undefined,
    aiFindings: record.unlocked ? report.aiFindings : undefined,
  };
}

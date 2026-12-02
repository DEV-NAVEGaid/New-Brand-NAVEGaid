import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { settleFollower } from "./processor";
import { auditDomainId, STORE_AUDIT_DOMAIN_COLLECTION } from "./admission";
import { deleteAuditArtifacts, storeAuditJobs, toDate } from "./server";
import { STORE_AUDIT_RECORD_RETENTION_MS, STORE_AUDIT_RETENTION_MS, type StoreAuditJobRecord } from "./types";

/** Owner jobs no live invocation holds (lease expired), for the cron to resume. */
export async function stalledPublicAudits(limit = 10): Promise<string[]> {
  const jobs = await storeAuditJobs().where("status", "in", ["queued", "running"]).orderBy("createdAt", "asc").limit(50).get();
  const paths: string[] = [];
  for (const doc of jobs.docs) {
    const record = doc.data() as StoreAuditJobRecord;
    if (record.followsId) {
      await settleFollower(doc.ref, record);
      continue;
    }
    if (record.leaseUntilMs <= Date.now() && paths.push(doc.ref.path) >= limit) break;
  }
  return paths;
}

/**
 * Deletes one audit: report files, its cache reservation, its unlock lead and the record.
 * Artifacts go first, so a storage outage leaves the record for a retry.
 */
export async function deletePublicAudit(id: string, record: StoreAuditJobRecord): Promise<void> {
  const db = initFirebaseAdmin();
  await deleteAuditArtifacts(id);
  // Reservations are keyed without "www." (see admitStoreAudit).
  const domainRef = db.collection(STORE_AUDIT_DOMAIN_COLLECTION).doc(auditDomainId(record.origin.replace("//www.", "//")));
  await db.runTransaction(async (tx) => {
    const domain = (await tx.get(domainRef)).data() as { jobId?: string } | undefined;
    if (domain?.jobId === id) tx.delete(domainRef);
    tx.delete(db.collection("email_submissions").doc(`store_audit_${id}`));
    tx.delete(storeAuditJobs().doc(id));
  });
}

const siteOf = (record: StoreAuditJobRecord) => record.origin.replace("//www.", "//");

/**
 * Which recent audits lose their files today: past retention (by age, so records from before the 3-day
 * retention count too), or a store's older complete scan once a newer one is complete, unless someone
 * unlocked it: the email promised its link until the expiry date. Cached and joined visitors read their
 * owner's report, so they go with it. Exported for tests.
 */
export function auditsToClose(jobs: readonly { id: string; record: StoreAuditJobRecord }[], nowMs: number): string[] {
  const done = jobs.filter(({ record }) => (record.status === "complete" || record.status === "failed") && !record.filesDeletedAt);
  const newest = new Map<string, { id: string; finishedMs: number }>();
  for (const { id, record } of done) {
    if (record.status !== "complete" || record.followsId || record.cachedFromId || !record.reportPath) continue;
    const finishedMs = toDate(record.finishedAt).getTime();
    if ((newest.get(siteOf(record))?.finishedMs ?? -1) < finishedMs) newest.set(siteOf(record), { id, finishedMs });
  }
  const unlocked = new Set(done.filter(({ record }) => record.unlocked).flatMap(({ id, record }) => [id, record.cachedFromId ?? id, record.followsId ?? id]));
  const closing = new Set(done.filter(({ id, record }) => toDate(record.expiresAt).getTime() <= nowMs || (!unlocked.has(id) && (
    nowMs - toDate(record.createdAt).getTime() >= STORE_AUDIT_RETENTION_MS ||
    (!record.followsId && !record.cachedFromId && record.status === "complete" && newest.get(siteOf(record))?.id !== id)))).map(({ id }) => id));
  for (const { id, record } of done) if (closing.has(record.cachedFromId ?? "") || closing.has(record.followsId ?? "")) closing.add(id);
  return [...closing];
}

/** Deletes an audit's files and closes its link; the small record (score, counts) stays for the admin list. */
async function closeAudit(id: string, nowMs: number): Promise<void> {
  await deleteAuditArtifacts(id);
  const ref = storeAuditJobs().doc(id);
  const record = (await ref.get()).data() as StoreAuditJobRecord | undefined;
  if (!record) return;
  await ref.update({
    reportPath: FieldValue.delete(), aiReportPath: FieldValue.delete(), checkpointPath: FieldValue.delete(), filesDeletedAt: new Date(nowMs),
    ...(toDate(record.expiresAt).getTime() > nowMs ? { expiresAt: new Date(nowMs) } : {}),
  });
}

/**
 * Daily retention: report files after 3 days (sooner for a store's older scans), records and leads after 30.
 * Files go before the record changes, so a storage outage is retried the next day.
 */
export async function cleanupPublicAudits(limit = 3000): Promise<number> {
  const db = initFirebaseAdmin();
  const nowMs = Date.now();
  const deadline = nowMs + 200_000; // the cron's 300 s also resumes stalled scans
  // Live audits plus a week of expired ones, in case a daily run was missed: one range on one field, no index.
  const recent = await storeAuditJobs().where("expiresAt", ">", new Date(nowMs - 7 * 86_400_000)).limit(limit).get();
  let deleted = 0;
  for (const id of auditsToClose(recent.docs.map((doc) => ({ id: doc.id, record: doc.data() as StoreAuditJobRecord })), nowMs)) {
    if (Date.now() > deadline) break;
    await closeAudit(id, nowMs);
    deleted += 1;
  }
  const old = await storeAuditJobs().where("createdAt", "<=", new Date(nowMs - STORE_AUDIT_RECORD_RETENTION_MS)).limit(200).get();
  for (const doc of old.docs) {
    if (Date.now() > deadline) break;
    await deletePublicAudit(doc.id, doc.data() as StoreAuditJobRecord);
    deleted += 1;
  }
  for (const collection of ["store_audit_budgets", "store_audit_unlock_limits"]) {
    const stale = await db.collection(collection).where("expiresAt", "<=", new Date()).limit(200).get();
    if (stale.empty) continue;
    const batch = db.batch();
    stale.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
  }
  const expiredLeads = await db.collection("email_submissions").where("source", "==", "store_audit_unlock").where("expiresAt", "<=", new Date()).limit(200).get();
  if (!expiredLeads.empty) {
    const batch = db.batch();
    expiredLeads.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
  }
  return deleted;
}

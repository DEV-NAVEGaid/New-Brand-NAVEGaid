import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { tokenMatches } from "@/lib/product-optimizer/auth";
import { STORE_AUDIT_COLLECTION, toDate } from "./server";
import { STORE_AUDIT_RECORD_RETENTION_MS, type StoreAuditJobRecord } from "./types";

export const AUDIT_CONSENT_VERSION = "sqa-report-2026-10";
export const DELIVERY_LEASE_MS = 5 * 60 * 1000;
const MAX_DELIVERY_ATTEMPTS = 3;

export const unlockBodySchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  deliveryConsent: z.literal(true),
  marketingConsent: z.boolean().default(false),
});

export class AuditUnlockError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

/** Consent, recipient identity and the delivery claim commit together. No token is stored. */
export async function unlockAudit(id: string, token: string, input: z.infer<typeof unlockBodySchema>) {
  const db = initFirebaseAdmin();
  const ref = db.collection(STORE_AUDIT_COLLECTION).doc(id);
  const now = new Date();
  const emailDigest = createHash("sha256").update(input.email).digest("hex");
  const maxPerDay = Number(process.env.STORE_AUDIT_UNLOCK_DAILY_MAX ?? 5);
  if (!Number.isSafeInteger(maxPerDay) || maxPerDay < 1) {
    throw new AuditUnlockError("Report delivery is temporarily unavailable.", 503);
  }
  return db.runTransaction(async (tx) => {
    const snapshot = await tx.get(ref);
    const record = snapshot.data() as StoreAuditJobRecord | undefined;
    if (!record || !tokenMatches(token, record.tokenHash) || toDate(record.expiresAt).getTime() <= now.getTime()) {
      throw new AuditUnlockError("Audit not found.", 404);
    }
    if (record.status !== "complete" || !record.reportPath) {
      throw new AuditUnlockError("The audit is not finished yet.", 409);
    }
    if (record.unlocked && record.emailDigest !== emailDigest) {
      throw new AuditUnlockError("This report has already been unlocked with another email.", 409);
    }
    if (record.unlocked && (record.delivery?.status === "sent" ||
      (record.delivery?.status === "sending" && record.delivery.leaseUntilMs > now.getTime()) ||
      (record.delivery?.attempts ?? 0) >= MAX_DELIVERY_ATTEMPTS)) {
      return { record, send: false, firstUnlock: false };
    }

    if (!record.unlocked) {
      const counter = db.collection("store_audit_unlock_limits").doc(`${now.toISOString().slice(0, 10)}_${emailDigest}`);
      const counterSnapshot = await tx.get(counter);
      const count = counterSnapshot.data()?.count ?? 0;
      if (!Number.isSafeInteger(count) || count < 0 || count >= maxPerDay) {
        throw new AuditUnlockError("This email has reached today's limit of detailed reports.", 429);
      }
      tx.set(counter, { count: count + 1, expiresAt: new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000) });
      tx.set(db.collection("email_submissions").doc(`store_audit_${id}`), {
        email: input.email, emailHash: emailDigest, source: "store_audit_unlock", jobId: id,
        origin: record.origin, locale: record.locale, deliveryConsent: true,
        marketingConsent: input.marketingConsent, consentVersion: AUDIT_CONSENT_VERSION,
        // The lead outlives the report files (3 days) for the admin list.
        consentedAt: now, createdAt: now, status: "unlocked", expiresAt: new Date(toDate(record.createdAt).getTime() + STORE_AUDIT_RECORD_RETENTION_MS),
      });
    }
    const delivery = {
      status: "sending" as const, attempts: (record.delivery?.attempts ?? 0) + 1,
      leaseUntilMs: now.getTime() + DELIVERY_LEASE_MS, lastAttemptAt: now,
    };
    const updated: StoreAuditJobRecord = {
      ...record, unlocked: true, emailDigest, delivery, updatedAt: now,
      consentVersion: record.consentVersion ?? AUDIT_CONSENT_VERSION,
      consentedAt: record.consentedAt ?? now,
      marketingConsent: record.marketingConsent ?? input.marketingConsent,
    };
    tx.update(ref, {
      unlocked: true, emailDigest, delivery, updatedAt: now,
      consentVersion: updated.consentVersion, consentedAt: updated.consentedAt,
      marketingConsent: updated.marketingConsent,
    });
    // Retries resend the report; only the first unlock is a new lead for sales.
    return { record: updated, send: true, firstUnlock: !record.unlocked };
  });
}

/** A late completion cannot overwrite a newer delivery attempt. */
export async function finishAuditDelivery(id: string, attempt: number, sent: boolean) {
  const db = initFirebaseAdmin();
  const ref = db.collection(STORE_AUDIT_COLLECTION).doc(id);
  await db.runTransaction(async (tx) => {
    const snapshot = await tx.get(ref);
    const record = snapshot.data() as StoreAuditJobRecord | undefined;
    if (!record?.delivery || record.delivery.attempts !== attempt || record.delivery.status !== "sending") return;
    const now = new Date();
    tx.update(ref, {
      delivery: {
        ...record.delivery, status: sent ? "sent" : "failed", leaseUntilMs: 0,
        ...(sent ? { sentAt: now } : { error: "Report email could not be delivered. Retry with the same email." }),
      },
      updatedAt: now,
    });
  });
}

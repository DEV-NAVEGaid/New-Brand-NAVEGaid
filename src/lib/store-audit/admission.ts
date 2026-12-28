import "server-only";
import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";
import { ALL_CHECKS } from "@/lib/audit/checks";
import { PUBLIC_BUDGET } from "@/lib/audit/runner";
import { SCORING_PROFILE_NAME } from "@/lib/audit/scoring-profile";
import { blockedAddressReason, validateTarget, type TargetAcceptance } from "@/lib/audit/targets";
import { AUDIT_SCHEMA_VERSION } from "@/lib/audit/types";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { createOptimizerToken, hashOptimizerToken } from "@/lib/product-optimizer/auth";
import { STORE_AUDIT_COLLECTION, toDate } from "./server";
import { STORE_AUDIT_CACHE_MS, STORE_AUDIT_RETENTION_MS, type StoreAuditJobRecord } from "./types";

export const STORE_AUDIT_DOMAIN_COLLECTION = "store_audit_domains";

function limit(name: string, fallback: number): number {
  const value = Number(process.env[name] ?? fallback);
  return Number.isSafeInteger(value) && value > 0 ? value : fallback;
}

export function auditCacheKey(): string {
  return createHash("sha256").update(JSON.stringify({
    schema: AUDIT_SCHEMA_VERSION, profile: SCORING_PROFILE_NAME,
    checks: ALL_CHECKS.map(({ id, ruleVersion }) => [id, ruleVersion]), budget: PUBLIC_BUDGET,
    renderer: process.env.STORE_AUDIT_BROWSER_ENABLED === "1" ? "browser-mobile-desktop" : process.env.PAGESPEED_API_KEY ? "psi-mobile" : "none",
  })).digest("hex");
}

export function auditDomainId(origin: string): string {
  return createHash("sha256").update(origin).digest("hex");
}

export type AdmissionError = "invalid" | "unresolvable" | "burst" | "daily" | "busy" | "unavailable";
export type Admission =
  | { ok: true; id: string; token: string; record: StoreAuditJobRecord; run: boolean }
  /** Rate limits carry the configured limit and when the visitor may retry (epoch ms). */
  | { ok: false; code: AdmissionError; message: string; limit?: number; retryAt?: number };

interface DomainReservation {
  readonly jobId: string;
  readonly cacheKey: string;
  readonly expiresAt: Date;
}

const resolveHost = (hostname: string) => lookup(hostname, { all: true, verbatim: true }).catch(() => []);

/** Some stores only answer at www. (the bare domain has no DNS): audit the store the visitor typed there. */
async function resolveTarget(typed: TargetAcceptance) {
  const addresses = await resolveHost(typed.url.hostname);
  if (addresses.length > 0 || typed.url.hostname.startsWith("www.")) return { target: typed, addresses };
  const www = validateTarget(`${typed.url.protocol}//www.${typed.url.host}`);
  return www.ok ? { target: www, addresses: await resolveHost(www.url.hostname) } : { target: typed, addresses };
}

/** Admission, shared-crawl reservation and work budgets commit together. */
export async function admitStoreAudit(args: {
  readonly domain: string;
  readonly locale: "en" | "de";
  readonly ipHash: string;
}): Promise<Admission> {
  const typed = validateTarget(args.domain);
  if (!typed.ok) return { ok: false, code: "invalid", message: "Enter a public store address like yourstore.com." };
  const { target, addresses } = await resolveTarget(typed);
  if (addresses.length === 0) return { ok: false, code: "unresolvable", message: "We couldn't find that domain. Check the spelling." };
  if (addresses.some(({ address }) => blockedAddressReason(address))) {
    return { ok: false, code: "invalid", message: "This address can't be audited." };
  }

  let db: ReturnType<typeof initFirebaseAdmin>;
  try {
    db = initFirebaseAdmin();
  } catch {
    return { ok: false, code: "unavailable", message: "The scanner is temporarily unavailable. Please try again later." };
  }
  const now = new Date();
  const nowMs = now.getTime();
  const day = now.toISOString().slice(0, 10);
  const cacheKey = auditCacheKey();
  const id = crypto.randomUUID();
  const token = createOptimizerToken();
  // www.x.com and x.com are one store for limits and sharing, so neither spelling gets a second quota.
  const siteKey = target.origin.replace("//www.", "//");
  const domainRef = db.collection(STORE_AUDIT_DOMAIN_COLLECTION).doc(auditDomainId(siteKey));
  const jobRef = db.collection(STORE_AUDIT_COLLECTION).doc(id);
  const counters = [
    { key: `ip:burst:${Math.floor(nowMs / 900_000)}:${args.ipHash}`, max: limit("STORE_AUDIT_BURST_MAX", 3), ttl: 900_000 },
    { key: `ip:day:${day}:${args.ipHash}`, max: limit("STORE_AUDIT_DAILY_MAX", 10), ttl: 86_400_000 },
    { key: `domain:${day}:${siteKey}`, max: limit("STORE_AUDIT_DOMAIN_DAILY_MAX", 3), ttl: 86_400_000 },
    { key: `global:${day}`, max: limit("STORE_AUDIT_GLOBAL_DAILY_MAX", 300), ttl: 86_400_000 },
  ].map((counter) => ({ ...counter, ref: db.collection("store_audit_budgets").doc(auditDomainId(counter.key)) }));

  try {
    return await db.runTransaction(async (tx): Promise<Admission> => {
      const [reservationSnap, ...counterSnaps] = await Promise.all([
        tx.get(domainRef), ...counters.map(({ ref }) => tx.get(ref)),
      ]);
      const reservation = reservationSnap.data() as DomainReservation | undefined;
      const leader = reservation?.jobId
        ? (await tx.get(db.collection(STORE_AUDIT_COLLECTION).doc(reservation.jobId))).data() as StoreAuditJobRecord | undefined
        : undefined;
      const counts = counterSnaps.map((snap) => {
        const data = snap.data() as { count: number; expiresAt: Date } | undefined;
        if (data && (!Number.isSafeInteger(data.count) || data.count < 0)) throw new Error("Invalid admission budget state");
        return data && toDate(data.expiresAt).getTime() > nowMs ? data.count : 0;
      });
      if (counts[0] >= counters[0].max) {
        return { ok: false, code: "burst", message: "Try again in a few minutes.", limit: counters[0].max, retryAt: (Math.floor(nowMs / 900_000) + 1) * 900_000 };
      }
      if (counts[1] >= counters[1].max) {
        return { ok: false, code: "daily", message: "You've reached today's free audit limit.", limit: counters[1].max, retryAt: Date.parse(`${day}T00:00:00Z`) + 86_400_000 };
      }

      const sourceValid = leader && toDate(leader.expiresAt).getTime() > nowMs;
      const fresh = sourceValid && leader.status === "complete" && leader.reportPath &&
        reservation?.cacheKey === cacheKey && nowMs >= toDate(leader.finishedAt).getTime() &&
        nowMs - toDate(leader.finishedAt).getTime() < STORE_AUDIT_CACHE_MS;
      const active = sourceValid && (leader.status === "queued" || leader.status === "running");
      if (active && reservation?.cacheKey !== cacheKey) {
        return { ok: false, code: "busy", message: "An audit of this store is already running. Try again after it finishes." };
      }
      const run = !fresh && !active;
      if (run) {
        if (counts[2] >= counters[2].max || counts[3] >= counters[3].max) {
          return { ok: false, code: "busy", message: "We can't start another audit right now. Please try again later." };
        }
      }

      const base: StoreAuditJobRecord = {
        tokenHash: hashOptimizerToken(token), locale: args.locale, origin: target.origin, ipHash: args.ipHash,
        status: "queued", stage: null, pagesInspected: 0, pageBudget: PUBLIC_BUDGET.maxPages,
        attempts: 0, leaseUntilMs: 0, cacheKey, unlocked: false, createdAt: now, updatedAt: now,
        // A shared artifact never outlives its original owner.
        expiresAt: sourceValid && (fresh || active) ? toDate(leader.expiresAt) : new Date(nowMs + STORE_AUDIT_RETENTION_MS),
      };
      const record: StoreAuditJobRecord = fresh ? {
        ...base, status: "complete", pagesInspected: leader.pagesInspected, reportPath: leader.reportPath,
        digest: leader.digest, finishedAt: toDate(leader.finishedAt), cachedFromId: reservation!.jobId,
      } : active ? { ...base, followsId: reservation!.jobId } : base;

      counters.forEach(({ ref, ttl }, index) => {
        if (index < 2 || run) tx.set(ref, { count: counts[index] + 1, expiresAt: new Date(nowMs + ttl) });
      });
      tx.set(jobRef, record);
      if (run) tx.set(domainRef, { jobId: id, cacheKey, expiresAt: base.expiresAt });
      return { ok: true, id, token, record, run };
    });
  } catch (error) {
    console.error("SQA admission transaction failed", error instanceof Error ? error.name : "UnknownError");
    return { ok: false, code: "unavailable", message: "The scanner is temporarily unavailable. Please try again later." };
  }
}

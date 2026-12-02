// Shared fixed-window rate limiter. Backed by Firestore so counters persist
// across Vercel serverless instances, reusing the Firebase Admin credentials
// already required by the rest of the app. Falls back to a per-instance
// in-memory map only when Firebase Admin is not configured (local dev) or a
// transient Firestore error occurs.

import { createHash } from "crypto";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { Timestamp } from "firebase-admin/firestore";
import { createLogger } from "@/lib/monitoring/logger";

const logger = createLogger({ module: "rate-limit" });

const COLLECTION = "rate_limits";

type Bucket = { count: number; resetAt: number };
const memoryBuckets = new Map<string, Bucket>();

function consumeMemory(
  key: string,
  max: number,
  ttlSec: number,
  amount: number,
): boolean {
  const now = Date.now();
  const bucket = memoryBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    memoryBuckets.set(key, { count: amount, resetAt: now + ttlSec * 1000 });
    return amount <= max;
  }
  if (bucket.count + amount > max) return false;
  bucket.count += amount;
  return true;
}

let warnedMissingConfig = false;

function firebaseConfigured(): boolean {
  const configured = Boolean(
    process.env.FIREBASE_ADMIN_PROJECT_ID &&
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL &&
      process.env.FIREBASE_ADMIN_PRIVATE_KEY,
  );
  if (!configured && process.env.NODE_ENV === "production" && !warnedMissingConfig) {
    warnedMissingConfig = true;
    logger.error(
      "Firebase Admin is NOT configured; rate-limiting falls back to per-instance memory and will not be shared across instances",
    );
  }
  return configured;
}

// Firestore document IDs cannot contain "/" and should stay short/stable, so
// hash the logical key (which may embed an IP/email digest) and keep the
// original alongside it for debugging.
function docId(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

/**
 * Atomically consume `amount` from the `key` bucket. Returns true when the
 * request is within `max` for the current `ttlSec` window, false when it is
 * over budget. Fails open to memory on infrastructure errors so a limiter
 * outage never drops legitimate traffic outright.
 */
export async function consume(
  key: string,
  max: number,
  ttlSec: number,
  amount = 1,
  options: { failClosed?: boolean } = {},
): Promise<boolean> {
  // Spend boundaries (e.g. public crawls) pass failClosed: without durable
  // state in production they refuse rather than admit uncounted work.
  if (!firebaseConfigured()) {
    if (options.failClosed && process.env.NODE_ENV === "production") return false;
    return consumeMemory(key, max, ttlSec, amount);
  }

  try {
    const db = initFirebaseAdmin();
    const ref = db.collection(COLLECTION).doc(docId(key));
    const nowMs = Date.now();

    return await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const data = snap.data() as
        | { count?: number; resetAt?: Timestamp }
        | undefined;
      const resetAtMs = data?.resetAt?.toMillis?.() ?? 0;

      if (!snap.exists || resetAtMs <= nowMs) {
        tx.set(ref, {
          key,
          count: amount,
          resetAt: Timestamp.fromMillis(nowMs + ttlSec * 1000),
        });
        return amount <= max;
      }

      const next = (data?.count ?? 0) + amount;
      // A rejected request neither spends the bucket nor costs a write.
      if (next > max) return false;
      tx.update(ref, { count: next });
      return true;
    });
  } catch (err) {
    logger.warn("Firestore rate-limit check failed, falling back to memory", {
      err: err instanceof Error ? err.message : String(err),
      failClosed: Boolean(options.failClosed),
    });
    if (options.failClosed) return false;
    return consumeMemory(key, max, ttlSec, amount);
  }
}

/**
 * Read how much of the `key` bucket is used without consuming it (0 when the
 * window expired). Used to show visitors their remaining allowance.
 */
export async function peek(key: string): Promise<number> {
  const now = Date.now();
  if (!firebaseConfigured()) {
    const bucket = memoryBuckets.get(key);
    return bucket && bucket.resetAt > now ? bucket.count : 0;
  }
  try {
    const snap = await initFirebaseAdmin().collection(COLLECTION).doc(docId(key)).get();
    const data = snap.data() as { count?: number; resetAt?: Timestamp } | undefined;
    return (data?.resetAt?.toMillis?.() ?? 0) > now ? (data?.count ?? 0) : 0;
  } catch (err) {
    logger.warn("Firestore rate-limit peek failed", {
      err: err instanceof Error ? err.message : String(err),
    });
    return 0;
  }
}

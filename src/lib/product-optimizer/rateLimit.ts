import { consume, peek } from "@/lib/rate-limit/limiter";

// All buckets are keyed by UTC day, so every limit resets at midnight UTC.
const day = () => new Date().toISOString().slice(0, 10);

const env = (name: string, fallback: number) =>
  Number(process.env[name] ?? fallback);

const JOBS_PER_15_MIN = env("PRODUCT_OPTIMIZER_BURST_MAX", 2);
export const JOBS_PER_IP_PER_DAY = env("PRODUCT_OPTIMIZER_JOBS_DAILY_MAX", 3);
const SAMPLE_PRODUCTS_PER_DAY = env("PRODUCT_OPTIMIZER_GLOBAL_DAILY_MAX", 10000);
const UNLOCKS_PER_EMAIL_PER_DAY = env("PRODUCT_OPTIMIZER_UNLOCK_DAILY_MAX", 3);
const UNLOCKED_PRODUCTS_PER_DAY = env("PRODUCT_OPTIMIZER_UNLOCKED_DAILY_MAX", 2000);
// A normal run views results 2-3 times (sample, unlocked, a reload).
const RESULT_VIEWS_PER_JOB_PER_DAY = env("PRODUCT_OPTIMIZER_RESULT_VIEWS_DAILY_MAX", 20);
// Failed ticks only follow a visitor's retry/resume click.
const RETRIES_PER_JOB_PER_DAY = env("PRODUCT_OPTIMIZER_RETRIES_DAILY_MAX", 20);
const EMAILS_PER_DAY = env("PRODUCT_OPTIMIZER_EMAIL_DAILY_MAX", 60);

export type UploadLimitReason = "burst" | "daily" | "global";

export async function checkOptimizerUpload(
  ipHash: string,
  sampleProducts: number,
): Promise<{ allowed: boolean; reason?: UploadLimitReason }> {
  // Sequential, most specific first: a request one bucket rejects must not
  // spend the next, or one IP could drain the shared product budget.
  if (!(await consume(`po:burst:15m:${ipHash}`, JOBS_PER_15_MIN, 15 * 60))) {
    return { allowed: false, reason: "burst" };
  }
  if (!(await consume(`po:ip:day:${day()}:${ipHash}`, JOBS_PER_IP_PER_DAY, 24 * 60 * 60))) {
    return { allowed: false, reason: "daily" };
  }
  if (
    !(await consume(
      `po:products:day:${day()}`,
      SAMPLE_PRODUCTS_PER_DAY,
      24 * 60 * 60,
      sampleProducts,
    ))
  ) {
    return { allowed: false, reason: "daily" };
  }
  return { allowed: true };
}

export async function allowOptimizerUnlock(emailHash: string, unlockedProducts: number) {
  return (
    (await consume(
      `po:email:day:${day()}:${emailHash}`,
      UNLOCKS_PER_EMAIL_PER_DAY,
      24 * 60 * 60,
    )) &&
    (await consume(
      `po:unlocked-products:day:${day()}`,
      UNLOCKED_PRODUCTS_PER_DAY,
      24 * 60 * 60,
      unlockedProducts,
    ))
  );
}

/** Finished-job polls list the whole results subcollection (up to 300 reads each). */
export function allowOptimizerResults(jobId: string) {
  return consume(`po:results:day:${day()}:${jobId}`, RESULT_VIEWS_PER_JOB_PER_DAY, 24 * 60 * 60);
}

/** Ticks on a failed job retry the whole batch (CSV reads, lease writes, a DPO call). */
export function allowOptimizerRetry(jobId: string) {
  return consume(`po:retry:day:${day()}:${jobId}`, RETRIES_PER_JOB_PER_DAY, 24 * 60 * 60);
}

/** Global cap on optimizer Brevo sends; the quota is shared with the contact forms. */
export function allowOptimizerEmail() {
  return consume(`po:emails-sent:day:${day()}`, EMAILS_PER_DAY, 24 * 60 * 60);
}

/** Free runs this visitor has left today (daily IP bucket, resets at midnight UTC). */
export async function optimizerRunsLeft(ipHash: string): Promise<number> {
  return Math.max(0, JOBS_PER_IP_PER_DAY - (await peek(`po:ip:day:${day()}:${ipHash}`)));
}

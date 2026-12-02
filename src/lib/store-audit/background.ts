import "server-only";
import { timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { runShopifyScan } from "@/lib/sqa-shopify/scans";
import { runAuditObservations } from "./observations";
import { runStoreAuditJob } from "./processor";

/**
 * Vercel execution model: no persistent worker. Each unit of work runs as one
 * bounded slice (< maxDuration) after the response is sent. A slice that yields
 * asks a fresh invocation to continue; polls and the cron resume anything a
 * killed invocation left behind once its lease expires.
 */
export type BackgroundKind = "public" | "observation" | "shopify";

const PATHS: Record<BackgroundKind, RegExp> = {
  public: /^store_audit_jobs\/[0-9a-f-]{36}$/i,
  observation: /^store_audit_jobs\/[0-9a-f-]{36}$/i,
  shopify: /^sqa_shopify_tenants\/[a-z0-9][a-z0-9-]*\.myshopify\.com\/scans\/[0-9a-f-]{36}$/i,
};

export const CONTINUE_PATH = "/api/sqa/continue";

export function isBackgroundTarget(kind: unknown, path: unknown): kind is BackgroundKind {
  return typeof kind === "string" && kind in PATHS && typeof path === "string" && PATHS[kind as BackgroundKind].test(path);
}

export function isContinuationAuthorized(header: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || !header) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(header);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

async function runSlice(kind: BackgroundKind, path: string): Promise<boolean> {
  const ref = initFirebaseAdmin().doc(path);
  if (kind === "observation") {
    await runAuditObservations(ref);
    return false;
  }
  const outcome = kind === "public" ? await runStoreAuditJob(ref) : await runShopifyScan(ref);
  return outcome === "yielded";
}

/**
 * Trusted target for continuation calls. Never derived from a request's Host header:
 * the call carries CRON_SECRET. VERCEL_URL is this deployment's own hostname, set by Vercel.
 */
function continuationBase(): string | null {
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  return site && /^https?:\/\//.test(site) ? site : null;
}

/** Hands the next slice to a new invocation so no single function exceeds its duration limit. */
export async function requestContinuation(kind: BackgroundKind, path: string): Promise<void> {
  const secret = process.env.CRON_SECRET;
  const base = continuationBase();
  // ponytail: without CRON_SECRET, client polls and the daily cron still resume work, just slower.
  if (!secret || !base) return;
  const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  const response = await fetch(new URL(CONTINUE_PATH, base), {
    method: "POST",
    headers: {
      authorization: `Bearer ${secret}`,
      "content-type": "application/json",
      ...(bypass ? { "x-vercel-protection-bypass": bypass } : {}),
    },
    body: JSON.stringify({ kind, path }),
    signal: AbortSignal.timeout(15_000),
    // A redirect must never forward the secret elsewhere.
    redirect: "manual",
  });
  if (!response.ok) console.error("SQA continuation was not accepted", { kind, status: response.status });
}

/** Schedules one slice after the current response; never blocks the request. */
export function runInBackground(kind: BackgroundKind, path: string): void {
  if (!isBackgroundTarget(kind, path)) throw new Error("Invalid background target");
  after(async () => {
    try {
      if (await runSlice(kind, path)) await requestContinuation(kind, path);
    } catch (error) {
      console.error("SQA background slice failed", { kind, error: error instanceof Error ? error.name : "UnknownError" });
    }
  });
}

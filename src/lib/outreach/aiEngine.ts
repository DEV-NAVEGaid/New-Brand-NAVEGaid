import { z } from "zod";
import { config } from "./config";
import { sign } from "./siteEngine";
import type { StoreBugs } from "./storeBugs";

/**
 * Contract with the AI readiness engine (the separate ai-readiness-engine project, docs/ai-readiness-engine.md).
 *
 * POST AI_ENGINE_URL/v1/scan  { "id": "derhundling-de", "url": "https://...", "country": "DE", "brand": "...", "hint": "...",
 *                                "bugs": { "pages": 10, "found": [{ "id", "count", "example" }] } | null (storeBugs.ts) }
 *   -> { "id", "status": "done" | "skipped" | "failed", "reason", "report": { "html", "csp", "expires_at" } | null,
 *        "email": a contact address the store's own pages show | null, "lines": [2-3 personal lines], "checks_passed": "8/12",
 *        "score": the report's 0-100 score (checks weighted by impact) | null, "store": whether the site is a store }
 * Synchronous, 30-150 s. The engine keeps nothing: the report is stored here and served on /ai-report/<token>.
 * Signed like the site engine (siteEngine.ts), with AI_ENGINE_SECRET.
 */

// The engine stops scanning at 150 s and answers; this runs in after() of a 300 s route, behind the store bugs (85 s).
const TIMEOUT_MS = 200_000;

const Reply = z.object({
  status: z.enum(["done", "skipped", "failed"]),
  reason: z.string().max(500),
  report: z
    .object({
      html: z.string().min(1).max(900_000), // a Firestore doc holds 1 MiB
      // Served as this site's header: one printable line that starts by denying everything.
      csp: z.string().max(4_000).regex(/^default-src 'none';[ -~]*$/),
      expires_at: z.iso.datetime(),
    })
    .nullable(),
  email: z.string().max(254).nullable(),
  lines: z.array(z.string().max(1_000)).max(5),
  checks_passed: z.string().max(20).nullable(),
  // Optional: engines from before 30 Nov don't send it.
  score: z.number().int().min(0).max(100).nullable().optional(),
  store: z.boolean().optional(), // engines from before 15 Dec don't send it
});
type ScanReply = z.infer<typeof Reply>;

const Features = z.object({ answers: z.boolean(), visibility: z.boolean() });
let features: { at: number; value: Promise<z.infer<typeof Features> | null> } | undefined;

/**
 * Which of the engine's optional keys are set (its GET /health), for the setup list; null when it can't be read or
 * the engine is older than that answer. Kept 10 minutes per instance: the panel reloads its list every few seconds
 * while scanning, and a key added on the engine needs a redeploy there anyway.
 */
export function engineFeatures(): Promise<z.infer<typeof Features> | null> {
  const { url } = config.aiReadiness.engine;
  if (!url) return Promise.resolve(null);
  if (!features || Date.now() - features.at > 600_000) {
    const value = fetch(new URL("health", url.endsWith("/") ? url : `${url}/`), { cache: "no-store", signal: AbortSignal.timeout(3_000) })
      .then((res) => res.json())
      .then((body: unknown) => Features.safeParse(body).data ?? null, () => null);
    features = { at: Date.now(), value };
  }
  return features.value;
}

/** `any_site`: a report for any website, store or not (Single checks, aiCheck.ts). */
export async function requestScan(input: { id: string; url: string; country: string; brand: string; hint: string; any_site?: boolean; bugs?: StoreBugs | null }): Promise<ScanReply> {
  const { url, secret } = config.aiReadiness.engine;
  if (!url || !secret) throw new Error("The AI readiness engine isn't connected: set AI_ENGINE_URL and AI_ENGINE_SECRET");
  const body = JSON.stringify(input);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const res = await fetch(new URL("v1/scan", url.endsWith("/") ? url : `${url}/`), {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Timestamp": timestamp, "X-Signature": sign(timestamp, body, secret) },
    body,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    const reason = await res.json().then((d: { error?: unknown } | null) => d?.error, () => null);
    throw new Error(`The AI readiness engine answered HTTP ${res.status}${typeof reason === "string" ? `: ${reason.slice(0, 300)}` : ""}`);
  }
  const parsed = Reply.safeParse(await res.json().catch(() => null));
  if (!parsed.success || (parsed.data.status === "done" && !parsed.data.report)) {
    throw new Error("The AI readiness engine's answer isn't a scan result");
  }
  return parsed.data;
}

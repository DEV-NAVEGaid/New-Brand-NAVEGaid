import { createHmac, timingSafeEqual } from "node:crypto";
import { config } from "./config";

/**
 * Contract with the site engine (the separate site-engine project).
 *
 * 1. Sync -> POST SITE_ENGINE_URL
 *      { "id": "northgate-physio-leeds", "row": { ...the row's lead columns, snake_case headers } }
 *    Answer 2xx right away and build in the background. An engine that can't keep running (Vercel)
 *    answers { "job": {...} }: the dashboard stores it and, while the build waits, sends it back to
 *    the sibling URL poll (…/build -> …/poll) as { "builds": [{ id, row, job }] }, at most once a
 *    minute. The answer { "jobs": { id: new job | null } } replaces a job; null means delivered.
 * 2. When done -> POST <site>/api/outreach/sites
 *      { "id": "...", "files": { "index.html": "...", "styles.css": "...", "script.js": "..." }, "warnings": [...] }
 *      or { "id": "...", "error": "why it failed" }
 *    within 3 hours (25 when the engine answered with a job), or the dashboard shows the build as failed. A 503 answer means "try again later"
 *    (GitHub or the spreadsheet is down); any other 4xx is final.
 *    A built site's callback also carries "content" (the content JSON), "template" and "site_type": stored apart
 *    (store.ts saveSiteContent) for 5.
 * 3. Revise site -> POST …/revise
 *      { "id": "...", "row": {...}, "files": { the three published files }, "instruction": "the reviewer's change" }
 *    Answer { "job": {...} } (polled like a build) or an error ({ "error": "why" }, shown to the reviewer). Done ->
 *    POST <site>/api/outreach/sites { "id": "...", "edits": [{ "file", "find", "replace" }], "note": "what changed" }
 *    or { "id": "...", "error": "..." }. Each `find` must occur exactly once in its file, after the edits before it.
 * 4. Any callback (site, edits or error) may carry "cost": { "usd": 0.61, "steps": [...], "partial"?: true }, the
 *    engine's estimate of what Claude cost for that build (first site + fix pass) or revision. Stored as the
 *    prospect's buildCost / the revision's cost, and added to its spent; a callback without one adds nothing.
 * 5. Switch template -> POST …/render
 *      { "id", "row", "content", "from": "FURNITURE", "to": "SPORTCLUB" }
 *    Answers at once (no batch) { "files", "content", "template", "site_type", "report": { "missing_ui",
 *    "empty_sections" }, "warnings"?, "cost"? }: the same content in the other template's layout, no rewrite.
 *    POST …/demo { "id", "row", "template" } -> { "files", ... }: the template with its example (dummy) content.
 *    POST …/extract { "id", "row", "html" } -> { "content", "template", "site_type", "cost" }: a site built before
 *    callbacks carried content, read back from its published index.html (a minute or two), so it can switch too.
 *
 * Both directions are signed with SITE_ENGINE_SECRET:
 *   X-Timestamp: unix seconds (rejected when more than 5 minutes off)
 *   X-Signature: sha256=<hex HMAC-SHA256 of `${timestamp}.${rawBody}`>
 */

// The engine queues the build with Claude before it answers (up to 3 tries of 60 s). Giving up sooner would
// leave a paid build nobody asks about. Runs in after() of a 300 s route.
const TIMEOUT_MS = 240_000;
// A poll may deliver a few finished sites (each pushed to GitHub by our callback) before it answers.
const POLL_TIMEOUT_MS = 280_000;
const MAX_AGE_S = 5 * 60;

export function sign(timestamp: string, body: string, secret: string) {
  return `sha256=${createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex")}`;
}

export function verifySignature(body: string, timestamp: string | null, signature: string | null) {
  const secret = config.siteEngine.secret;
  if (!secret || !timestamp || !signature) return false;
  if (!(Math.abs(Date.now() / 1000 - Number(timestamp)) <= MAX_AGE_S)) return false; // NaN fails too
  const expected = Buffer.from(sign(timestamp, body, secret));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** The engine refused the build (or isn't configured), so no callback will come. */
export class SiteEngineError extends Error {}

async function post(path: string, payload: unknown, timeoutMs: number): Promise<unknown> {
  const { url, secret } = config.siteEngine;
  if (!url || !secret) throw new SiteEngineError("Set SITE_ENGINE_URL and SITE_ENGINE_SECRET");
  const body = JSON.stringify(payload);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const res = await fetch(new URL(path, url), {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Timestamp": timestamp, "X-Signature": sign(timestamp, body, secret) },
    body,
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    const reason = await res.json().then((d: { error?: unknown } | null) => d?.error, () => null);
    throw new SiteEngineError(`The site engine answered HTTP ${res.status}${typeof reason === "string" ? `: ${reason.slice(0, 300)}` : ""}`);
  }
  return res.json().catch(() => null); // an engine that runs builds itself may answer without a body
}

const asJob = (v: unknown) => (typeof v === "object" && v !== null && !Array.isArray(v) ? JSON.stringify(v) : null);

/**
 * Asks the site engine to build a site; the result arrives later on POST /api/outreach/sites.
 * Returns the engine's job note (JSON) when it builds through polls, else null.
 */
export async function requestSite(id: string, row: Record<string, string>): Promise<string | null> {
  const data = await post("", { id, row }, TIMEOUT_MS); // "" = SITE_ENGINE_URL itself
  return asJob((data as { job?: unknown } | null)?.job);
}

/** Asks the site engine for a reviewer's change to a published site. Returns its job note, polled like a build's. */
export async function requestRevision(id: string, row: Record<string, string>, files: Record<string, string>, instruction: string) {
  const data = await post("revise", { id, row, files, instruction }, TIMEOUT_MS);
  const job = asJob((data as { job?: unknown } | null)?.job);
  if (!job) throw new SiteEngineError("The site engine's answer has no job");
  return job;
}

/** Per waiting build the engine answered for: its new job note, or null once the site was delivered. */
export async function pollSites(builds: { id: string; row: Record<string, string>; job: string }[]) {
  const payload = { builds: builds.map((b) => ({ id: b.id, row: b.row, job: JSON.parse(b.job) as unknown })) };
  const data = await post("poll", payload, POLL_TIMEOUT_MS);
  const jobs = (data as { jobs?: unknown } | null)?.jobs;
  if (typeof jobs !== "object" || jobs === null) throw new SiteEngineError("The site engine's poll answer has no jobs");
  return new Map(
    Object.entries(jobs).flatMap(([id, job]): [string, string | null][] => {
      const note = asJob(job);
      return job === null || note ? [[id, note]] : []; // anything else isn't a job: ignored
    }),
  );
}

export interface RenderedSite {
  files: Record<string, string>;
  content: Record<string, unknown>;
  template: string;
  siteType: string | null;
  emptySections: string[];
  warnings: string[];
  cost: unknown;
}

const RENDER_TIMEOUT_MS = 90_000; // a render plus, at most, one small label translation

/** The site's content in another template (the engine's POST /render). Throws SiteEngineError with the engine's reason. */
export async function renderTemplate(
  id: string,
  row: Record<string, string>,
  content: Record<string, unknown>,
  from: string,
  to: string,
): Promise<RenderedSite> {
  const data = (await post("render", { id, row, content, from, to }, RENDER_TIMEOUT_MS)) as Record<string, unknown> | null;
  const files = data?.files as Record<string, unknown> | undefined;
  const out = data?.content;
  if (!files || typeof out !== "object" || out === null || !["index.html", "styles.css", "script.js"].every((f) => typeof files[f] === "string")) {
    throw new SiteEngineError("The site engine's answer has no site");
  }
  const report = (data?.report ?? {}) as { empty_sections?: unknown };
  const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  return {
    files: files as Record<string, string>,
    content: out as Record<string, unknown>,
    template: typeof data?.template === "string" ? data.template : to,
    siteType: typeof data?.site_type === "string" ? data.site_type : null,
    emptySections: strings(report.empty_sections),
    warnings: strings(data?.warnings),
    cost: data?.cost,
  };
}

/** The template with its example (dummy) content and this lead's facts, to look at before switching. */
export async function renderDemo(id: string, row: Record<string, string>, template: string) {
  const data = (await post("demo", { id, row, template }, RENDER_TIMEOUT_MS)) as Record<string, unknown> | null;
  const files = data?.files as Record<string, unknown> | undefined;
  if (!files || !["index.html", "styles.css", "script.js"].every((f) => typeof files[f] === "string")) {
    throw new SiteEngineError("The site engine's answer has no site");
  }
  return files as Record<string, string>;
}

const EXTRACT_TIMEOUT_MS = 280_000; // the fix model writes the whole content JSON back: a minute or two

/** The content JSON of a site built before callbacks carried it, read back from its published index.html. */
export async function extractContent(id: string, row: Record<string, string>, html: string) {
  const data = (await post("extract", { id, row, html }, EXTRACT_TIMEOUT_MS)) as Record<string, unknown> | null;
  const content = data?.content;
  if (typeof content !== "object" || content === null || Array.isArray(content) || typeof data?.template !== "string") {
    throw new SiteEngineError("The site engine's answer has no content");
  }
  return {
    content: content as Record<string, unknown>,
    template: data.template,
    siteType: typeof data.site_type === "string" ? data.site_type : null,
    cost: data.cost,
  };
}

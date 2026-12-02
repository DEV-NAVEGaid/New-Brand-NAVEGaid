import type { FieldMetrics, RenderEvidence, ScreenshotReference, SourceLocation } from "./types";

/**
 * PageSpeed Insights adapter: one Lighthouse run per URL (plus a console-only
 * fallback when that run is slow or fails), mapped onto the core's
 * `RenderEvidence`. PSI runs a real headless Chrome, so its
 * `errors-in-console` audit is the rendered-page console.
 *
 * Only audit ids verified against Lighthouse's reference result are read
 * (plan §3). Anything absent is recorded in `auditsMissing`, never guessed.
 */

const ENDPOINT = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";
const READ_AUDITS = [
  "errors-in-console",
  "network-requests",
  "largest-contentful-paint",
  "cumulative-layout-shift",
  "total-blocking-time",
  "render-blocking-resources",
  "render-blocking-insight",
  "uses-optimized-images",
  "uses-webp-images",
  "target-size",
  "font-size",
] as const;

interface LighthouseAudit {
  readonly numericValue?: number;
  readonly score?: number | null;
  readonly scoreDisplayMode?: string;
  readonly details?: { readonly items?: readonly Record<string, unknown>[]; readonly data?: string };
}

interface FieldData {
  readonly id?: string;
  readonly metrics?: Readonly<Record<string, { readonly percentile?: number }>>;
}

interface PsiResponse {
  readonly lighthouseResult?: {
    readonly lighthouseVersion?: string;
    readonly audits?: Record<string, LighthouseAudit | undefined>;
    readonly requestedUrl?: string;
    readonly finalDisplayedUrl?: string;
    readonly mainDocumentUrl?: string;
    readonly finalUrl?: string;
    readonly runtimeError?: { readonly message?: string };
  };
  readonly loadingExperience?: FieldData;
  readonly originLoadingExperience?: FieldData;
  readonly error?: { readonly message?: string };
}

const text = (value: unknown) => (typeof value === "string" ? value : "");
const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : undefined);

function sourceLocation(value: unknown): SourceLocation | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  const url = text(record.url);
  if (!url) return undefined;
  return { url, line: num(record.line), column: num(record.column) };
}

/** Pure mapping, exported for tests. */
export function mapPsiResponse(
  url: string,
  strategy: "mobile" | "desktop",
  payload: PsiResponse,
  fetchedAt: string,
): RenderEvidence | null {
  const result = payload.lighthouseResult;
  if (!result?.audits || result.runtimeError) return null;
  const audits = result.audits;
  const items = (id: string) => audits[id]?.details?.items ?? [];
  const usable = (id: string) => audits[id] !== undefined && audits[id]?.scoreDisplayMode !== "error";
  // Google publishes real-visitor data per page only for busy pages; otherwise the store's (origin) data
  // stands in, under the origin's own address so it is never mistaken for the page's.
  const origin = new URL(url).origin;
  const field = payload.loadingExperience?.id === url ? payload.loadingExperience
    : payload.originLoadingExperience?.id?.replace(/\/$/, "") === origin ? payload.originLoadingExperience : undefined;
  const fieldMetrics: FieldMetrics | undefined = field?.id && field.metrics ? {
    url: field === payload.loadingExperience ? url : origin,
    lcpMs: num(field.metrics.LARGEST_CONTENTFUL_PAINT_MS?.percentile),
    inpMs: num(field.metrics.INTERACTION_TO_NEXT_PAINT?.percentile),
    cls: num(field.metrics.CUMULATIVE_LAYOUT_SHIFT_SCORE?.percentile) === undefined ? undefined : field.metrics.CUMULATIVE_LAYOUT_SHIFT_SCORE!.percentile! / 100,
  } : undefined;

  return {
    // The document Lighthouse loaded after redirects, not the address bar: themes rewrite it
    // client-side (2026-10-29 snocks.com product page → "?quantity=1"), which dropped valid runs.
    url: result.mainDocumentUrl ?? result.finalUrl ?? result.finalDisplayedUrl ?? url,
    requestedUrl: result.requestedUrl ?? url,
    strategy,
    lighthouseVersion: result.lighthouseVersion ?? "unknown",
    fetchedAt,
    consoleErrors: items("errors-in-console").slice(0, 200).map((item) => ({
      source: text(item.source) || "console",
      description: text(item.description),
      sourceLocation: sourceLocation(item.sourceLocation),
    })),
    networkRequests: items("network-requests").slice(0, 500).map((item) => ({
      url: text(item.url),
      statusCode: num(item.statusCode) ?? 0,
      mimeType: text(item.mimeType),
      resourceType: text(item.resourceType),
      transferSize: num(item.transferSize) ?? 0,
    })),
    labs: {
      lcpMs: num(audits["largest-contentful-paint"]?.numericValue),
      cls: num(audits["cumulative-layout-shift"]?.numericValue),
      tbtMs: num(audits["total-blocking-time"]?.numericValue),
    },
    auditsPresent: READ_AUDITS.filter(usable),
    auditsMissing: READ_AUDITS.filter((id) => !usable(id)),
    auditDetails: Object.fromEntries(READ_AUDITS.filter(usable).map((id) => [id, {
      numericValue: audits[id]?.numericValue,
      score: audits[id]?.score,
      scoreDisplayMode: audits[id]?.scoreDisplayMode,
      items: items(id).slice(0, 200),
    }])),
    fieldMetrics,
  };
}

/** Lighthouse's above-the-fold capture of the rendered page; null unless it is a JPEG within budget. */
export function psiScreenshot(payload: PsiResponse): Buffer | null {
  const data = payload.lighthouseResult?.audits?.["final-screenshot"]?.details?.data ?? "";
  const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(data);
  if (!match) return null;
  const bytes = Buffer.from(match[1], "base64");
  return bytes.length > 0 && bytes.length <= 1_000_000 ? bytes : null;
}

export function createPsiRenderer(args: {
  readonly apiKey: string;
  readonly strategy?: "mobile" | "desktop";
  readonly timeoutMs?: number;
  readonly now: () => Date;
  readonly fetchImpl?: typeof fetch;
  /** Stores the page screenshot privately and returns its reference (optional AI review input). */
  readonly screenshotSink?: (bytes: Buffer, url: string) => Promise<string>;
}): (url: string) => Promise<RenderEvidence | null> {
  const strategy = args.strategy ?? "mobile";
  const fetchImpl = args.fetchImpl ?? fetch;
  const request = async (url: string, categories: readonly string[], deadline: number, retry: boolean, cancel?: AbortSignal): Promise<PsiResponse> => {
    const query = new URLSearchParams({ url, strategy, key: args.apiKey });
    for (const category of categories) query.append("category", category);
    for (let attempt = 1; ; attempt += 1) {
      const timeout = AbortSignal.timeout(Math.max(1, deadline - Date.now()));
      const response = await fetchImpl(`${ENDPOINT}?${query}`, {
        signal: cancel ? AbortSignal.any([timeout, cancel]) : timeout,
      });
      const reader = response.body?.getReader();
      const chunks: Uint8Array[] = [];
      let bytes = 0;
      try {
        if (reader) {
          while (true) {
            const chunk = await reader.read();
            if (chunk.done) break;
            bytes += chunk.value.byteLength;
            if (bytes > 4 * 1024 * 1024) throw new Error("PSI response exceeded the evidence byte budget");
            chunks.push(chunk.value);
          }
        }
      } finally { await reader?.cancel(); }
      const payload = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}") as PsiResponse;
      if (response.ok) return payload;
      // A failed Lighthouse run answers 5xx: the full run retries once, after a jittered pause (Google's
      // retry guidance), when the deadline still fits another run. 4xx (quota, bad URL) is never repeated,
      // so a page costs at most three requests: full, its retry, and the console-only fallback.
      if (!retry || response.status < 500 || attempt > 1 || deadline - Date.now() < 30_000) {
        throw Object.assign(new Error(payload.error?.message ?? `PSI returned ${response.status}`), { status: response.status });
      }
      await new Promise((resolve) => setTimeout(resolve, 2_000 + Math.random() * 1_000));
    }
  };
  return async (url) => {
    // A full run takes 20-120 s and heavy Shopify pages sometimes fail on Google's side
    // (2026-10-29: snocks.com 105 s "page loaded too slowly", 500 after 121 s; allbirds.com
    // timed out under load). The console audit behind the required console check needs only
    // best-practices (25-70 s), so that run starts alongside and covers a full run that fails.
    const deadline = Date.now() + (args.timeoutMs ?? 150_000);
    const cancelConsole = new AbortController();
    const consoleOnly = request(url, ["best-practices"], deadline, false, cancelConsole.signal);
    consoleOnly.catch(() => undefined); // awaited only when the full run fails
    let payload: PsiResponse | undefined;
    try {
      payload = await request(url, ["performance", "best-practices", "accessibility", "seo"], deadline, true);
    } catch (error) {
      const status = error instanceof Error ? (error as Error & { status?: number }).status : undefined;
      // PageSpeed refused the request itself (bad URL, quota): the smaller run is refused too.
      if (status !== undefined && status < 500) {
        cancelConsole.abort();
        throw error;
      }
    }
    // A full run that failed or answered without usable audits falls back to the console-only run.
    let evidence = payload && mapPsiResponse(url, strategy, payload, args.now().toISOString());
    if (evidence) {
      cancelConsole.abort();
    } else {
      payload = await consoleOnly;
      evidence = mapPsiResponse(url, strategy, payload, args.now().toISOString());
    }
    const image = payload && evidence && args.screenshotSink ? psiScreenshot(payload) : null;
    if (!evidence || !image) return evidence;
    // ponytail: a failed upload only loses the optional AI input, never the render evidence.
    const ref = await args.screenshotSink!(image, evidence.url).catch(() => null);
    const screenshot: ScreenshotReference | null = ref ? { url: evidence.url, strategy, observedAt: evidence.fetchedAt, ref } : null;
    return screenshot ? { ...evidence, screenshots: [screenshot] } : evidence;
  };
}

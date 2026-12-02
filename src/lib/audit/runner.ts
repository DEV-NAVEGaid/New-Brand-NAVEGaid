import { createHash } from "node:crypto";
import { ALL_CHECKS } from "./checks";
import { REQUIRED_TEMPLATES } from "./checks/templates";
import { crawlSite } from "./crawl";
import { collectStorefrontProducts, detectPlatform } from "./storefront";
import { visibleText } from "./html";
import { collectEvidence, isPartialRun } from "./evidence";
import { AuditCheckpointError, isAuditInterruption } from "./interruption";
import { runChecks, selectChecks, type CheckSelection } from "./registry";
import { computePublicCounts, computeScore, countSeverities } from "./score";
import { validateTarget } from "./targets";
import { AUDIT_SCHEMA_VERSION, type AuditBudget, type AuditCapabilities, type AuditContext, type AuditReport, type FetchResponse, type FieldMetrics, type HttpFetcher, type PageKind, type RenderEvidence, type ThemeFileEvidence, type ContentRules } from "./types";

export type AuditStage = "crawl" | "probe" | "render" | "score";
export interface AuditProgress {
  readonly stage: AuditStage;
  readonly pagesInspected: number;
  readonly pageBudget: number;
}
export const PUBLIC_BUDGET: AuditBudget = {
  maxPages: 40, maxPsiRuns: 4, maxDepth: 3, maxLinkProbes: 240, probeConcurrency: 4,
  maxTotalBytes: 32 * 1024 * 1024, maxDurationMs: 240_000, maxSitemaps: 12, maxSitemapUrls: 5000,
};
export const PUBLIC_SELECTION: CheckSelection = { tags: ["public"], findingClass: "verified" };

type ProbeResponse = Awaited<ReturnType<HttpFetcher["probe"]>>;
/** Private durable evidence. Never return this checkpoint through public APIs. */
export interface AuditCheckpoint {
  readonly version: 1;
  readonly auditId: string;
  readonly target: string;
  readonly configuration: string;
  readonly startedAt: string;
  readonly stage: AuditStage;
  readonly fetches: readonly { readonly url: string; readonly maxBytes: number; readonly response?: FetchResponse; readonly error?: string }[];
  readonly probes: readonly { readonly url: string; readonly method: "GET" | "HEAD"; readonly result?: ProbeResponse; readonly error?: string }[];
  readonly renders: readonly { readonly url: string; readonly evidence: RenderEvidence | null; readonly error?: string }[];
  readonly fields: readonly { readonly url: string; readonly metrics: FieldMetrics | null; readonly error?: string }[];
}
export interface RunAuditInput {
  readonly auditId: string;
  readonly target: string;
  readonly capabilities: AuditCapabilities;
  readonly userAgent: string;
  readonly budget?: AuditBudget;
  readonly selection?: CheckSelection;
  readonly includeExternalLinks?: boolean;
  readonly seeds?: readonly string[];
  readonly inventoryComplete?: boolean;
  readonly themeFiles?: readonly ThemeFileEvidence[];
  readonly themeFilesComplete?: boolean;
  readonly contentRules?: ContentRules;
  readonly checkpoint?: AuditCheckpoint;
  readonly onCheckpoint?: (checkpoint: AuditCheckpoint) => void | Promise<void>;
  readonly onProgress?: (progress: AuditProgress) => void | Promise<void>;
}

/** Stores redirect www <-> apex; crawl the origin that actually serves the store. Never follow a redirect to another site (scope and per-domain limits are keyed to the requested one). */
async function resolveEntry(fetcher: HttpFetcher, requested: URL): Promise<{ target: string; origin: string }> {
  const same = { target: requested.toString(), origin: requested.origin };
  try {
    const { finalUrl } = await fetcher.probe(requested.toString(), "HEAD");
    if (!finalUrl) return same;
    const final = new URL(finalUrl);
    const bare = (host: string) => host.replace(/^www\./, "");
    const moved = final.protocol === "https:" && final.origin !== requested.origin && bare(final.hostname) === bare(requested.hostname);
    if (moved) return { target: `${final.origin}/`, origin: final.origin };
    // The bare domain sends visitors to another host (gymshark.com → us.checkout.gymshark.com) while
    // www.<domain> serves the store itself: audit that, it is what a visitor typing the domain means.
    if (final.origin === requested.origin || requested.hostname.startsWith("www.")) return same;
    const www = new URL(`https://www.${requested.hostname}/`);
    const { finalUrl: wwwFinal, status } = await fetcher.probe(www.toString(), "HEAD");
    return status === 200 && (!wwwFinal || new URL(wwwFinal).origin === www.origin) ? { target: www.toString(), origin: www.origin } : same;
  } catch (error) {
    if (isAuditInterruption(error)) throw error;
    return same;
  }
}

export async function runAudit(input: RunAuditInput): Promise<AuditReport> {
  const validation = validateTarget(input.target);
  if (!validation.ok) throw new Error(`invalid target: ${validation.reason}`);
  const budget = input.budget ?? PUBLIC_BUDGET;
  if (![budget.maxPages, budget.maxPsiRuns, budget.maxDepth, budget.maxLinkProbes, budget.probeConcurrency].every(Number.isSafeInteger) || budget.maxPages < 1 || budget.maxPsiRuns < 0 || budget.maxDepth < 0 || budget.maxLinkProbes < 0 || budget.probeConcurrency < 1 || budget.probeConcurrency > 8) {
    throw new Error("invalid audit budget");
  }
  const configuration = createHash("sha256").update(JSON.stringify({ budget, selection: input.selection ?? PUBLIC_SELECTION, userAgent: input.userAgent, seeds: input.seeds ?? [], inventoryComplete: input.inventoryComplete ?? false, includeExternalLinks: input.includeExternalLinks ?? true, themeFiles: input.themeFiles ?? [], themeFilesComplete: input.themeFilesComplete ?? false, contentRules: input.contentRules ?? {} })).digest("hex");
  const saved = input.checkpoint;
  if (saved && (saved.version !== 1 || saved.auditId !== input.auditId || saved.target !== validation.url.toString() || saved.configuration !== configuration)) {
    throw new Error("checkpoint does not belong to this audit configuration");
  }
  const startedAt = saved?.startedAt ?? input.capabilities.now().toISOString();
  let stage: AuditStage = saved?.stage ?? "crawl";
  const fetches = [...(saved?.fetches ?? [])];
  const probes = [...(saved?.probes ?? [])];
  const renders = [...(saved?.renders ?? [])];
  const fields = [...(saved?.fields ?? [])];
  let downloadedBytes = fetches.reduce((sum, entry) => sum + (entry.response?.bytes ?? 0), 0);
  const totalByteLimit = budget.maxTotalBytes ?? 32 * 1024 * 1024;
  // The crawl leaves room for what follows it: outbound hosts' robots.txt files. Without them every
  // outbound link on a store with heavy pages counted as blocked and the check could never run.
  const crawlByteLimit = totalByteLimit - Math.min(2 * 1024 * 1024, totalByteLimit / 16);
  if (downloadedBytes > totalByteLimit) throw new Error("checkpoint exceeds the download budget");
  const inflight = new Map<string, Promise<RenderEvidence | null>>();
  let saveQueue: Promise<void> = Promise.resolve();
  const persist = async () => {
    if (!input.onCheckpoint) return;
    const snapshot: AuditCheckpoint = { version: 1, auditId: input.auditId, target: validation.url.toString(), configuration, startedAt, stage, fetches: [...fetches], probes: [...probes], renders: [...renders], fields: [...fields] };
    saveQueue = saveQueue.then(async () => {
      try { await input.onCheckpoint!(snapshot); } catch (error) {
        if (isAuditInterruption(error)) throw error;
        throw new AuditCheckpointError(error);
      }
    });
    await saveQueue;
  };
  const assertPolicy = async (urls: readonly string[], isAllowed?: (url: string) => boolean | Promise<boolean>) => {
    if (isAllowed) for (const url of urls) if (!(await isAllowed(url))) throw new Error("robots or scope policy blocked cached request");
  };
  const capabilities: AuditCapabilities = {
    ...input.capabilities,
    fetcher: {
      async fetchText(url, options) {
        const maxBytes = options?.maxBytes ?? 512 * 1024;
        const cached = fetches.find((entry) => entry.url === url && entry.maxBytes === maxBytes);
        if (cached) {
          await assertPolicy([url, ...(cached.response?.redirectChain ?? []), ...(cached.response ? [cached.response.url] : [])], options?.isAllowed);
          if (cached.response) return cached.response;
          throw new Error(cached.error ?? "cached fetch failed");
        }
        let response: FetchResponse;
        const byteLimit = stage === "crawl" ? crawlByteLimit : totalByteLimit;
        const cap = Math.min(maxBytes, byteLimit - downloadedBytes);
        try {
          if (downloadedBytes >= byteLimit) throw new Error("total download budget reached");
          response = await input.capabilities.fetcher.fetchText(url, { ...options, maxBytes: cap });
          if (response.bytes > maxBytes || downloadedBytes + response.bytes > byteLimit) throw new Error("response exceeded the total download budget");
          response = { ...response, fetchedAt: response.fetchedAt ?? input.capabilities.now().toISOString() };
          downloadedBytes += response.bytes;
        } catch (error) {
          if (isAuditInterruption(error)) throw error;
          // A response cut off at its cap was still streamed, and the fetcher counts those bytes against its
          // own total. Count them here too, or the crawl spends bytes the fetcher no longer has.
          if (error instanceof Error && /exceeded (the total download|byte) budget/.test(error.message)) downloadedBytes += cap;
          fetches.push({ url, maxBytes, error: error instanceof Error ? error.message : "fetch failed" });
          await persist();
          throw error;
        }
        fetches.push({ url, maxBytes, response });
        await persist();
        return response;
      },
      async probe(url, method, options) {
        const cached = probes.find((entry) => entry.url === url && entry.method === method);
        if (cached) {
          await assertPolicy([url, ...(cached.result?.redirectChain ?? []), ...(cached.result?.finalUrl ? [cached.result.finalUrl] : [])], options?.isAllowed);
          if (cached.result) return cached.result;
          throw new Error(cached.error ?? "cached probe failed");
        }
        let result: ProbeResponse;
        try { result = await input.capabilities.fetcher.probe(url, method, options); } catch (error) {
          if (isAuditInterruption(error)) throw error;
          probes.push({ url, method, error: error instanceof Error ? error.message : "probe failed" });
          await persist();
          throw error;
        }
        probes.push({ url, method, result });
        await persist();
        return result;
      },
    },
    renderEvidence: input.capabilities.renderEvidence ? (url) => {
      // A render started during the crawl is awaited by the render stage, never requested twice.
      const running = inflight.get(url);
      if (running) return running;
      const render = (async () => {
        // A page gets two runs in all, across worker slices: the render stage retries a failed or console-only
        // one. A full run answers for the page, else the latest console-only one, else the last failure.
        const best = () => {
          const runs = renders.filter((entry) => entry.url === url);
          const answer = runs.find((entry) => entry.evidence && !isPartialRun(entry.evidence)) ?? runs.findLast((entry) => entry.evidence);
          if (answer) return answer.evidence;
          if (runs.at(-1)?.error) throw new Error(runs.at(-1)!.error);
          return null;
        };
        const runs = renders.filter((entry) => entry.url === url);
        if (runs.length >= 2 || runs.some((entry) => entry.evidence && !isPartialRun(entry.evidence))) return best();
        try { renders.push({ url, evidence: await input.capabilities.renderEvidence!(url) }); } catch (error) {
          if (isAuditInterruption(error)) throw error;
          renders.push({ url, evidence: null, error: error instanceof Error ? error.message : "render failed" });
        }
        await persist();
        return best();
      })();
      inflight.set(url, render);
      // A failed or console-only run leaves the slot free for the retry; a full one stays cached.
      render.then((evidence) => { if (!evidence || isPartialRun(evidence)) inflight.delete(url); }, () => inflight.delete(url));
      return render;
    } : undefined,
    fieldMetrics: input.capabilities.fieldMetrics ? async (url) => {
      const cached = fields.find((entry) => entry.url === url);
      if (cached) { if (cached.error) throw new Error(cached.error); return cached.metrics; }
      let metrics: FieldMetrics | null;
      try { metrics = await input.capabilities.fieldMetrics!(url); } catch (error) {
        if (isAuditInterruption(error)) throw error;
        fields.push({ url, metrics: null, error: error instanceof Error ? error.message : "field metrics failed" });
        await persist();
        throw error;
      }
      fields.push({ url, metrics });
      await persist();
      return metrics;
    } : undefined,
  };
  let pagesInspected = 0;
  const stageOrder: readonly AuditStage[] = ["crawl", "probe", "render", "score"];
  const resumedAt = stageOrder.indexOf(stage);
  const reportProgress = async (nextStage: AuditStage) => {
    // A resumed run replays earlier stages from its checkpoint; the visitor's steps never move backwards.
    if (stageOrder.indexOf(nextStage) < resumedAt) return;
    stage = nextStage;
    await input.onProgress?.({ stage, pagesInspected, pageBudget: budget.maxPages });
  };
  await reportProgress("crawl");
  const entry = await resolveEntry(capabilities.fetcher, validation.url);
  const prewarmed = new Set<PageKind>();
  const crawl = await crawlSite({
    target: entry.target, origin: entry.origin, fetcher: capabilities.fetcher, budget, userAgent: input.userAgent, now: capabilities.now, seeds: input.seeds,
    onPage: async (inspected, _pageBudget, page) => {
      pagesInspected = inspected;
      // PageSpeed needs 20-120 s a page and sometimes fails under load (2026-10-29 allbirds.com ran past
      // its deadline). The first page of each required template is the one representativePages() picks,
      // so its run starts now, during the crawl, and the render stage awaits it with minutes to spare.
      const { kind, finalUrl } = page.snapshot;
      const order = REQUIRED_TEMPLATES.indexOf(kind);
      if (capabilities.renderEvidence && order >= 0 && order < budget.maxPsiRuns && !prewarmed.has(kind)) {
        prewarmed.add(kind);
        capabilities.renderEvidence(finalUrl).catch(() => undefined); // awaited, with its error, in the render stage
      }
      await reportProgress("crawl");
    },
  });
  await reportProgress("probe");
  // Before the link probes: a handful of requests the product checks need, sent while the store still answers.
  const storefrontProducts = await collectStorefrontProducts({ pages: crawl.pages, fetcher: capabilities.fetcher, robots: crawl.robots, origin: entry.origin, now: capabilities.now });
  const collectionArgs = { pages: crawl.pages, budget, robots: crawl.robots, origin: entry.origin, userAgent: input.userAgent };
  // Renders run on the renderer's infrastructure, not the store, so they overlap the polite link probes.
  const rendering = collectEvidence({ ...collectionArgs, capabilities, budget: { ...budget, maxLinkProbes: 0 }, includeExternalLinks: false });
  rendering.catch(() => undefined); // awaited below; an early probe failure must not leave it unhandled
  const evidence = await collectEvidence({ ...collectionArgs, capabilities: { ...capabilities, renderEvidence: undefined, fieldMetrics: undefined }, includeExternalLinks: input.includeExternalLinks ?? true });
  await reportProgress("render");
  const rendered = await rendering;
  await reportProgress("score");
  const coverage = {
    ...crawl.coverage,
    renderedPages: rendered.renderEvidence.map((entry) => entry.url),
    failedRenderPages: rendered.renderFailures,
    notes: [...crawl.coverage.notes, ...evidence.notes.filter((note) => !note.startsWith("no renderer") && !note.startsWith("render evidence")), ...rendered.notes.filter((note) => !note.startsWith("probe budget"))],
  };
  const context: AuditContext = {
    target: entry.target, origin: entry.origin, pages: crawl.pages, skipped: crawl.skipped, sitemapUrls: crawl.sitemapUrls,
    linkProbes: evidence.linkProbes, assetProbes: evidence.assetProbes, renderEvidence: rendered.renderEvidence, fieldMetrics: rendered.fieldMetrics,
    renderTargets: rendered.renderTargets, renderFailures: rendered.renderFailures, robots: crawl.robots.outcome, coverage, inventoryComplete: input.inventoryComplete ?? false,
    themeFiles: input.themeFiles, themeFilesComplete: input.themeFilesComplete, contentRules: input.contentRules, storefrontProducts,
    probesTruncated: evidence.probesTruncated, capabilities, budget,
  };
  const definitions = selectChecks(ALL_CHECKS, input.selection ?? PUBLIC_SELECTION);
  // No checkpoint after scoring: a worker yield here would throw away a finished audit and replay it.
  const checks = runChecks(definitions, context);
  const scored = computeScore(checks, definitions);
  // A store's health needs its pages: robots.txt alone once printed 100/100 for a blocked store.
  const score = crawl.pages.length ? scored : { ...scored, value: null, eligible: false, reason: "no storefront pages could be inspected" };
  return {
    schemaVersion: AUDIT_SCHEMA_VERSION, auditId: input.auditId, target: entry.origin, startedAt, finishedAt: capabilities.now().toISOString(), cacheAgeSeconds: null,
    coverage, score, severityCounts: countSeverities(checks), publicCounts: computePublicCounts(checks), checks,
    findings: checks.flatMap((result) => result.class === "verified" ? result.findings : []), aiFindings: [], aiStatus: "not_requested",
    platform: detectPlatform(crawl.pages, storefrontProducts),
    // Renderers without a DOM (PageSpeed) get the fetched page copy, the AI review's text input.
    screenshots: rendered.renderEvidence.flatMap((run) => run.screenshots ?? []).map((shot) => {
      const page = shot.text ? undefined : crawl.pages.find((entry) => entry.snapshot.finalUrl === shot.url || entry.snapshot.url === shot.url);
      return page ? { ...shot, text: visibleText(page.snapshot.html).slice(0, 12_000) } : shot;
    }),
  };
}

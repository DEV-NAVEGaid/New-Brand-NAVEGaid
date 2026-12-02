import type { AssetProbe, AuditBudget, AuditCapabilities, FieldMetrics, LinkProbe, ParsedPage, RenderEvidence } from "./types";
import { loadRobots, type RobotsRules } from "./crawl";
import { HOST_BACKOFF_MESSAGE, POLICY_BLOCKED_MESSAGE } from "./fetcher";
import { classifyPageKind } from "./html";
import { isAuditInterruption } from "./interruption";
import { isReadOnlyAuditUrl } from "./targets";

/** All network evidence is collected before pure check evaluation. */
async function inBatches<T, R>(items: readonly T[], concurrency: number, run: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  let cursor = 0;
  let interrupted = false;
  const workers = await Promise.allSettled(Array.from({ length: Math.max(1, Math.min(concurrency, items.length)) }, async () => {
    while (!interrupted && cursor < items.length) {
      const index = cursor++;
      try { results[index] = await run(items[index]); } catch (error) { interrupted = true; throw error; }
    }
  }));
  const failure = workers.find((worker) => worker.status === "rejected");
  if (failure?.status === "rejected") throw failure.reason;
  return results;
}

/** A PageSpeed run that fell back to the console-only run: no lab or network data, so it is retried like a failed one. */
export const isPartialRun = (evidence: RenderEvidence): boolean => !evidence.browser && !evidence.auditsPresent.includes("largest-contentful-paint");

/** One instance of each template comes before extra pages of the same kind. */
export function representativePages(pages: readonly ParsedPage[], limit: number): ParsedPage[] {
  const priority: Record<string, number> = { home: 0, collection: 1, product: 2, cart: 3, policy: 4, other: 5 };
  const sorted = [...pages].sort((a, b) => priority[a.snapshot.kind] - priority[b.snapshot.kind]);
  const seen = new Set<string>();
  const first: ParsedPage[] = [];
  const rest: ParsedPage[] = [];
  for (const page of sorted) {
    (seen.has(page.snapshot.kind) ? rest : first).push(page);
    seen.add(page.snapshot.kind);
  }
  return [...first, ...rest].slice(0, Math.max(0, limit));
}

export interface CollectedEvidence {
  readonly linkProbes: readonly LinkProbe[];
  readonly assetProbes: readonly AssetProbe[];
  readonly renderEvidence: readonly RenderEvidence[];
  readonly fieldMetrics: readonly FieldMetrics[];
  readonly probesTruncated: boolean;
  readonly notes: readonly string[];
  readonly renderTargets: readonly string[];
  readonly renderFailures: readonly { readonly url: string; readonly reason: string }[];
}

export async function collectEvidence(args: {
  readonly pages: readonly ParsedPage[];
  readonly capabilities: AuditCapabilities;
  readonly budget: AuditBudget;
  readonly includeExternalLinks: boolean;
  readonly robots?: RobotsRules;
  readonly origin?: string;
  readonly userAgent?: string;
}): Promise<CollectedEvidence> {
  const { pages, capabilities, budget } = args;
  const notes: string[] = [];
  // Pages the crawl already fetched answer for themselves: no second request to the store.
  const crawled = new Map<string, LinkProbe>();
  for (const { snapshot } of pages) {
    crawled.set(snapshot.finalUrl, { url: snapshot.finalUrl, status: snapshot.status, redirectChain: [], internal: true });
    crawled.set(snapshot.url, { url: snapshot.url, status: snapshot.status, redirectChain: snapshot.redirectChain, internal: true });
  }
  const knownLinks = new Map<string, LinkProbe>();
  const links = new Map<string, boolean>();
  const assets = new Set<string>();
  for (const page of pages) {
    for (const link of page.links) {
      const known = link.isExternal ? undefined : crawled.get(link.resolved);
      if (known) knownLinks.set(link.resolved, known);
      else if (!link.isExternal || args.includeExternalLinks) links.set(link.resolved, !link.isExternal);
    }
    for (const image of page.images) if (/^https?:\/\//i.test(image.resolvedSrc)) assets.add(image.resolvedSrc);
  }
  const wantedLinks = [...links.entries()];
  const wantedAssets = [...assets];
  const selectedLinks: { url: string; internal: boolean }[] = [];
  const selectedAssets: string[] = [];
  // Share unused capacity rather than losing two-thirds of the budget when one
  // bucket is empty; never exceed the total destination budget.
  let index = 0;
  while (selectedLinks.length + selectedAssets.length < budget.maxLinkProbes && (index < wantedLinks.length || index < wantedAssets.length)) {
    if (index < wantedLinks.length) selectedLinks.push({ url: wantedLinks[index][0], internal: wantedLinks[index][1] });
    if (index < wantedAssets.length && selectedLinks.length + selectedAssets.length < budget.maxLinkProbes) selectedAssets.push(wantedAssets[index]);
    index++;
  }
  const probesTruncated = selectedLinks.length + selectedAssets.length < wantedLinks.length + wantedAssets.length;
  if (probesTruncated) notes.push(`probe budget capped discovery at ${budget.maxLinkProbes} destinations; unprobed destinations remain unknown`);

  const policies = new Map<string, Promise<RobotsRules>>();
  if (args.origin && args.robots) policies.set(args.origin, Promise.resolve(args.robots));
  const isAllowed = async (url: string): Promise<boolean> => {
    let parsed: URL;
    try { parsed = new URL(url); } catch { return false; }
    if (!["https:", "http:"].includes(parsed.protocol)) return false;
    // GET routes that change a cart/account must never be crawled or probed.
    if (!isReadOnlyAuditUrl(url)) return false;
    let policy = policies.get(parsed.origin);
    if (!policy) {
      policy = loadRobots({ origin: parsed.origin, fetcher: capabilities.fetcher, userAgent: args.userAgent ?? "NAVEGaidAuditBot/1.0" });
      policies.set(parsed.origin, policy);
    }
    return (await policy).isAllowed(url);
  };
  // A store that answers 429/430 is not asked again in this audit: the rest of its
  // destinations count as skipped, like robots exclusions. Links and images are
  // tracked apart because Shopify throttles storefront routes, not its /cdn/ files.
  const throttled = { link: new Set<string>(), asset: new Set<string>() };
  const RATE_LIMITED = "store rate-limited the scan";
  const probe = async (url: string, method: "GET" | "HEAD", kind: "link" | "asset") => {
    let host = "";
    try { host = new URL(url).hostname; } catch { /* isAllowed rejects it below */ }
    const rateLimited = { status: null, redirectChain: [], blocked: true, error: RATE_LIMITED };
    const policyBlocked = { status: null, redirectChain: [], blocked: true, error: POLICY_BLOCKED_MESSAGE };
    if (throttled[kind].has(host)) return rateLimited;
    try {
      if (!(await isAllowed(url))) return policyBlocked;
      // Never queue behind a Retry-After: a host that asked us to back off is left alone.
      const result = await capabilities.fetcher.probe(url, method, { isAllowed, waitForBackoff: false });
      if (result.status !== 429 && result.status !== 430) return result;
      throttled[kind].add(host);
      return rateLimited;
    } catch (error) {
      if (isAuditInterruption(error)) throw error;
      if (error instanceof Error && error.message === HOST_BACKOFF_MESSAGE) {
        throttled[kind].add(host);
        return rateLimited;
      }
      // e.g. /account redirecting into a robots-disallowed path: never followed, so skipped.
      if (error instanceof Error && error.message === POLICY_BLOCKED_MESSAGE) return policyBlocked;
      return { status: null, redirectChain: [], error: error instanceof Error ? error.message : "request failed" };
    }
  };
  // Images first: their CDN keeps answering, and a storefront 429 on the links
  // afterwards then costs nothing but the links left unasked.
  const assetProbes: AssetProbe[] = await inBatches(selectedAssets, budget.probeConcurrency, async (url) => ({ url, ...(await probe(url, "HEAD", "asset")) }));
  const linkProbes: LinkProbe[] = [
    ...knownLinks.values(),
    ...await inBatches(selectedLinks, budget.probeConcurrency, async (entry) => ({ ...entry, ...(await probe(entry.url, "HEAD", "link")) })),
  ];
  const limited = [...linkProbes, ...assetProbes].filter((entry) => entry.error === RATE_LIMITED);
  if (limited.length > 0) {
    notes.push(`the store rate-limited the scan; ${limited.length} destinations on ${[...new Set([...throttled.link, ...throttled.asset])].join(", ")} were not checked`);
  }
  // Inconclusive answers, grouped by answer, so a "could not be established" can be explained.
  const inconclusive = new Map<string, number>();
  for (const entry of [...linkProbes, ...assetProbes]) {
    if (entry.blocked || (entry.status !== null && entry.status < 400) || entry.status === 404 || entry.status === 410) continue;
    const reason = entry.status === null ? `no answer (${(entry.error ?? "request failed").slice(0, 60)})` : `HTTP ${entry.status}`;
    inconclusive.set(reason, (inconclusive.get(reason) ?? 0) + 1);
  }
  if (inconclusive.size > 0) {
    notes.push(`inconclusive probe answers: ${[...inconclusive].sort((a, b) => b[1] - a[1]).map(([reason, count]) => `${reason} ×${count}`).join(", ")}`);
  }

  const renderEvidence: RenderEvidence[] = [];
  const fieldMetrics: FieldMetrics[] = [];
  const renderFailures: { url: string; reason: string }[] = [];
  const renderTargets = representativePages(pages, budget.maxPsiRuns).map((page) => page.snapshot.finalUrl);
  if (capabilities.renderEvidence) {
    const render = async (url: string): Promise<{ url: string; evidence: RenderEvidence | null; reason: string }> => {
      try {
        if (!(await isAllowed(url))) return { url, evidence: null, reason: "robots policy blocked rendering" };
        const evidence = await capabilities.renderEvidence!(url);
        // Drawer carts send /cart to a page with the drawer open (2026-10-30 allbirds.com → /?openCartDrawer=true):
        // that is the cart a visitor gets, so the run counts for the cart.
        const drawerCart = evidence !== null && classifyPageKind(url) === "cart" && new URL(evidence.url).origin === new URL(url).origin;
        if (drawerCart) return { url, evidence: { ...evidence, url }, reason: "" };
        if (evidence && evidence.url !== url) return { url, evidence: null, reason: "renderer navigated to a different URL; evidence not attributed to the requested page" };
        return { url, evidence, reason: "renderer returned no usable Lighthouse evidence" };
      } catch (error) {
        if (isAuditInterruption(error)) throw error;
        return { url, evidence: null, reason: error instanceof Error ? error.message : "render request failed" };
      }
    };
    // Renderers are remote (PageSpeed) or queue themselves (browser), so all targets start together.
    const collected = await inBatches(renderTargets, renderTargets.length, render);
    // One failed or console-only run must not leave a template unrendered or unmeasured (2026-10-30 allbirds.com:
    // 2 of 4 runs failed, then 2 of 4 fell back to console only). A page gets two runs (the runner's cap; a run
    // started during the crawl is the first), then the template gets one run on another sampled page of the same
    // kind when there is one: a heavy or broken page tends to fail again.
    const tried = new Set(renderTargets);
    const retries = await inBatches(collected.filter((entry) => (!entry.evidence || isPartialRun(entry.evidence)) && entry.reason !== "robots policy blocked rendering"), renderTargets.length, (failed) => {
      const kind = pages.find((page) => page.snapshot.finalUrl === failed.url)?.snapshot.kind;
      const sibling = pages.find((page) => page.snapshot.kind === kind && !tried.has(page.snapshot.finalUrl))?.snapshot.finalUrl;
      if (sibling) tried.add(sibling);
      return render(sibling ?? failed.url).then((retry) => ({ failed, retry }));
    });
    for (const { failed, retry } of retries) {
      const index = collected.indexOf(failed);
      // A retry replaces the first answer only when it is better: any run beats none, a full run beats a console-only one.
      const better = retry.evidence !== null && (!failed.evidence || !isPartialRun(retry.evidence));
      collected[index] = better ? retry : failed.evidence ? failed : { ...failed, reason: retry.url === failed.url ? `${failed.reason}; retry: ${retry.reason}` : failed.reason };
      renderTargets[index] = collected[index].url;
    }
    for (const entry of collected) {
      if (entry.evidence) {
        const { additionalViews, ...primary } = entry.evidence;
        renderEvidence.push(primary);
        for (const view of additionalViews ?? []) {
          if (view.url !== entry.url || view.additionalViews?.length) {
            renderFailures.push({ url: entry.url, reason: "Additional renderer viewport did not match the requested page or contained nested views" });
            continue;
          }
          renderEvidence.push(view);
        }
        // Store-wide (origin) data arrives with every run; it counts once.
        if (entry.evidence.fieldMetrics && !fieldMetrics.some((metric) => metric.url === entry.evidence!.fieldMetrics!.url)) fieldMetrics.push(entry.evidence.fieldMetrics);
      } else renderFailures.push({ url: entry.url, reason: entry.reason });
    }
  } else {
    notes.push("no renderer configured: console and lab-performance checks are unknown");
    for (const url of renderTargets) renderFailures.push({ url, reason: "no renderer configured" });
  }
  for (const failure of renderFailures) notes.push(`render evidence unavailable for ${failure.url}: ${failure.reason}`);

  if (capabilities.fieldMetrics) {
    const collected = await inBatches(renderTargets.filter((url) => !fieldMetrics.some((metric) => metric.url === url)), 1, async (url) => {
      try { return await capabilities.fieldMetrics!(url); } catch (error) {
        if (isAuditInterruption(error)) throw error;
        notes.push(`field metrics unavailable for ${url}: ${error instanceof Error ? error.message : "request failed"}`);
        return null;
      }
    });
    for (const entry of collected) if (entry) fieldMetrics.push(entry);
  }
  return { linkProbes, assetProbes, renderEvidence, fieldMetrics, probesTruncated, notes, renderTargets, renderFailures };
}

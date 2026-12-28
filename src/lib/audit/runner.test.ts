import { describe, expect, it } from "vitest";
import { ALL_CHECKS } from "./checks";
import { createNodeFetcher } from "./fetcher";
import { hasFixTemplate } from "./fix-templates";
import { mapPsiResponse } from "./psi";
import { runAudit, PUBLIC_BUDGET, type AuditCheckpoint } from "./runner";
import { runChecks, pass } from "./registry";
import { computeScore, toPublicSummary } from "./score";
import { REQUIRED_CHECK_IDS } from "./scoring-profile";
import { parsePageHtml } from "./html";
import type { AuditContext, CheckDefinition, CheckResult, FetchResponse, HttpFetcher, RenderEvidence } from "./types";

const ORIGIN = "https://shop.test";

const HOME = `<!doctype html><html lang="en"><head>
<title>Shop</title><meta name="description" content="A shop">
<link rel="canonical" href="${ORIGIN}/">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="alternate" hreflang="de" href="${ORIGIN}/de">
<script src="http://insecure.test/widget.js"></script>
</head><body><h1>Shop</h1>
<a href="/products/a">A</a><a href="/pages/missing">Gone</a>
<a href="/policies/refund-policy">Refunds</a><a href="mailto:hi@shop.test">Mail</a>
<img src="/img/ok.jpg" alt="ok"><img src="/img/gone.jpg">
</body></html>`;

const PRODUCT = `<!doctype html><html><head><title>A</title>
<link rel="canonical" href="${ORIGIN}/products/a">
<meta name="viewport" content="width=device-width">
<meta property="og:price:amount" content="69.00"><meta property="og:price:currency" content="EUR">
<script type="application/ld+json">{"@type":"Product","name":"A","offers":{"@type":"Offer","price":"89.00","priceCurrency":"EUR"}}</script>
</head><body><h1>A</h1><a href="/">Home</a></body></html>`;

const POLICY = `<!doctype html><html><head><title>Refunds</title><meta name="description" content="Refunds">
<link rel="canonical" href="${ORIGIN}/policies/refund-policy"><meta name="viewport" content="width=device-width">
</head><body><h1>Refunds</h1></body></html>`;

const PAGES: Record<string, { status: number; body: string; type?: string }> = {
  [`${ORIGIN}/robots.txt`]: { status: 200, body: `User-agent: *\nAllow: /\nSitemap: ${ORIGIN}/sitemap.xml`, type: "text/plain" },
  [`${ORIGIN}/sitemap.xml`]: {
    status: 200,
    type: "application/xml",
    body: `<urlset><url><loc>${ORIGIN}/</loc></url><url><loc>${ORIGIN}/products/a</loc></url></urlset>`,
  },
  [`${ORIGIN}/`]: { status: 200, body: HOME },
  [`${ORIGIN}/products/a`]: { status: 200, body: PRODUCT },
  [`${ORIGIN}/policies/refund-policy`]: { status: 200, body: POLICY },
  [`${ORIGIN}/img/ok.jpg`]: { status: 200, body: "" },
};

const fakeFetcher: HttpFetcher = {
  async fetchText(url): Promise<FetchResponse> {
    const page = PAGES[url] ?? { status: 404, body: "not found" };
    return {
      url,
      status: page.status,
      headers: { "content-type": page.type ?? "text/html; charset=utf-8" },
      body: page.body,
      bytes: page.body.length,
      redirectChain: [],
    };
  },
  async probe(url) {
    return { status: PAGES[url]?.status ?? 404, redirectChain: [] };
  },
};

const now = () => new Date("2026-10-05T12:00:00Z");

const cleanRender = async (url: string): Promise<RenderEvidence> => ({
  url,
  strategy: "mobile",
  lighthouseVersion: "13.5.0",
  fetchedAt: now().toISOString(),
  consoleErrors: [],
  networkRequests: [],
  labs: { lcpMs: 1800, cls: 0.02 },
  auditsPresent: ["errors-in-console", "network-requests", "largest-contentful-paint", "cumulative-layout-shift"],
  auditsMissing: [],
});

describe("runAudit on a fixture store", () => {
  it("reports verified failures with evidence and withholds the score without rendered evidence", async () => {
    const report = await runAudit({
      auditId: "t1",
      target: "shop.test",
      capabilities: { fetcher: fakeFetcher, now },
      userAgent: "NAVEGaidAuditBot/1.0",
    });
    const status = (id: string) => report.checks.find((check) => check.checkId === id)?.status;

    expect(report.coverage.pagesInspected).toBe(3);
    expect(status("link.internal.404")).toBe("fail");
    expect(status("asset.image.broken")).toBe("fail");
    expect(status("seo.description.missing")).toBe("fail");
    expect(status("seo.alt.missing")).toBe("fail");
    expect(status("asset.mixed.content")).toBe("fail");
    // No Shopify product record (/products/a.js answers 404) on this fixture: nothing to compare with.
    expect(status("sd.price.mismatch")).toBe("not_applicable");
    expect(status("trust.contact.missing")).toBe("pass");
    expect(status("trust.policy.missing")).toBe("fail");
    expect(report.checks.find((check) => check.checkId === "trust.policy.missing")?.counts.failed).toBe(3);
    // No renderer: console and lab checks are unknown, never passed.
    expect(status("js.console.error")).toBe("unknown");
    expect(status("perf.lcp.lab")).toBe("unknown");
    expect(report.score).toMatchObject({ value: expect.any(Number), eligible: false });
    expect(report.publicCounts.brokenDestinations).toBe(1);

    const broken = report.findings.find((finding) => finding.checkId === "link.internal.404");
    expect(broken?.evidence[0].unit).toBe(`${ORIGIN}/pages/missing`);
    expect(broken?.evidence[0].url).toBe(`${ORIGIN}/`);
  });

  it("prints a score once required evidence exists, and keeps finding keys stable across runs", async () => {
    const completeFetcher: HttpFetcher = {
      ...fakeFetcher,
      async fetchText(url, options) {
        if (url === `${ORIGIN}/collections/all` || url === `${ORIGIN}/cart`) {
          const body = `<html><head><title>${url}</title><link rel="canonical" href="${url}"></head><body><h1>Store</h1></body></html>`;
          return { url, status: 200, headers: { "content-type": "text/html" }, body, bytes: body.length, redirectChain: [] };
        }
        return fakeFetcher.fetchText(url, options);
      },
    };
    const run = () =>
      runAudit({
        auditId: "t2",
        target: "https://shop.test/",
        capabilities: { fetcher: completeFetcher, now, renderEvidence: cleanRender },
        seeds: [`${ORIGIN}/collections/all`, `${ORIGIN}/cart`],
        userAgent: "NAVEGaidAuditBot/1.0",
      });
    const [first, second] = await Promise.all([run(), run()]);
    expect(first.score.eligible).toBe(true);
    expect(first.score.value).toBeGreaterThan(0);
    expect(first.score.value).toBeLessThan(100);
    expect(first.findings.map((f) => f.key)).toEqual(second.findings.map((f) => f.key));
  });

  it("redacts every URL and selector from the free summary", async () => {
    const report = await runAudit({
      auditId: "t3",
      target: "shop.test",
      capabilities: { fetcher: fakeFetcher, now },
      userAgent: "NAVEGaidAuditBot/1.0",
    });
    const json = JSON.stringify(toPublicSummary({ ...report, screenshots: [{ url: `${ORIGIN}/products/a`, strategy: "mobile", observedAt: now().toISOString(), ref: "private-screenshot-reference" }] }));
    expect(json).not.toContain("/pages/missing");
    expect(json).not.toContain("gone.jpg");
    expect(json).not.toContain("insecure.test");
    expect(json).not.toContain("private-screenshot-reference");
  });

  it("refuses to crawl when robots.txt is unreachable", async () => {
    const failing: HttpFetcher = {
      ...fakeFetcher,
      async fetchText(url) {
        if (url.endsWith("/robots.txt")) return { url, status: 503, headers: {}, body: "", bytes: 0, redirectChain: [] };
        return fakeFetcher.fetchText(url);
      },
    };
    const report = await runAudit({ auditId: "t4", target: "shop.test", capabilities: { fetcher: failing, now }, userAgent: "x" });
    expect(report.coverage.pagesInspected).toBe(0);
    expect(report.score.value).toBeNull();
  });

  it("names missing templates, and labels the score partial when console audit output is absent", async () => {
    const report = await runAudit({ auditId: "missing-template", target: ORIGIN, capabilities: { fetcher: fakeFetcher, now, renderEvidence: cleanRender }, userAgent: "x" });
    expect(report.checks.find((entry) => entry.checkId === "js.console.error")?.status).toBe("pass");
    expect(report.checks.find((entry) => entry.checkId === "audit.template.coverage")?.unknownReason).toContain("collection");
    const absentConsole = await runAudit({ auditId: "missing-console", target: ORIGIN, capabilities: { fetcher: fakeFetcher, now, renderEvidence: async (url) => ({ ...await cleanRender(url), auditsPresent: [] }) }, userAgent: "x" });
    expect(absentConsole.checks.find((entry) => entry.checkId === "js.console.error")?.status).toBe("unknown");
    expect(absentConsole.score).toMatchObject({ value: expect.any(Number), eligible: false });
  });

  it("resumes persisted evidence after a worker yield without fetching it twice", async () => {
    const calls = new Map<string, number>();
    const fetcher: HttpFetcher = { ...fakeFetcher, async fetchText(url, options) {
      calls.set(url, (calls.get(url) ?? 0) + 1);
      return fakeFetcher.fetchText(url, options);
    } };
    let checkpoint: AuditCheckpoint | undefined;
    const input = { auditId: "resume", target: ORIGIN, capabilities: { fetcher, now }, userAgent: "x" };
    await expect(runAudit({ ...input, onCheckpoint: (saved) => {
      checkpoint = structuredClone(saved);
      if (saved.fetches.length === 2) throw Object.assign(new Error("worker slice completed"), { name: "AuditYieldError" });
    } })).rejects.toThrow("worker slice completed");
    expect(checkpoint?.fetches).toHaveLength(2);
    const resumed = await runAudit({ ...input, checkpoint, onCheckpoint: (saved) => { checkpoint = structuredClone(saved); } });
    expect(resumed.coverage.pagesInspected).toBe(3);
    expect(calls.get(`${ORIGIN}/robots.txt`)).toBe(1);
    expect(calls.get(`${ORIGIN}/sitemap.xml`)).toBe(1);
    await expect(runAudit({ ...input, checkpoint, userAgent: "different" })).rejects.toThrow("checkpoint does not belong");
  });

  it("never reports an earlier stage after resuming a later one", async () => {
    let checkpoint: AuditCheckpoint | undefined;
    const input = { auditId: "resume-stage", target: ORIGIN, capabilities: { fetcher: fakeFetcher, now, renderEvidence: cleanRender }, userAgent: "x" };
    await expect(runAudit({ ...input, onCheckpoint: (saved) => {
      checkpoint = structuredClone(saved);
      if (saved.stage === "probe") throw Object.assign(new Error("worker slice completed"), { name: "AuditYieldError" });
    } })).rejects.toThrow("worker slice completed");
    expect(checkpoint?.stage).toBe("probe");
    const stages: string[] = [];
    await runAudit({ ...input, checkpoint, onProgress: ({ stage }) => { stages.push(stage); } });
    expect(stages).toEqual(["probe", "render", "score"]);
  });

  it("propagates checkpoint storage failures instead of reporting a partial successful audit", async () => {
    await expect(runAudit({ auditId: "persist-failure", target: ORIGIN, capabilities: { fetcher: fakeFetcher, now }, userAgent: "x", onCheckpoint: () => { throw new Error("storage unavailable"); } })).rejects.toThrow("storage unavailable");
  });

  it("answers only crawled pages when the destination budget is exhausted", async () => {
    const report = await runAudit({ auditId: "zero-probes", target: ORIGIN, capabilities: { fetcher: fakeFetcher, now, renderEvidence: cleanRender }, userAgent: "x", budget: { ...PUBLIC_BUDGET, maxLinkProbes: 0 } });
    // Links to pages the crawl fetched are answered by that fetch; images have no such evidence.
    expect(report.checks.find((entry) => entry.checkId === "link.internal.404")).toMatchObject({ status: "pass", counts: { unresolved: 0 } });
    expect(report.checks.find((entry) => entry.checkId === "asset.image.broken")?.status).toBe("unknown");
    expect(report.score.eligible).toBe(false);
  });

  it("does not fetch state-changing .js routes or redirect destinations", async () => {
    const requested: string[] = [];
    const fetcher = createNodeFetcher({ userAgent: "fixture", minRequestIntervalMs: 0, resolve: async () => ["93.184.216.34"], fetchImpl: async (url) => {
      const value = String(url);
      requested.push(value);
      if (value.endsWith("/robots.txt")) return new Response("User-agent: *\nAllow: /", { headers: { "content-type": "text/plain" } });
      if (value.endsWith("/sitemap.xml")) return new Response("", { status: 404 });
      if (value.endsWith("/go")) return new Response(null, { status: 302, headers: { location: "/cart/clear.js" } });
      return new Response('<html><body><a href="/cart/add.js">Add</a><a href="/go">Go</a></body></html>', { headers: { "content-type": "text/html" } });
    } });
    const report = await runAudit({ auditId: "read-only", target: ORIGIN, capabilities: { fetcher, now }, userAgent: "fixture" });
    expect(requested.some((url) => /\/cart\/(?:add|clear)/.test(url))).toBe(false);
    // The refused redirect hop is a policy exclusion: skipped, not an inconclusive answer.
    expect(report.checks.find((check) => check.checkId === "link.internal.404")?.counts).toMatchObject({ unresolved: 0, skipped: expect.any(Number) });
    expect(report.checks.find((check) => check.checkId === "link.internal.404")!.counts.skipped).toBeGreaterThan(0);
  });

  it("does not label deeply nested valid JSON as a syntax error", async () => {
    const body = `<html><head><script type="application/ld+json">${"[".repeat(15000)}0${"]".repeat(15000)}</script></head><body>Store</body></html>`;
    const fetcher: HttpFetcher = { ...fakeFetcher, async fetchText(url, options) {
      if (url === `${ORIGIN}/`) return { url, status: 200, headers: { "content-type": "text/html" }, body, bytes: body.length, redirectChain: [] };
      return fakeFetcher.fetchText(url, options);
    } };
    const report = await runAudit({ auditId: "deep-json", target: ORIGIN, capabilities: { fetcher, now }, userAgent: "x" });
    expect(report.checks.find((check) => check.checkId === "sd.syntax.invalid")?.status).toBe("pass");
  });

  it("retains other pages when one HTML document cannot be parsed", async () => {
    const body = `${"<div>".repeat(12000)}hello${"</div>".repeat(12000)}`;
    const fetcher: HttpFetcher = { ...fakeFetcher, async fetchText(url, options) {
      if (url === `${ORIGIN}/`) return { url, status: 200, headers: { "content-type": "text/html" }, body, bytes: body.length, redirectChain: [] };
      return fakeFetcher.fetchText(url, options);
    } };
    const report = await runAudit({ auditId: "deep-html", target: ORIGIN, capabilities: { fetcher, now }, userAgent: "x" });
    expect(report.coverage.pagesSkipped.some((page) => page.reason.startsWith("HTML inspection failed"))).toBe(true);
    expect(report.coverage.pagesInspected).toBeGreaterThan(0);
    expect(report.score).toMatchObject({ value: expect.any(Number), eligible: false });
    // Parsing 12k nested divs takes ~3.5s alone; next to the full parallel suite it overran the 5s default.
  }, 20_000);
});

describe("policy and configured content rules", () => {
  it("requires distinct privacy, terms, refund and shipping link identifiers", async () => {
    const body = `<html><body>${["privacy-policy", "terms-of-service", "refund-policy", "shipping-policy"].map((path) => `<a href="/policies/${path}">${path}</a>`).join("")}<a href="/pages/about">About us</a></body></html>`;
    const fetcher: HttpFetcher = { ...fakeFetcher, async fetchText(url, options) {
      if (url === `${ORIGIN}/`) return { url, status: 200, headers: { "content-type": "text/html" }, body, bytes: body.length, redirectChain: [] };
      return fakeFetcher.fetchText(url, options);
    } };
    const report = await runAudit({ auditId: "four-policies", target: ORIGIN, capabilities: { fetcher, now }, userAgent: "x" });
    expect(report.checks.find((check) => check.checkId === "trust.policy.missing")?.status).toBe("pass");
    expect(report.checks.find((check) => check.checkId === "trust.contact.missing")?.status).toBe("fail");
  });

  it("finds built-in placeholders with empty custom rules and honors exact allowlists", async () => {
    const themeFiles = [{ key: "sections/main.liquid", content: "<p>Lorem ipsum; Test product; banned word</p>{{ 'product-1' | placeholder_svg_tag }}", observedAt: now().toISOString() }];
    const input = { auditId: "placeholders", target: ORIGIN, capabilities: { fetcher: fakeFetcher, now }, userAgent: "x", themeFiles, themeFilesComplete: true, selection: { tags: ["shopify"] } };
    const report = await runAudit({ ...input, contentRules: { placeholderStrings: [], disallowedWords: ["banned word"], allowedWords: ["banned word"] } });
    expect(report.checks.find((check) => check.checkId === "theme.placeholder.text")?.status).toBe("fail");
    expect(report.checks.find((check) => check.checkId === "theme.disallowed.word")?.status).toBe("not_applicable");
    expect(report.findings.find((finding) => finding.checkId === "content.placeholder.image")?.evidence[0].source).toBe("theme");
    expect(report.findings.find((finding) => finding.checkId === "content.placeholder.image")?.severity).toBe("info");
  });

  it("inspects rendered placeholder copy and markers separately from theme source", async () => {
    const renderEvidence = async (url: string): Promise<RenderEvidence> => ({ ...await cleanRender(url), browser: {
      viewport: { width: 390, height: 844, strategy: "mobile" }, text: "Your text here", html: '<p>Your text here</p><svg class="placeholder-svg"></svg>',
      geometry: { scrollWidth: 390, viewportWidth: 390, overflowElements: [], smallText: [], smallTapTargets: [] },
    } });
    const report = await runAudit({ auditId: "visible-placeholders", target: ORIGIN, capabilities: { fetcher: fakeFetcher, now, renderEvidence }, userAgent: "x" });
    expect(report.findings.find((finding) => finding.checkId === "content.placeholder.text")?.evidence[0].source).toBe("browser");
    expect(report.findings.find((finding) => finding.checkId === "content.placeholder.image")?.evidence[0].selector).toContain("placeholder-svg");
  });
});

describe("deterministic scoring contract", () => {
  const result = (id: string, category: CheckResult["category"] = "seo", failed = 0): CheckResult => ({
    checkId: id, category, class: "verified", status: failed ? "fail" : "pass", severity: "minor", ruleVersion: 1,
    counts: { unit: "page", inspected: 1, failed, skipped: 0, unresolved: 0 }, findings: [],
  });
  const required = () => REQUIRED_CHECK_IDS.map((id) => ({ ...result(id), status: "not_applicable" as const, counts: { unit: "page", inspected: 0, failed: 0, skipped: 0, unresolved: 0 } }));

  it("requires every mandatory check and applies declared check weights", () => {
    const definitions = [{ id: "heavy", weight: 3 }, { id: "light", weight: 1 }] as CheckDefinition[];
    // Missing required checks make the score partial, never absent.
    expect(computeScore([result("heavy"), result("light", "seo", 1)], definitions)).toMatchObject({ value: 75, eligible: false, reason: expect.stringContaining("required checks unresolved") });
    expect(computeScore([...required(), result("heavy"), result("light", "seo", 1)], definitions).value).toBe(75);
    const unresolved = required().map((entry, index) => index ? entry : { ...entry, status: "fail" as const, counts: { ...entry.counts, inspected: 2, failed: 1, unresolved: 1 } });
    expect(computeScore([...unresolved, result("heavy")], definitions).eligible).toBe(false);
    // Sampled store: 43 of 123 link destinations unprobed still earns a score.
    const sampled = required().map((entry, index) => index ? entry : { ...entry, status: "unknown" as const, counts: { ...entry.counts, inspected: 123, unresolved: 43 } });
    expect(computeScore([...sampled, result("heavy")], definitions).eligible).toBe(true);
  });

  it("does not turn unavailable evidence or unresolved units into a pass", () => {
    const context = { pages: [], capabilities: {}, fieldMetrics: [], renderEvidence: [] } as unknown as AuditContext;
    const definition: CheckDefinition = {
      id: "test", category: "seo", class: "verified", severity: "minor", weight: 1, tags: [], applicability: () => true,
      requiredEvidence: ["fetch"], countUnit: "page", ruleVersion: 1, evaluate: () => pass("page", 1),
    };
    expect(runChecks([definition], context)[0].status).toBe("unknown");
    expect(runChecks([{ ...definition, requiredEvidence: [], evaluate: () => pass("page", 2, 0, 1) }], context)[0].status).toBe("unknown");
    expect(runChecks([{ ...definition, requiredEvidence: [], evaluate: () => ({ status: "fail", counts: { unit: "page", inspected: 1, failed: 1, skipped: 0, unresolved: 0 }, findings: [] }) }], context)[0].status).toBe("unknown");
  });

  it("keeps AI observations outside deterministic scores and severity counts", () => {
    const definitions = [{ id: "measured", weight: 1 }, { id: "possible", weight: 100 }] as CheckDefinition[];
    const possible = { ...result("possible", "seo", 1), class: "ai" as const };
    expect(computeScore([...required(), result("measured"), possible], definitions).value).toBe(100);
  });

  it("holds required coverage incomplete for omitted catalogue pages and failed source requests", async () => {
    const urls = ["/", "/collections/all", "/products/a", "/cart"].map((path) => `${ORIGIN}${path}`);
    const context: AuditContext = {
      target: ORIGIN, origin: ORIGIN, pages: urls.map((url, index) => parsePageHtml({ url, finalUrl: url, status: 200, contentType: "text/html", html: "<html><body>Store</body></html>", bytes: 39, redirectChain: [], depth: 0, kind: ["home", "collection", "product", "cart"][index] as "home" | "collection" | "product" | "cart", fetchedAt: now().toISOString() })),
      skipped: [], sitemapUrls: [], linkProbes: [], assetProbes: [], renderEvidence: await Promise.all(urls.map(cleanRender)), fieldMetrics: [], probesTruncated: false,
      capabilities: { fetcher: fakeFetcher, now, renderEvidence: cleanRender }, budget: PUBLIC_BUDGET,
    };
    const definitions = ALL_CHECKS.filter((check) => check.id === "audit.template.coverage");
    expect(runChecks(definitions, context)[0].status).toBe("pass");
    // One page that timed out in a sample is not a failed crawl; most pages failing is, and so is any page an inventory audit promised.
    expect(runChecks(definitions, { ...context, skipped: [{ url: `${ORIGIN}/products/b`, reason: "HTTP 503" }] })[0].status).toBe("pass");
    expect(runChecks(definitions, { ...context, skipped: urls.map((url) => ({ url: `${url}/x`, reason: "HTTP 503" })) })[0].status).toBe("unknown");
    expect(runChecks(definitions, { ...context, inventoryComplete: true, skipped: [{ url: `${ORIGIN}/products/b`, reason: "HTTP 503" }] })[0].status).toBe("unknown");
    expect(runChecks(definitions, { ...context, skipped: urls.map((url) => ({ url: `${url}/gone`, reason: "HTTP 404" })) })[0].status).toBe("pass");
    expect(runChecks(definitions, { ...context, skipped: [{ url: `${ORIGIN}/products/b`, reason: "page budget reached" }] })[0].status).toBe("pass");
    expect(runChecks(definitions, { ...context, inventoryComplete: true, skipped: [{ url: `${ORIGIN}/products/b`, reason: "page budget reached" }] })[0].status).toBe("unknown");
  });
});

describe("measured mobile findings", () => {
  const measured = async (url: string): Promise<RenderEvidence> => ({ ...await cleanRender(url), browser: {
    viewport: { width: 390, height: 844, strategy: "mobile" }, html: "", text: "",
    geometry: { scrollWidth: 480, viewportWidth: 390, overflowElements: [{ selector: ".wide", x: 0, width: 480 }], smallText: [{ selector: ".fine-print", text: "Terms", fontSize: 10 }], smallTapTargets: [{ selector: "a.tiny", width: 20, height: 20, spacingExempt: false, inlineTextExempt: false }, { selector: "a.inline", width: 20, height: 20, spacingExempt: false, inlineTextExempt: true }] },
  } });
  // Browser geometry runs in the internal audit; the public scan renders through PageSpeed.
  const selection = { tags: ["internal"], findingClass: "verified" } as const;
  it("records direct geometry evidence while excluding exempt inline targets", async () => {
    const report = await runAudit({ auditId: "geometry", target: ORIGIN, capabilities: { fetcher: fakeFetcher, now, renderEvidence: measured }, userAgent: "x", selection });
    const overflow = report.findings.find((finding) => finding.checkId === "mobile.overflow");
    expect(overflow?.evidence[0].source).toBe("browser");
    const targets = report.findings.find((finding) => finding.checkId === "mobile.tap.target");
    expect(targets?.evidence.map((evidence) => evidence.selector)).toEqual(["a.tiny"]);
    expect(report.checks.find((check) => check.checkId === "mobile.font.size")?.status).toBe("fail");
  });
  it("does not call an incomplete browser capture healthy", async () => {
    const report = await runAudit({ auditId: "incomplete-browser", target: ORIGIN, capabilities: { fetcher: fakeFetcher, now, renderEvidence: async (url) => {
      const run = await measured(url);
      return { ...run, browser: { ...run.browser!, incompleteReason: "stylesheet blocked", blockedRequests: 1, geometry: { scrollWidth: 390, viewportWidth: 390, overflowElements: [], smallText: [], smallTapTargets: [] } } };
    } }, userAgent: "x", selection });
    expect(report.checks.find((entry) => entry.checkId === "mobile.overflow")?.status).toBe("unknown");
    expect(report.checks.find((entry) => entry.checkId === "mobile.tap.target")?.status).toBe("unknown");
    expect(report.checks.find((entry) => entry.checkId === "js.console.error")?.status).toBe("unknown");
  });

  it("includes errors observed only in the additional desktop viewport", async () => {
    const report = await runAudit({ auditId: "desktop-errors", target: ORIGIN, capabilities: { fetcher: fakeFetcher, now, renderEvidence: async (url) => ({
      ...await cleanRender(url), additionalViews: [{ ...await cleanRender(url), strategy: "desktop", consoleErrors: [{ source: "exception", description: "Desktop navigation failed" }] }],
    }) }, userAgent: "x" });
    const findings = report.findings.filter((finding) => finding.checkId === "js.console.error");
    expect(findings).toHaveLength(3);
    expect(findings.every((finding) => finding.evidence[0].viewport === "desktop")).toBe(true);
  });
});

describe("registry hygiene", () => {
  it("has bilingual fix text for every check", () => {
    for (const check of ALL_CHECKS) expect(hasFixTemplate(check.fixTemplateId ?? check.id), check.id).toBe(true);
  });

  it("has unique check ids", () => {
    const ids = ALL_CHECKS.map((check) => check.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("createNodeFetcher SSRF policy", () => {
  const ok = (status: number, headers: Record<string, string> = {}) =>
    new Response(status >= 300 && status < 400 ? null : "<html></html>", { status, headers });

  it("refuses a host that resolves to a private address", async () => {
    const fetcher = createNodeFetcher({
      userAgent: "x",
      resolve: async () => ["10.0.0.5"],
      fetchImpl: async () => ok(200),
    });
    await expect(fetcher.fetchText("https://evil.test/")).rejects.toThrow(/blocked address/);
  });

  it("re-validates every redirect hop", async () => {
    const fetcher = createNodeFetcher({
      userAgent: "x",
      resolve: async (host) => (host === "shop.test" ? ["203.0.113.10"] : ["127.0.0.1"]),
      fetchImpl: async () => ok(302, { location: "http://metadata.test/latest" }),
    });
    await expect(fetcher.fetchText("https://shop.test/")).rejects.toThrow(/blocked address/);
  });

  it("follows public redirects and records the chain", async () => {
    let calls = 0;
    const fetcher = createNodeFetcher({
      userAgent: "x",
      resolve: async () => ["203.0.113.10"],
      fetchImpl: async () => (calls++ === 0 ? ok(301, { location: "/new" }) : ok(200, { "content-type": "text/html" })),
    });
    const response = await fetcher.fetchText("https://shop.test/old");
    expect(response.url).toBe("https://shop.test/new");
    expect(response.redirectChain).toEqual(["https://shop.test/old"]);
  });

  it("rejects any private answer in a mixed DNS result", async () => {
    let called = false;
    const fetcher = createNodeFetcher({ userAgent: "x", resolve: async () => ["93.184.216.34", "10.0.0.1"], fetchImpl: async () => { called = true; return ok(200); } });
    await expect(fetcher.fetchText(ORIGIN)).rejects.toThrow("blocked address");
    expect(called).toBe(false);
  });

  it("checks robots policy at redirect destinations before requesting them", async () => {
    const requests: string[] = [];
    const fetcher = createNodeFetcher({ userAgent: "x", minRequestIntervalMs: 0, resolve: async () => ["93.184.216.34"], fetchImpl: async (url) => { requests.push(String(url)); return ok(302, { location: "/private" }); } });
    await expect(fetcher.probe(`${ORIGIN}/allowed`, "HEAD", { isAllowed: (url) => !url.endsWith("/private") })).rejects.toThrow("policy blocked");
    expect(requests).toEqual([`${ORIGIN}/allowed`]);
  });

  it("does not forward storefront credentials to a redirect origin", async () => {
    const authorization: (string | null)[] = [];
    const fetcher = createNodeFetcher({ userAgent: "x", minRequestIntervalMs: 0, authOrigin: ORIGIN, headers: { authorization: "Bearer fixture" }, resolve: async () => ["93.184.216.34"], fetchImpl: async (_url, options) => {
      authorization.push(new Headers(options?.headers).get("authorization"));
      return authorization.length === 1 ? ok(302, { location: "https://other.test/" }) : ok(200);
    } });
    await fetcher.fetchText(ORIGIN);
    expect(authorization).toEqual(["Bearer fixture", null]);
  });
});

describe("mapPsiResponse", () => {
  it("maps console errors with source location and lab metrics", () => {
    const evidence = mapPsiResponse(
      "https://shop.test/",
      "mobile",
      {
        lighthouseResult: {
          lighthouseVersion: "13.5.0",
          audits: {
            "errors-in-console": {
              details: {
                items: [
                  { source: "exception", description: "TypeError: x is null", sourceLocation: { url: "https://shop.test/a.js", line: 12, column: 4 } },
                ],
              },
            },
            "largest-contentful-paint": { numericValue: 4100 },
          },
        },
      },
      "2026-10-05T12:00:00Z",
    );
    expect(evidence?.consoleErrors[0].sourceLocation).toEqual({ url: "https://shop.test/a.js", line: 12, column: 4 });
    expect(evidence?.labs.lcpMs).toBe(4100);
    expect(evidence?.labs.cls).toBeUndefined();
    expect(evidence?.auditsMissing).toContain("cumulative-layout-shift");
  });

  it("returns null when PSI produced no Lighthouse result", () => {
    expect(mapPsiResponse("https://shop.test/", "mobile", {}, "")).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { POLICY_BLOCKED_MESSAGE } from "./fetcher";
import { classifyPageKind } from "./html";
import { runAudit, PUBLIC_BUDGET } from "./runner";
import { toPublicSummary } from "./score";
import type { FetchResponse, HttpFetcher, RenderEvidence } from "./types";

/** Regression for the 2026-10-28 morgenfreude.com scan: sampling, skipped probes and Shopify platform noise. */
const ORIGIN = "https://sample.test";
const page = (title: string, body: string) => `<!doctype html><html lang="en"><head><title>${title}</title><meta name="description" content="${title}">
<link rel="canonical" href="${ORIGIN}/"><meta name="viewport" content="width=device-width"></head><body><h1>${title}</h1>${body}</body></html>`;
const products = Array.from({ length: 8 }, (_, index) => `/products/p${index}`);
const links = [...products, "/collections/all", "/collections/all?page=2", "/de/collections/all", "/account/login", "/cart"]
  .map((href) => `<a href="${href}">${href}</a>`).join("");
const SITE: Record<string, { body: string; type?: string }> = {
  "/robots.txt": { body: `User-agent: *\nDisallow: /account\nSitemap: ${ORIGIN}/sitemap.xml`, type: "text/plain" },
  "/sitemap.xml": { body: `<urlset>${["/collections/all?page=2", "/de/collections/all", ...products].map((path) => `<url><loc>${ORIGIN}${path}</loc></url>`).join("")}</urlset>`, type: "application/xml" },
  "/": { body: page("Home", links) },
  "/cart": { body: page("Cart", "") },
  "/collections/all": { body: page("All", links) },
  "/collections/all?page=2": { body: page("All 2", links) },
  "/de/collections/all": { body: page("Alle", links) },
  ...Object.fromEntries(products.map((path) => [path, { body: page(path, '<a href="/">Home</a>') }])),
};
const fetcher: HttpFetcher = {
  async fetchText(url): Promise<FetchResponse> {
    const entry = SITE[url.slice(ORIGIN.length) || "/"];
    const body = entry?.body ?? "missing";
    return { url, status: entry ? 200 : 404, headers: { "content-type": entry?.type ?? "text/html" }, body, bytes: body.length, redirectChain: [] };
  },
  async probe(url) { return { status: SITE[url.slice(ORIGIN.length) || "/"] ? 200 : 404, redirectChain: [] }; },
};
const now = () => new Date("2026-10-28T12:00:00Z");
const render = async (url: string): Promise<RenderEvidence> => ({
  url, strategy: "mobile", lighthouseVersion: "13.5.0", fetchedAt: now().toISOString(),
  consoleErrors: [
    { source: "network", description: "Failed to load resource: the server responded with a status of 400 ()", sourceLocation: { url: "https://monorail-edge.shopifysvc.com/v1/produce" } },
    { source: "console.error", description: "Error producing monorail event", sourceLocation: { url: "https://cdn.shopify.com/shopifycloud/pay/notify.js" } },
    { source: "exception", description: "SyntaxError: Identifier 'QuantityPopover' has already been declared", sourceLocation: { url: `${ORIGIN}/cdn/shop/t/1/assets/quantity-popover.js` } },
    { source: "exception", description: "SyntaxError: Identifier 'QuantityPopover' has already been declared", sourceLocation: { url: `${ORIGIN}/cdn/shop/t/1/assets/quantity-popover.js` } },
  ],
  networkRequests: [
    { url: "https://monorail-edge.shopifysvc.com/v1/produce", statusCode: 400, mimeType: "application/json", resourceType: "Fetch", transferSize: 10 },
    { url: "https://shop.app/pay/hop", statusCode: 429, mimeType: "text/html", resourceType: "XHR", transferSize: 10 },
    { url: `${ORIGIN}/cdn/shop/t/1/assets/theme.js`, statusCode: 200, mimeType: "text/javascript", resourceType: "Script", transferSize: 10 },
  ],
  labs: { lcpMs: 1800, cls: 0.02 }, auditsPresent: ["errors-in-console", "network-requests", "largest-contentful-paint", "cumulative-layout-shift"], auditsMissing: [],
});

describe("public sample accuracy", async () => {
  const report = await runAudit({
    auditId: "sample", target: `${ORIGIN}/`, userAgent: "TestBot", capabilities: { fetcher, renderEvidence: render, now },
    budget: { ...PUBLIC_BUDGET, maxPages: 8, maxLinkProbes: 4, maxPsiRuns: 2 },
  });
  const check = (id: string) => report.checks.find((entry) => entry.checkId === id)!;

  it("weights the sample towards products and skips pagination and locale copies", () => {
    const inspected = report.coverage.inspectedUrls ?? [];
    expect(inspected.filter((url) => url.includes("/products/")).length).toBeGreaterThanOrEqual(4);
    expect(inspected.some((url) => url.includes("page=2") || url.includes("/de/"))).toBe(false);
  });
  it("counts unprobed and robots-excluded links as skipped, so the score is shown", () => {
    expect(check("link.internal.404")).toMatchObject({ status: "pass", counts: { unresolved: 0 } });
    expect(check("link.internal.404").counts.skipped).toBeGreaterThan(0);
    expect(report.score.reason ?? "").not.toMatch(/link\.internal\.404|asset\.image\.broken/);
  });
  it("leaves Shopify platform traffic out and counts each theme error once per page", () => {
    expect(check("js.network.failure")).toMatchObject({ status: "pass", counts: { failed: 0 }, findings: [] });
    expect(check("js.console.error").findings.map((finding) => finding.evidence[0].snippet)).toEqual([
      expect.stringContaining("QuantityPopover"), expect.stringContaining("QuantityPopover"),
    ]);
    expect(report.publicCounts).toMatchObject({ consoleErrorSignatures: 1, consoleErrorOccurrences: 2 });
  });
});

describe("a store that rate-limits the scan", async () => {
  // Shopify answers a couple of storefront probes from an unsigned bot, then 429s the rest.
  const probed: string[] = [];
  let answered = 0;
  const throttling: HttpFetcher = {
    fetchText: fetcher.fetchText,
    async probe(url, method) {
      if (url === `${ORIGIN}/`) return fetcher.probe(url, method); // entry resolution, before the crawl
      probed.push(url);
      return answered++ < 2 ? fetcher.probe(url, method) : { status: 429, redirectChain: [] };
    },
  };
  const report = await runAudit({
    auditId: "throttled", target: `${ORIGIN}/`, userAgent: "TestBot", capabilities: { fetcher: throttling, renderEvidence: render, now },
    budget: { ...PUBLIC_BUDGET, maxPages: 8, maxLinkProbes: 12, maxPsiRuns: 2 },
  });
  const check = (id: string) => report.checks.find((entry) => entry.checkId === id)!;

  it("never re-requests a page the crawl already fetched", () => {
    const crawled = report.coverage.inspectedUrls ?? [];
    expect(crawled.length).toBeGreaterThan(0);
    expect(probed.filter((url) => crawled.includes(url))).toEqual([]);
  });
  it("stops asking after a 429 and counts the rest as skipped, so the score is shown", () => {
    expect(probed.length).toBeLessThanOrEqual(2 + PUBLIC_BUDGET.probeConcurrency);
    expect(check("link.internal.404")).toMatchObject({ status: "pass", counts: { unresolved: 0 } });
    expect(check("link.internal.404").counts.skipped).toBeGreaterThan(0);
    expect(report.score.reason ?? "").not.toMatch(/link\.internal\.404/);
    expect(report.coverage.notes.some((note) => note.includes("rate-limited the scan"))).toBe(true);
  });
});

describe("heavy collection pages that embed Product markup", async () => {
  // Regression for the 2026-10-29 snocks.com scan: collection grids carry Product JSON-LD for their tiles,
  // and ~1.5 MB pages spend the download budget long before the page budget. Its theme also puts a
  // store-wide Product snippet (ratings) on every content and app page.
  const tiles = '<script type="application/ld+json">{"@context":"https://schema.org","@type":"Product","name":"Tile"}</script>';
  const collections = Array.from({ length: 10 }, (_, index) => `/collections/c${index}`);
  const content = [...Array.from({ length: 5 }, (_, index) => `/a/app${index}`), ...Array.from({ length: 5 }, (_, index) => `/pages/info${index}`)];
  const heavy: HttpFetcher = {
    async fetchText(url, options) {
      const path = url.slice(ORIGIN.length) || "/";
      const html = (body: string): FetchResponse => ({ url, status: 200, headers: { "content-type": "text/html" }, body, bytes: body.length, redirectChain: [] });
      if (path === "/sitemap.xml") {
        const body = `<urlset>${[...collections, ...content, ...products].map((entry) => `<url><loc>${ORIGIN}${entry}</loc></url>`).join("")}</urlset>`;
        return { ...(await fetcher.fetchText(url, options)), body, bytes: body.length };
      }
      if (content.includes(path)) return html(page(path, tiles));
      if (collections.includes(path)) return html(page(path, `${tiles}${links}<p>${"x".repeat(20_000)}</p>`));
      if (products.includes(path)) return html(page(path, `<p>${"x".repeat(10_000)}</p>`));
      return fetcher.fetchText(url, options);
    },
    probe: fetcher.probe,
  };
  const report = await runAudit({
    auditId: "heavy", target: `${ORIGIN}/`, userAgent: "TestBot", capabilities: { fetcher: heavy, renderEvidence: render, now },
    budget: { ...PUBLIC_BUDGET, maxPages: 8, maxLinkProbes: 4, maxPsiRuns: 4, maxTotalBytes: 60_000 },
  });
  const inspected = report.coverage.inspectedUrls ?? [];

  it("samples by URL, so products still dominate and the cart is reached", () => {
    expect(inspected.filter((url) => url.includes("/products/")).length).toBeGreaterThanOrEqual(3);
    expect(inspected.filter((url) => collections.some((path) => url === `${ORIGIN}${path}`))).toHaveLength(1);
    expect(inspected).toContain(`${ORIGIN}/cart`);
  });
  it("never reads a content page's store-wide Product snippet as a product page", () => {
    const offers = report.findings.filter((finding) => finding.checkId === "sd.offer.missing");
    expect(offers.filter((finding) => finding.evidence.some((entry) => entry.url?.includes("/pages/")))).toEqual([]);
    expect(["/pages/about", "/pages/faq", "/blogs/news/a", "/collections/c0", "/a/app0"].map((path) => classifyPageKind(`${ORIGIN}${path}`, ["Product"])))
      .toEqual(["other", "policy", "other", "collection", "product"]);
  });
  it("treats pages left out by the download budget as sampling, not failures", () => {
    expect(report.coverage.pagesSkipped.some((entry) => entry.reason.includes("download budget"))).toBe(true);
    expect(report.checks.find((entry) => entry.checkId === "audit.template.coverage")).toMatchObject({ status: "pass" });
  });
});

describe("a store the scanner cannot read (2026-10-29 gymshark.com)", async () => {
  // The bare domain redirects to the checkout host; only robots.txt answers.
  const blocked: HttpFetcher = {
    async fetchText(url, options) {
      if (url.endsWith("/robots.txt")) return fetcher.fetchText(url, options);
      throw new Error(POLICY_BLOCKED_MESSAGE);
    },
    async probe(url) {
      if (url === `${ORIGIN}/`) return { status: 301, finalUrl: "https://us.checkout.sample.test/", redirectChain: [url] };
      return { status: 404, redirectChain: [] }; // www.sample.test does not serve the store either
    },
  };
  const report = await runAudit({ auditId: "blocked-store", target: `${ORIGIN}/`, userAgent: "TestBot", capabilities: { fetcher: blocked, renderEvidence: render, now } });

  it("prints no number from robots.txt alone", () => {
    expect(report.coverage.pagesInspected).toBe(0);
    expect(report.score).toMatchObject({ value: null, eligible: false, reason: "no storefront pages could be inspected" });
  });
});

describe("a bare domain that redirects away while www serves the store", async () => {
  const probed: string[] = [];
  const moving: HttpFetcher = {
    fetchText: fetcher.fetchText,
    async probe(url, method) {
      probed.push(url);
      if (url === `${ORIGIN}/`) return { status: 301, finalUrl: "https://us.checkout.sample.test/", redirectChain: [url] };
      if (url === "https://www.sample.test/") return { status: 200, finalUrl: url, redirectChain: [] };
      return fetcher.probe(url, method);
    },
  };
  const report = await runAudit({ auditId: "www-fallback", target: `${ORIGIN}/`, userAgent: "TestBot", capabilities: { fetcher: moving, now }, budget: { ...PUBLIC_BUDGET, maxPages: 1, maxLinkProbes: 0 } });

  it("audits www.<domain>, never the other host", () => {
    expect(report.target).toBe("https://www.sample.test");
    expect(probed).not.toContain("https://us.checkout.sample.test/");
  });
});

describe("a link that redirects into a robots-excluded path", async () => {
  // e.g. /account -> /account/login, which robots.txt disallows: the fetcher refuses that hop.
  const redirecting: HttpFetcher = {
    fetchText: fetcher.fetchText,
    async probe(url, method) {
      if (url !== `${ORIGIN}/` && !url.includes("/products/p0")) throw new Error(POLICY_BLOCKED_MESSAGE);
      return fetcher.probe(url, method);
    },
  };
  const report = await runAudit({
    auditId: "redirect-blocked", target: `${ORIGIN}/`, userAgent: "TestBot", capabilities: { fetcher: redirecting, renderEvidence: render, now },
    budget: { ...PUBLIC_BUDGET, maxPages: 8, maxLinkProbes: 12, maxPsiRuns: 2 },
  });

  it("counts it as skipped, not inconclusive", () => {
    const links = report.checks.find((entry) => entry.checkId === "link.internal.404")!;
    expect(links.counts).toMatchObject({ unresolved: 0 });
    expect(links.counts.skipped).toBeGreaterThan(0);
    expect(report.coverage.notes.some((note) => note.startsWith("inconclusive probe answers"))).toBe(false);
  });
});

describe("a check that established nothing never passes", async () => {
  // The image CDN's robots.txt answers 429, so every image probe is blocked before it is sent.
  const CDN = "https://cdn.sample.test";
  const withImages: HttpFetcher = {
    async fetchText(url) {
      if (url.startsWith(CDN)) return { url, status: 429, headers: {}, body: "", bytes: 0, redirectChain: [] };
      const response = await fetcher.fetchText(url);
      return response.status === 200 && response.headers["content-type"] === "text/html"
        ? { ...response, body: response.body.replace("</h1>", `</h1><img src="${CDN}/a.jpg" alt="a">`) }
        : response;
    },
    probe: fetcher.probe,
  };
  // One PageSpeed run times out once; the others see no store errors.
  let runs = 0;
  const cleanRender = async (url: string): Promise<RenderEvidence> => {
    if (runs++ === 0) throw new Error("PageSpeed timed out");
    return { ...(await render(url)), consoleErrors: [] };
  };
  const report = await runAudit({
    auditId: "blocked", target: `${ORIGIN}/`, userAgent: "TestBot", capabilities: { fetcher: withImages, renderEvidence: cleanRender, now },
    budget: { ...PUBLIC_BUDGET, maxPages: 8, maxLinkProbes: 4, maxPsiRuns: 4 },
  });
  const check = (id: string) => report.checks.find((entry) => entry.checkId === id)!;

  it("marks the score partial when every image probe was blocked", () => {
    expect(check("asset.image.broken")).toMatchObject({ status: "unknown", counts: { unresolved: 0 } });
    expect(check("asset.image.broken").unknownReason).toMatch(/could be requested/);
    expect(report.score).toMatchObject({ value: expect.any(Number), eligible: false });
    expect(report.score.reason).toMatch(/asset\.image\.broken/);
  });
  it("recovers a run that timed out once with a second run", () => {
    expect(check("js.console.error")).toMatchObject({ status: "pass", counts: { inspected: 4, failed: 0, unresolved: 0 } });
    expect(runs).toBe(5);
  });
});

describe("a healthy store gets a complete public report (2026-10-30 brooklinen.com)", async () => {
  // Every row of the free report must be a check the public scan can run: 11 rows that could never
  // run read as a broken scan. Lighthouse 13 audit names, an outbound link, a German copy, heavy pages.
  const SOCIAL = "https://social.test";
  const shop = (title: string, body: string, head = "") => `<!doctype html><html lang="en"><head><title>${title} | Sample store</title>
<meta name="description" content="${title} at the sample store"><link rel="canonical" href="${ORIGIN}/"><meta name="viewport" content="width=device-width">
${head}</head>
<body><h1>${title}</h1>${body}<footer><a href="/pages/contact">Contact</a><a href="/policies/privacy-policy">Privacy</a><a href="/policies/terms-of-service">Terms</a>
<a href="/policies/refund-policy">Refunds</a><a href="/policies/shipping-policy">Shipping</a><a href="${SOCIAL}/sample">Follow us</a></footer><p>${"x".repeat(9_000)}</p></body></html>`;
  // The UK store is another domain (allbirds.com → allbirds.co.uk): outside this audit.
  const alternates = `<link rel="alternate" hreflang="en-gb" href="https://uk.sample-store.test/"><link rel="alternate" hreflang="en" href="${ORIGIN}/"><link rel="alternate" hreflang="de" href="${ORIGIN}/de"><link rel="alternate" hreflang="x-default" href="${ORIGIN}/">`;
  const product = JSON.stringify({ "@context": "https://schema.org", "@type": "Product", name: "P", image: `${ORIGIN}/p.jpg`, description: "P", sku: "P1", brand: { "@type": "Brand", name: "S" },
    offers: { "@type": "Offer", price: "10.00", priceCurrency: "EUR", availability: "https://schema.org/InStock", url: `${ORIGIN}/products/p0` } });
  const pages: Record<string, string> = {
    "/": shop("Home", `<a href="/collections/all">All</a><a href="/products/p0">P0</a><img src="${ORIGIN}/cdn/a.jpg" alt="A">`, alternates),
    "/de": shop("Startseite", '<a href="/collections/all">Alle</a>', alternates),
    "/cart": shop("Cart", ""),
    "/collections/all": shop("All", `${products.map((path) => `<a href="${path}">${path}</a>`).join("")}<img src="${ORIGIN}/cdn/b.jpg" alt="B">`),
    "/pages/contact": shop("Contact", '<a href="mailto:hi@sample.test">Mail</a>'),
    ...Object.fromEntries(["privacy-policy", "terms-of-service", "refund-policy", "shipping-policy"].map((name) => [`/policies/${name}`, shop(name, "")])),
    ...Object.fromEntries(products.map((path) => [path, shop(path, '<a href="/">Home</a>', `<script type="application/ld+json">${product}</script>`)])),
  };
  const BUDGET = 120_000;
  // Like createNodeFetcher: its own byte total, which also counts the bytes of a response it aborted.
  let streamed = 0;
  const store: HttpFetcher = {
    async fetchText(url, options) {
      const path = url.slice(ORIGIN.length) || "/";
      const [body, type] = url === `${SOCIAL}/robots.txt` ? ["User-agent: *\nAllow: /", "text/plain"]
        : path === "/robots.txt" ? [SITE["/robots.txt"].body, "text/plain"]
          : path === "/sitemap.xml" ? [`<urlset>${Object.keys(pages).map((entry) => `<url><loc>${ORIGIN}${entry}</loc></url>`).join("")}</urlset>`, "application/xml"]
            : path.endsWith(".js") && pages[path.slice(0, -3)] ? [JSON.stringify({ available: true, description: `<p>${"Soft merino wool runner. ".repeat(15)}</p>`, variants: [{ price: 1000 }] }), "text/javascript"]
              : [pages[path] ?? "missing", "text/html"];
      const cap = Math.min(options?.maxBytes ?? 512 * 1024, BUDGET - streamed);
      if (cap <= 0) throw new Error("total download budget reached");
      streamed += Math.min(body.length, cap + 1);
      if (body.length > cap) throw new Error("response exceeded byte budget; incomplete HTML was not evaluated");
      return { url, status: type === "text/html" && pages[path] === undefined ? 404 : 200, headers: { "content-type": type }, body, bytes: body.length, redirectChain: [] };
    },
    async probe(url) { return { status: url.startsWith(SOCIAL) || pages[url.slice(ORIGIN.length) || "/"] !== undefined || url.includes("/cdn/") ? 200 : 404, redirectChain: [] }; },
  };
  let stage = "";
  const renderedDuring: Record<string, string[]> = {};
  const lighthouse13 = async (url: string): Promise<RenderEvidence> => {
    (renderedDuring[url] ??= []).push(stage);
    const audit = (score: number) => ({ score, scoreDisplayMode: "binary", items: [] });
    return {
      url, requestedUrl: url, strategy: "mobile", lighthouseVersion: "13.6.0", fetchedAt: now().toISOString(), consoleErrors: [],
      networkRequests: [
        { url: `${ORIGIN}/cdn/a.webp`, statusCode: 200, mimeType: "image/webp", resourceType: "Image", transferSize: 1000 },
        { url: `${ORIGIN}/cdn/theme.js`, statusCode: 200, mimeType: "text/javascript", resourceType: "Script", transferSize: 1000 },
      ],
      labs: { lcpMs: 1800, cls: 0.02, tbtMs: 100 },
      auditsPresent: ["errors-in-console", "network-requests", "largest-contentful-paint", "cumulative-layout-shift", "total-blocking-time", "render-blocking-insight", "target-size"],
      auditsMissing: ["render-blocking-resources", "font-size"],
      auditDetails: { "render-blocking-insight": { score: 1, scoreDisplayMode: "metricSavings", items: [] }, "target-size": audit(1) },
    };
  };
  const report = await runAudit({
    auditId: "healthy", target: `${ORIGIN}/`, userAgent: "TestBot", capabilities: { fetcher: store, renderEvidence: lighthouse13, now },
    // Pages of ~10 KB against a 120 KB budget: the crawl runs out of bytes before it runs out of pages.
    budget: { ...PUBLIC_BUDGET, maxPages: 16, maxTotalBytes: BUDGET },
    onProgress: (progress) => { stage = progress.stage; },
  });
  const check = (id: string) => report.checks.find((entry) => entry.checkId === id);

  it("lists no check that could not run, and the score is complete", () => {
    expect(report.coverage.pagesSkipped.some((entry) => entry.reason.includes("byte budget"))).toBe(true);
    expect(report.checks.filter((entry) => entry.status === "unknown").map((entry) => `${entry.checkId}: ${entry.unknownReason}`)).toEqual([]);
    expect(report.score).toMatchObject({ value: expect.any(Number), eligible: true });
    expect(report.score.reason).toBeUndefined();
  });
  it("compares product pages with the store's own product records", () => {
    expect(["sd.price.mismatch", "sd.availability.mismatch", "seo.description.thin"].map((id) => check(id)?.status)).toEqual(["pass", "pass", "pass"]);
    expect(check("sd.price.mismatch")?.counts.inspected).toBeGreaterThan(0);
  });
  it("reads Lighthouse 13's render-blocking insight", () => {
    expect(check("perf.render.blocking")).toMatchObject({ status: "pass", counts: { inspected: 4, unresolved: 0 } });
  });
  it("leaves the outbound hosts' robots.txt room after a crawl that spent its byte budget", () => {
    expect(check("link.external.broken")).toMatchObject({ status: "pass", counts: { skipped: 0 } });
  });
  it("crawls the German home page early and checks the pair both ways", () => {
    expect(report.coverage.inspectedUrls?.slice(0, 2)).toEqual([`${ORIGIN}/`, `${ORIGIN}/de`]);
    expect(check("i18n.hreflang.asymmetric")?.status).toBe("pass");
    expect(check("i18n.hreflang.asymmetric")?.counts.inspected).toBeGreaterThan(check("i18n.hreflang.asymmetric")?.counts.skipped ?? 0);
  });
  it("starts each template's PageSpeed run during the crawl, once", () => {
    expect(Object.keys(renderedDuring)).toHaveLength(4);
    expect(Object.values(renderedDuring)).toEqual(Array(4).fill(["crawl"]));
  });
  it("has no field-metric rows to show when Google has no field data", () => {
    expect(check("perf.lcp.field")?.status).toBe("not_applicable");
  });
  it("keeps measuring when one run fell back to the console-only run (2026-10-30 brooklinen.com, public-v9)", async () => {
    streamed = 0;
    let fellBack = false;
    const oneFallback = async (url: string): Promise<RenderEvidence> => {
      const run = await lighthouse13(url);
      if (fellBack) return run;
      fellBack = true;
      return { ...run, networkRequests: [], labs: {}, auditsPresent: ["errors-in-console"], auditsMissing: ["network-requests", "render-blocking-insight", "target-size"], auditDetails: {} };
    };
    const partial = await runAudit({
      auditId: "fallback", target: `${ORIGIN}/`, userAgent: "TestBot", capabilities: { fetcher: store, renderEvidence: oneFallback, now },
      budget: { ...PUBLIC_BUDGET, maxPages: 16, maxTotalBytes: BUDGET },
    });
    const status = (id: string) => partial.checks.find((entry) => entry.checkId === id)?.status;
    expect(["perf.image.large", "perf.script.count", "perf.render.blocking", "perf.lcp.lab", "mobile.tap.target"].map(status)).toEqual(Array(5).fill("pass"));
    expect(partial.checks.filter((entry) => entry.status === "unknown").map((entry) => `${entry.checkId}: ${entry.unknownReason}`)).toEqual([]);
    // The console-only run got a second, full run.
    expect(partial.checks.find((entry) => entry.checkId === "perf.lcp.lab")?.counts).toMatchObject({ inspected: 4, unresolved: 0 });
  });
  it("measures a template whose page always falls back to console only on another page of that kind (2026-10-30 allbirds.com, public-v11)", async () => {
    streamed = 0;
    const calls: string[] = [];
    const firstProduct = `${ORIGIN}${products[0]}`;
    const consoleOnly = async (url: string): Promise<RenderEvidence> => {
      calls.push(url);
      const run = await lighthouse13(url);
      // The first product page and the cart only ever get the console-only run; the cart has no other page.
      if (url !== firstProduct && !url.endsWith("/cart")) return run;
      return { ...run, networkRequests: [], labs: {}, auditsPresent: ["errors-in-console"], auditsMissing: ["network-requests", "largest-contentful-paint", "target-size"], auditDetails: {} };
    };
    const measured = await runAudit({
      auditId: "console-only", target: `${ORIGIN}/`, userAgent: "TestBot", capabilities: { fetcher: store, renderEvidence: consoleOnly, now },
      budget: { ...PUBLIC_BUDGET, maxPages: 16, maxTotalBytes: BUDGET },
    });
    const counts = (id: string) => measured.checks.find((entry) => entry.checkId === id)?.counts;
    // Two runs on the product page, then one on another product page; the cart keeps its console-only run.
    expect(calls.filter((url) => url === firstProduct)).toHaveLength(2);
    expect(calls.filter((url) => url.includes("/products/"))).toHaveLength(3);
    expect(calls.filter((url) => url.endsWith("/cart"))).toHaveLength(2);
    expect(counts("perf.lcp.lab")).toMatchObject({ inspected: 4, unresolved: 1 });
    expect(counts("js.console.error")).toMatchObject({ inspected: 4, unresolved: 0 });
    expect(measured.coverage.failedRenderPages).toEqual([]);
    expect(measured.checks.filter((entry) => entry.status === "unknown").map((entry) => entry.checkId)).toEqual([]);
  });
  it("does not count a run where Lighthouse found no tap targets to judge (2026-10-30 allbirds.com)", async () => {
    streamed = 0;
    const notApplicable = async (url: string): Promise<RenderEvidence> => {
      const run = await lighthouse13(url);
      return { ...run, auditDetails: { ...run.auditDetails, "target-size": { score: null, scoreDisplayMode: "notApplicable", items: [] } } };
    };
    const judged = await runAudit({
      auditId: "tap-na", target: `${ORIGIN}/`, userAgent: "TestBot", capabilities: { fetcher: store, renderEvidence: notApplicable, now },
      budget: { ...PUBLIC_BUDGET, maxPages: 16, maxTotalBytes: BUDGET },
    });
    expect(judged.checks.find((entry) => entry.checkId === "mobile.tap.target")).toMatchObject({ status: "not_applicable", counts: { inspected: 0, unresolved: 0 } });
  });
  it("checks the store's real-visitor data once, however many runs carried it", async () => {
    streamed = 0;
    const withField = async (url: string): Promise<RenderEvidence> => ({ ...(await lighthouse13(url)), fieldMetrics: { url: ORIGIN, lcpMs: 3100, inpMs: 150, cls: 0.02 } });
    const fieldReport = await runAudit({
      auditId: "field", target: `${ORIGIN}/`, userAgent: "TestBot", capabilities: { fetcher: store, renderEvidence: withField, now },
      budget: { ...PUBLIC_BUDGET, maxPages: 16, maxTotalBytes: BUDGET },
    });
    const field = (id: string) => fieldReport.checks.find((entry) => entry.checkId === id);
    expect(field("perf.lcp.field")).toMatchObject({ status: "fail", counts: { inspected: 1, failed: 1 } });
    expect(field("perf.lcp.field")?.findings[0].evidence[0].detail).toContain("whole store");
    expect(field("perf.inp.field")?.status).toBe("pass");
  });
  it("has no row for a metric Google does not publish for the store (2026-10-30 morgenfreude.com, no INP)", async () => {
    streamed = 0;
    const noInp = async (url: string): Promise<RenderEvidence> => ({ ...(await lighthouse13(url)), fieldMetrics: { url: ORIGIN, lcpMs: 2100, cls: 0.02 } });
    const fieldReport = await runAudit({
      auditId: "no-inp", target: `${ORIGIN}/`, userAgent: "TestBot", capabilities: { fetcher: store, renderEvidence: noInp, now },
      budget: { ...PUBLIC_BUDGET, maxPages: 16, maxTotalBytes: BUDGET },
    });
    const field = (id: string) => fieldReport.checks.find((entry) => entry.checkId === id);
    expect(field("perf.inp.field")).toMatchObject({ status: "not_applicable", counts: { inspected: 0, unresolved: 0 } });
    expect(field("perf.lcp.field")).toMatchObject({ status: "pass", counts: { inspected: 1 } });
  });
  it("gives a failed page a second run, then another page of the same template", async () => {
    streamed = 0;
    const calls: string[] = [];
    const firstProduct = `${ORIGIN}${products[0]}`;
    const flaky = async (url: string): Promise<RenderEvidence> => {
      calls.push(url);
      // The first product page always fails (too heavy for Lighthouse); the home page fails once.
      if (url === firstProduct || (url === `${ORIGIN}/` && calls.filter((entry) => entry === url).length === 1)) throw new Error("PageSpeed returned 500");
      return lighthouse13(url);
    };
    const retried = await runAudit({
      auditId: "retry", target: `${ORIGIN}/`, userAgent: "TestBot", capabilities: { fetcher: store, renderEvidence: flaky, now },
      budget: { ...PUBLIC_BUDGET, maxPages: 16, maxTotalBytes: BUDGET },
    });
    expect(retried.checks.find((entry) => entry.checkId === "audit.template.coverage")?.status).toBe("pass");
    expect(retried.score.eligible).toBe(true);
    // The home page: the run started during the crawl failed, the render stage's second run passed.
    expect(calls.filter((url) => url === `${ORIGIN}/`)).toHaveLength(2);
    // The product page: two runs on the page, then one on another product page. Never more.
    expect(calls.filter((url) => url === firstProduct)).toHaveLength(2);
    expect(calls.filter((url) => url.includes("/products/"))).toHaveLength(3);
    expect(retried.coverage.failedRenderPages).toEqual([]);
  });
  it("counts a drawer cart's run for the cart, and says why a run failed without naming the page", async () => {
    streamed = 0;
    const drawer = async (url: string): Promise<RenderEvidence> => {
      if (url.includes("/products/")) throw new Error(`PageSpeed returned 500 for ${url}`);
      const run = await lighthouse13(url);
      return url.endsWith("/cart") ? { ...run, url: `${ORIGIN}/?openCartDrawer=true` } : run;
    };
    const drawerReport = await runAudit({
      auditId: "drawer", target: `${ORIGIN}/`, userAgent: "TestBot", capabilities: { fetcher: store, renderEvidence: drawer, now },
      budget: { ...PUBLIC_BUDGET, maxPages: 16, maxTotalBytes: BUDGET },
    });
    expect(drawerReport.checks.find((entry) => entry.checkId === "audit.template.coverage")?.unknownReason).toBe("No completed HTML and console evidence for required templates: product");
    expect(toPublicSummary(drawerReport).coverage.failedRenderPages).toEqual([{ url: "", reason: "PageSpeed returned 500 for a page" }]);
  });
});

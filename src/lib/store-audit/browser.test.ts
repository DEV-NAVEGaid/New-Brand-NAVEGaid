import { createServer, type Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { request, type APIRequestContext, type Route } from "playwright";
import type { HttpFetcher } from "../audit/types";
import { createBrowserAuditRenderer, isReadOnlyBrowserRequest } from "./browser";

const fixture = vi.hoisted(() => ({ origin: "", requests: [] as string[], api: null as APIRequestContext | null }));
// Only the upstream transport is replaced. Chromium, DOM, console, routes and screenshots are real.
vi.mock("playwright", async (importOriginal) => {
  const actual = await importOriginal<typeof import("playwright")>();
  return { ...actual, chromium: {
    executablePath: actual.chromium.executablePath.bind(actual.chromium),
    launch: async (options: Parameters<typeof actual.chromium.launch>[0]) => {
      const browser = await actual.chromium.launch(options);
      const newContext = browser.newContext.bind(browser);
      browser.newContext = async (settings) => {
        const context = await newContext(settings);
        const register = context.route.bind(context);
        context.route = async (url, handler, registrationOptions) => register(url, async (route) => {
          const patched = new Proxy(route, { get(target, property) {
            if (property === "fetch") return async () => {
              const destination = new URL(target.request().url());
              fixture.requests.push(destination.pathname);
              return fixture.api!.get(`${fixture.origin}${destination.pathname}${destination.search}`, { maxRedirects: 0 });
            };
            const value = Reflect.get(target, property);
            return typeof value === "function" ? value.bind(target) : value;
          } });
          await (handler as (route: Route) => Promise<void>)(patched);
        }, registrationOptions);
        return context;
      };
      return browser;
    },
  } };
});
const fetcher: HttpFetcher = {
  async fetchText(url) { return { url, status: 200, headers: {}, body: "User-agent: *\nDisallow: /denied.png\n", bytes: 48, redirectChain: [] }; },
  async probe() { return { status: 200, redirectChain: [] }; },
};

describe("read-only browser scope", () => {
  it("allows store pages and rejects mutations, credentials, checkout, local hosts and schemes", () => {
    expect(isReadOnlyBrowserRequest("https://shop.example/cart", "GET")).toBe(true);
    for (const [url, method] of [["https://shop.example/cart/add.js", "GET"], ["https://shop.example/products/a", "POST"], ["https://shop.example/checkout", "GET"], ["https://shop.example/account/login", "GET"], ["http://127.0.0.1/", "GET"], ["https://name:secret@shop.example/", "GET"], ["file:///secret", "GET"]]) expect(isReadOnlyBrowserRequest(url, method)).toBe(false);
  });
});

describe.runIf(process.env.SQA_BROWSER_TESTS === "1")("real Chromium fixture capture", () => {
  let server: Server;
  beforeAll(async () => {
    server = createServer((incoming, outgoing) => {
      if (incoming.url?.startsWith("/redirect")) { outgoing.writeHead(302, { location: "https://shop.example/cart/add.js" }); outgoing.end(); return; }
      const blocked = incoming.url?.startsWith("/blocked");
      outgoing.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      outgoing.end(`<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}#wide{width:800px}#tiny{font-size:9px}button{padding:0;width:10px;height:10px;border:0}#b{position:absolute;left:12px;top:60px}</style></head><body><div id="wide">Product grid</div><p id="tiny">Small product text</p><button id="a">a</button><button id="b">b</button><script>console.error("Fixture store error");${blocked ? 'fetch("http://127.0.0.1/metadata").catch(()=>{});fetch("/cart/add.js").catch(()=>{});fetch("/denied.png").catch(()=>{});' : ""}</script></body></html>`);
    });
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Fixture server failed to bind");
    fixture.origin = `http://127.0.0.1:${address.port}`;
    fixture.api = await request.newContext();
  });
  afterAll(async () => {
    await fixture.api?.dispose();
    await new Promise<void>((done, reject) => server.close((error) => error ? reject(error) : done()));
  });
  it("captures mobile and desktop geometry, console signatures and private JPEG refs", async () => {
    const renderer = await createBrowserAuditRenderer({ target: "https://shop.example", userAgent: "FixtureBot/1.0", fetcher, screenshotSink: async (capture) => `private/${capture.strategy}.jpg` });
    try {
      const evidence = await renderer.renderEvidence("https://shop.example/");
      expect(evidence.consoleErrors[0].description).toBe("Fixture store error");
      expect(evidence.browser?.geometry.scrollWidth).toBeGreaterThan(390);
      expect(evidence.browser?.geometry.smallText).toContainEqual(expect.objectContaining({ selector: "#tiny", fontSize: 9 }));
      expect(evidence.browser?.geometry.smallTapTargets.length).toBe(2);
      expect(evidence.screenshots).toHaveLength(2);
      expect(evidence.additionalViews?.[0].browser?.viewport.strategy).toBe("desktop");
      expect(renderer.captures.every((capture) => capture.bytes[0] === 0xff && capture.bytes[1] === 0xd8)).toBe(true);
      expect(evidence.auditsMissing).toContain("network-requests");
    } finally { await renderer.close(); }
  }, 30_000);
  it("marks security-blocked resources incomplete and suppresses induced console defects", async () => {
    fixture.requests.length = 0;
    const renderer = await createBrowserAuditRenderer({ target: "https://shop.example", userAgent: "FixtureBot/1.0", fetcher });
    try {
      const capture = await renderer.capture("https://shop.example/blocked", "mobile");
      expect(capture.evidence.browser?.blockedRequests).toBeGreaterThanOrEqual(3);
      expect(capture.evidence.browser?.incompleteReason).toContain("blocked");
      expect(capture.evidence.consoleErrors).toEqual([]);
      expect(capture.evidence.auditsMissing).toContain("errors-in-console");
      expect(fixture.requests).not.toContain("/cart/add.js");
      expect(fixture.requests).not.toContain("/metadata");
      expect(fixture.requests).not.toContain("/denied.png");
    } finally { await renderer.close(); }
  }, 30_000);
  it("blocks redirects before they can reach a mutating GET endpoint", async () => {
    fixture.requests.length = 0;
    const renderer = await createBrowserAuditRenderer({ target: "https://shop.example", userAgent: "FixtureBot/1.0", fetcher });
    try {
      await expect(renderer.capture("https://shop.example/redirect", "mobile")).rejects.toThrow();
      expect(fixture.requests).toEqual(["/redirect"]);
    } finally { await renderer.close(); }
  }, 30_000);
});

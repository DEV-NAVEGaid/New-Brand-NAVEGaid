import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { load } from "cheerio";
import { loadRobots, type RobotsRules } from "../audit/crawl";
import { validateTarget } from "../audit/targets";
import type { FetchResponse, HttpFetcher, RenderEvidence, ScreenshotReference } from "../audit/types";
import { createBrowserProxy } from "./browser-proxy";

export type BrowserStrategy = "mobile" | "desktop" | "tablet";
export interface BrowserCapture {
  readonly url: string;
  readonly strategy: BrowserStrategy;
  readonly bytes: Buffer;
  readonly mimeType: "image/jpeg";
  readonly observedAt: string;
  readonly evidence: RenderEvidence;
  readonly text: string;
}
export interface BrowserAuditOptions {
  readonly target: string;
  readonly fetcher: HttpFetcher;
  readonly userAgent: string;
  readonly previewThemeId?: string;
  readonly storefrontPassword?: string;
  readonly maxScreenshots?: number;
  readonly screenshotSink?: (capture: BrowserCapture) => Promise<string>;
}

export function isBrowserAuditConfigured(): boolean {
  return process.env.STORE_AUDIT_BROWSER_ENABLED === "1";
}

/** GET endpoints which mutate carts or enter account/checkout flows are excluded too. */
export function isReadOnlyBrowserRequest(url: string, method: string): boolean {
  const target = validateTarget(url);
  if (!target.ok || !["GET", "HEAD"].includes(method)) return false;
  let pathname = target.url.pathname;
  try {
    for (let depth = 0; depth < 3; depth++) {
      const decoded = decodeURIComponent(pathname);
      if (decoded === pathname) break;
      pathname = decoded;
    }
  } catch { return false; }
  return !/(?:^|\/)(?:checkout|checkouts|account|admin)(?:\/|$)|\/cart\/(?:add|change|clear|update)(?:\.|\/|$)/i.test(pathname);
}

const VIEWPORTS = {
  mobile: { width: 390, height: 844 },
  desktop: { width: 1440, height: 1000 },
  tablet: { width: 768, height: 1024 },
} as const;

/** A private browser session: pinned public DNS, bounded IO, read-only storefront access. */
export async function createBrowserAuditRenderer(options: BrowserAuditOptions) {
  const target = validateTarget(options.target);
  if (!target.ok) throw new Error(`Invalid browser target: ${target.reason}`);
  if (options.storefrontPassword && target.url.protocol !== "https:") throw new Error("Storefront authentication requires HTTPS");
  if (options.previewThemeId && !/^\d+$/.test(options.previewThemeId)) throw new Error("Invalid preview theme ID");
  const channel = process.env.STORE_AUDIT_BROWSER_CHANNEL;
  if (channel && !["chrome", "chromium", "msedge"].includes(channel)) throw new Error("Unsupported audit browser channel");
  const origin = target.origin;
  const proxy = await createBrowserProxy({ maxBytes: 64 * 1024 * 1024, timeoutMs: 25_000 });
  let browser: Browser;
  try {
    browser = await chromium.launch({
      headless: true, chromiumSandbox: true, proxy: { server: proxy.url, bypass: "<-loopback>" },
      ...(channel ? { channel } : {}),
      timeout: 30_000,
      args: ["--disable-quic", "--force-webrtc-ip-handling-policy=disable_non_proxied_udp", "--disable-background-networking"],
    });
  } catch (error) { await proxy.close(); throw error; }
  const contexts = new Map<BrowserStrategy, BrowserContext>();
  const captures: BrowserCapture[] = [];
  const pending = new Map<string, Promise<BrowserCapture>>();
  const robots = new Map<string, Promise<RobotsRules>>();
  const startedAt = Date.now();
  const maxScreenshots = Math.min(12, Math.max(0, options.maxScreenshots ?? 8));
  let screenshotBytes = 0;
  let blockedWebSockets = 0;
  let browserPolicyBlocks = 0;
  const allowedPages = new Set<Page>();
  let closed = false;
  let queue: Promise<unknown> = Promise.resolve();
  const rulesFor = (site: string) => {
    if (!robots.has(site) && robots.size >= 24) throw new Error("Browser robots host budget exhausted");
    if (!robots.has(site)) robots.set(site, loadRobots({ origin: site, fetcher: options.fetcher, userAgent: options.userAgent }));
    return robots.get(site)!;
  };
  function enforceExecutionBudget(): void {
    if (closed) throw new Error("Browser session is closed");
    if (Date.now() - startedAt > 180_000) {
      const error = new Error("Browser worker slice exhausted; resume from checkpoint");
      error.name = "AuditYieldError";
      throw error;
    }
  }

  async function contextFor(strategy: BrowserStrategy): Promise<BrowserContext> {
    const previous = contexts.get(strategy);
    if (previous) return previous;
    const context = await browser.newContext({
      userAgent: options.userAgent, viewport: VIEWPORTS[strategy], isMobile: strategy === "mobile",
      hasTouch: strategy !== "desktop", serviceWorkers: "block", acceptDownloads: false,
    });
    // Password access grants a session only. Never retain password-bearing markup as evidence.
    if (options.storefrontPassword) {
      try {
        const passwordUrl = `${origin}/password`;
        if (!(await rulesFor(origin)).isAllowed(passwordUrl)) throw new Error("Storefront authentication is excluded by robots.txt");
        const login = await context.request.get(passwordUrl, { maxRedirects: 0, timeout: 20_000 });
        let fields: Record<string, string>;
        try {
          const markup = await login.body();
          if (markup.length > 512_000) throw new Error("Storefront authentication markup exceeded its byte budget");
          const $ = load(markup.toString("utf8"));
          const form = $("form").filter((_index, element) => {
            try { return new URL($(element).attr("action") ?? "", passwordUrl).href === passwordUrl; } catch { return false; }
          }).first();
          if (!form.find('input[name="password"]').length) throw new Error("Storefront password form is unavailable");
          fields = Object.fromEntries(form.find('input[type="hidden"][name]').toArray().slice(0, 20).map((element) => [$(element).attr("name")!, ($(element).attr("value") ?? "").slice(0, 4096)]));
        } finally { await login.dispose(); }
        // Native auth request avoids exposing credentials to storefront JavaScript.
        const response = await context.request.post(passwordUrl, { form: { ...fields, password: options.storefrontPassword }, maxRedirects: 0, timeout: 20_000 });
        try {
          const location = response.headers().location;
          const redirect = location ? new URL(location, passwordUrl) : null;
          if (![302, 303].includes(response.status()) || !redirect || redirect.origin !== origin || redirect.pathname === "/password" || !isReadOnlyBrowserRequest(redirect.href, "GET")) throw new Error("Storefront authentication was not accepted");
        } finally { await response.dispose(); }
      } catch (error) {
        await context.close();
        throw error;
      }
    }
    await context.route("**/*", async (route) => {
      try {
        const request = route.request();
        const destination = new URL(request.url());
        let allowed = isReadOnlyBrowserRequest(request.url(), request.method()) && (await rulesFor(destination.origin)).isAllowed(request.url());
        if (allowed && request.isNavigationRequest()) allowed = destination.origin === origin && allowedPages.has(request.frame().page());
        if (!allowed) { browserPolicyBlocks++; await route.abort("blockedbyclient"); return; }
        // Playwright otherwise follows redirect hops without invoking its route guard again.
        const response = await route.fetch({ maxRedirects: 0, timeout: 20_000 });
        try {
          if ([301, 302, 303, 307, 308].includes(response.status())) { browserPolicyBlocks++; await route.abort("blockedbyclient"); return; }
          await route.fulfill({ response });
        } finally { await response.dispose(); }
      } catch {
        browserPolicyBlocks++;
        await route.abort("blockedbyclient").catch(() => undefined);
      }
    });
    await context.routeWebSocket("**/*", (socket) => { blockedWebSockets++; socket.close(); });
    contexts.set(strategy, context);
    return context;
  }

  async function capturePage(url: string, strategy: BrowserStrategy): Promise<BrowserCapture> {
    enforceExecutionBudget();
    const destination = validateTarget(url);
    if (!destination.ok || destination.origin !== origin || !isReadOnlyBrowserRequest(url, "GET")) throw new Error("Browser navigation is outside the read-only audit scope");
    if (!(await rulesFor(origin)).isAllowed(url)) throw new Error("Browser navigation is excluded by robots.txt");
    const context = await contextFor(strategy);
    const page = await context.newPage();
    allowedPages.add(page);
    const proxyBlocksBefore = proxy.blockedRequests;
    const webSocketBlocksBefore = blockedWebSockets;
    const policyBlocksBefore = browserPolicyBlocks;
    const consoleErrors: RenderEvidence["consoleErrors"][number][] = [];
    const networkRequests: RenderEvidence["networkRequests"][number][] = [];
    const networkWork: Promise<void>[] = [];
    let blockedRequests = 0;
    let incompleteReason: string | undefined;
    page.on("console", (message) => {
      if (message.type() !== "error") return;
      if (consoleErrors.length >= 100) { incompleteReason = "Console evidence exceeded its capture limit"; return; }
      const location = message.location();
      consoleErrors.push({ source: "console", description: message.text().slice(0, 2000), ...(location.url ? { sourceLocation: { url: location.url, line: location.lineNumber, column: location.columnNumber } } : {}) });
    });
    page.on("pageerror", (error) => {
      if (consoleErrors.length < 100) consoleErrors.push({ source: "exception", description: error.message.slice(0, 2000) });
      else incompleteReason = "Exception evidence exceeded its capture limit";
    });
    page.on("response", (response) => {
      if (networkWork.length >= 1000) { incompleteReason = "Network evidence exceeded its capture limit"; return; }
      networkWork.push((async () => {
        try {
          if (await response.finished()) throw new Error("Resource request failed");
          const sizes = await response.request().sizes();
          const resourceType = response.request().resourceType();
          networkRequests.push({ url: response.url(), statusCode: response.status(), mimeType: response.headers()["content-type"] ?? "", resourceType: resourceType === "xhr" ? "XHR" : resourceType[0].toUpperCase() + resourceType.slice(1), transferSize: sizes.responseBodySize + sizes.responseHeadersSize });
        } catch { incompleteReason = "Some network transfers could not be measured"; }
      })());
    });
    try {
      const navigation = new URL(url);
      if (options.previewThemeId) navigation.searchParams.set("preview_theme_id", options.previewThemeId);
      const response = await page.goto(navigation.href, { waitUntil: "domcontentloaded", timeout: 25_000 });
      if (!response || response.status() < 200 || response.status() >= 400 || new URL(page.url()).pathname === "/password") throw new Error("Browser did not reach an inspectable storefront page");
      await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => { incompleteReason = "Page did not become network-idle within the observation window"; });
      if (networkWork.length) {
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          await Promise.race([Promise.all(networkWork), new Promise<void>((done) => { timer = setTimeout(() => { incompleteReason = "Network observation window ended before every resource completed"; done(); }, 5_000); })]);
        } finally { if (timer) clearTimeout(timer); }
      }
      const dom = await page.evaluate(() => {
        const selector = (element: Element): string => {
          if (element.id) return `#${CSS.escape(element.id)}`;
          const parts: string[] = [];
          let current: Element | null = element;
          for (let depth = 0; current && depth < 5; depth++, current = current.parentElement) {
            const tag = current.tagName.toLowerCase();
            const siblings = current.parentElement ? Array.from(current.parentElement.children).filter((sibling) => sibling.tagName === current!.tagName) : [current];
            parts.unshift(`${tag}:nth-of-type(${siblings.indexOf(current) + 1})`);
          }
          return parts.join(" > ");
        };
        const all = Array.from(document.body?.querySelectorAll("*") ?? []);
        const elements = all.slice(0, 5000);
        const visible = (element: Element) => {
          const style = getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          return style.visibility !== "hidden" && style.display !== "none" && rect.width > 0 && rect.height > 0;
        };
        const targets = elements.filter((element) => element.matches('a[href],button,input:not([type="hidden"]),select,textarea,[role="button"]') && visible(element));
        const overflowElements = elements.filter((element) => {
          if (!visible(element)) return false;
          const rect = element.getBoundingClientRect();
          return rect.left < -1 || rect.right > innerWidth + 1;
        }).slice(0, 100).map((element) => { const rect = element.getBoundingClientRect(); return { selector: selector(element), x: rect.x, width: rect.width }; });
        const smallText = elements.filter((element) => visible(element) && Array.from(element.childNodes).some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) && parseFloat(getComputedStyle(element).fontSize) < 12)
          .slice(0, 100).map((element) => ({ selector: selector(element), fontSize: parseFloat(getComputedStyle(element).fontSize), text: element.textContent?.trim().slice(0, 160) ?? "" }));
        const smallTapTargets = targets.filter((element) => { const rect = element.getBoundingClientRect(); return rect.width < 24 || rect.height < 24; }).slice(0, 100).map((element) => {
          const rect = element.getBoundingClientRect();
          const center = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
          const spacingExempt = targets.every((other) => {
            if (other === element) return true;
            const otherRect = other.getBoundingClientRect();
            if (otherRect.width < 24 || otherRect.height < 24) return Math.hypot(center.x - (otherRect.x + otherRect.width / 2), center.y - (otherRect.y + otherRect.height / 2)) >= 24;
            return Math.hypot(Math.max(otherRect.left - center.x, 0, center.x - otherRect.right), Math.max(otherRect.top - center.y, 0, center.y - otherRect.bottom)) >= 12;
          });
          return { selector: selector(element), width: rect.width, height: rect.height, spacingExempt, inlineTextExempt: element.tagName === "A" && getComputedStyle(element).display === "inline" && !!element.closest("p,li,blockquote") };
        });
        return { html: document.documentElement.outerHTML.slice(0, 1_000_000), text: document.body?.innerText.slice(0, 32_000) ?? "", truncated: all.length > 5000 || document.documentElement.outerHTML.length > 1_000_000, geometry: { scrollWidth: document.documentElement.scrollWidth, viewportWidth: innerWidth, overflowElements, smallText, smallTapTargets } };
      });
      if (dom.truncated) incompleteReason = "DOM evidence exceeded its capture limit";
      blockedRequests += proxy.blockedRequests - proxyBlocksBefore + blockedWebSockets - webSocketBlocksBefore + browserPolicyBlocks - policyBlocksBefore;
      if (blockedRequests) incompleteReason = "Requests were blocked by the read-only security policy";
      const observedAt = new Date().toISOString();
      let bytes: Buffer = Buffer.alloc(0);
      if (captures.filter((capture) => capture.bytes.length).length < maxScreenshots) {
        bytes = await page.screenshot({ type: "jpeg", quality: 65, fullPage: false, timeout: 5_000 });
        if (bytes.length > 1_000_000 || screenshotBytes + bytes.length > maxScreenshots * 1_000_000) bytes = Buffer.alloc(0);
        screenshotBytes += bytes.length;
      }
      const finalUrl = new URL(page.url());
      finalUrl.searchParams.delete("preview_theme_id");
      const evidence: RenderEvidence = {
        url: finalUrl.href, requestedUrl: url, strategy: strategy === "tablet" ? "desktop" : strategy,
        lighthouseVersion: "not-applicable: direct Chromium DOM capture", fetchedAt: observedAt,
        consoleErrors: blockedRequests ? [] : consoleErrors,
        networkRequests, labs: {}, auditsPresent: incompleteReason ? [] : ["errors-in-console"],
        auditsMissing: incompleteReason ? ["errors-in-console", "network-requests"] : ["network-requests"],
        browser: { viewport: { ...VIEWPORTS[strategy], strategy }, html: dom.html, text: dom.text, geometry: dom.geometry, blockedRequests, ...(incompleteReason ? { incompleteReason } : {}), ...(bytes.length ? { screenshot: { ...VIEWPORTS[strategy], mimeType: "image/jpeg" as const } } : {}) },
      };
      const capture: BrowserCapture = { url, strategy, bytes, mimeType: "image/jpeg", observedAt, evidence, text: dom.text };
      if (bytes.length && options.screenshotSink) {
        const ref = await options.screenshotSink(capture);
        const saved = { ...capture, evidence: { ...evidence, browser: { ...evidence.browser!, screenshot: { ...evidence.browser!.screenshot!, ref } } } };
        captures.push(saved);
        return saved;
      }
      captures.push(capture);
      return capture;
    } finally { allowedPages.delete(page); await page.close(); }
  }

  function capture(url: string, strategy: BrowserStrategy = "mobile"): Promise<BrowserCapture> {
    const key = `${strategy}:${url}`;
    const existing = pending.get(key);
    if (existing) return existing;
    const task = queue.then(() => capturePage(url, strategy));
    queue = task.catch(() => undefined);
    pending.set(key, task);
    return task;
  }

  let sessionQueue: Promise<unknown> = Promise.resolve();
  let lastSessionRequest = 0;
  async function sessionRequest(url: string, method: "GET" | "HEAD", requestOptions: { readonly maxBytes?: number; readonly isAllowed?: (url: string) => boolean | Promise<boolean> } = {}): Promise<FetchResponse> {
    const task = sessionQueue.then(async () => {
      let destination = new URL(url);
      const redirectChain: string[] = [];
      const context = await contextFor("mobile");
      for (let hop = 0; hop <= 5; hop++) {
        enforceExecutionBudget();
        if (destination.origin !== origin || !isReadOnlyBrowserRequest(destination.href, method)) throw new Error("Authenticated request left the read-only storefront scope");
        const identity = new URL(destination);
        identity.searchParams.delete("preview_theme_id");
        if (requestOptions.isAllowed && !await requestOptions.isAllowed(identity.href)) throw new Error("Authenticated redirect is excluded by robots.txt");
        if (options.previewThemeId) destination.searchParams.set("preview_theme_id", options.previewThemeId);
        const delay = 200 - (Date.now() - lastSessionRequest);
        if (delay > 0) await new Promise<void>((done) => setTimeout(done, delay));
        lastSessionRequest = Date.now();
        const response = await context.request.fetch(destination.href, { method, maxRedirects: 0, timeout: 20_000, failOnStatusCode: false });
        try {
          const status = response.status();
          const headers = response.headers();
          if ([301, 302, 303, 307, 308].includes(status) && headers.location) {
            redirectChain.push(identity.href);
            destination = new URL(headers.location, destination);
            continue;
          }
          const maxBytes = requestOptions.maxBytes ?? 2 * 1024 * 1024;
          if (Number(headers["content-length"]) > maxBytes) throw new Error("Authenticated response exceeded its byte budget");
          const body = method === "HEAD" ? Buffer.alloc(0) : await response.body();
          if (body.length > maxBytes) throw new Error("Authenticated response exceeded its byte budget");
          if (identity.pathname === "/password" || /<input[^>]+name=["']password["']/i.test(body.toString("utf8"))) throw new Error("Storefront authentication was not accepted");
          return { url: identity.href, status, headers, body: body.toString("utf8"), bytes: body.length, redirectChain, fetchedAt: new Date().toISOString() };
        } finally { await response.dispose(); }
      }
      throw new Error("Authenticated response exceeded its redirect budget");
    });
    sessionQueue = task.catch(() => undefined);
    return task;
  }
  const sessionFetcher: HttpFetcher = {
    async fetchText(url, requestOptions) {
      const destination = new URL(url);
      // Robots and sitemaps remain public crawler policy; external hosts never receive this session.
      if (destination.origin !== origin || destination.pathname === "/robots.txt" || /sitemap[^/]*\.xml$/i.test(destination.pathname)) return options.fetcher.fetchText(url, requestOptions);
      return sessionRequest(url, "GET", requestOptions);
    },
    async probe(url, method, requestOptions) {
      if (new URL(url).origin !== origin) return options.fetcher.probe(url, method, requestOptions);
      const response = await sessionRequest(url, method, { ...requestOptions, maxBytes: 2 * 1024 * 1024 });
      return { status: response.status, redirectChain: response.redirectChain, finalUrl: response.url, contentType: response.headers["content-type"] };
    },
  };
  return {
    capture, captures, fetcher: sessionFetcher,
    async renderEvidence(url: string): Promise<RenderEvidence> {
      const mobile = await capture(url, "mobile");
      // A desktop failure remains visible to callers rather than pretending both views were inspected.
      const desktop = await capture(url, "desktop");
      const screenshots: ScreenshotReference[] = [mobile, desktop].flatMap((item) => {
        const ref = item.evidence.browser?.screenshot?.ref;
        return ref ? [{ url: item.url, strategy: item.strategy, observedAt: item.observedAt, ref, text: item.text.slice(0, 12_000) }] : [];
      });
      return { ...mobile.evidence, screenshots, additionalViews: [desktop.evidence] };
    },
    async close(): Promise<void> {
      if (closed) return;
      closed = true;
      try { await browser.close(); } finally { await proxy.close(); }
    },
  };
}

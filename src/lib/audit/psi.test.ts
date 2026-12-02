import { describe, expect, it, vi } from "vitest";
import { createPsiRenderer, mapPsiResponse } from "./psi";

const now = () => new Date("2026-10-29T12:00:00Z");
const lighthouse = (full: boolean) => ({
  lighthouseResult: {
    audits: {
      "errors-in-console": { details: { items: [] } },
      ...(full ? { "network-requests": { details: { items: [] } } } : {}),
    },
  },
});
const sleep = (ms: number, signal?: AbortSignal | null) => new Promise<void>((resolve, reject) => {
  const timer = setTimeout(resolve, ms);
  signal?.addEventListener("abort", () => { clearTimeout(timer); reject(signal.reason); });
});
/** Answers full runs (four categories) per `full`, and the console-only run (best-practices) per `consoleAnswer`. */
const renderer = (full: readonly (number | "hang")[], options: { timeoutMs?: number; consoleAnswer?: number } = {}) => {
  const calls: string[] = [];
  const fetchImpl = vi.fn(async (input: string, init?: RequestInit) => {
    const isFull = new URL(input).searchParams.getAll("category").length > 1;
    calls.push(isFull ? "full" : "console");
    const answer = isFull ? full[calls.filter((call) => call === "full").length - 1] ?? 200 : options.consoleAnswer ?? 200;
    if (answer === "hang") await sleep(60_000, init?.signal);
    const status = answer === "hang" ? 200 : answer;
    return new Response(JSON.stringify(status === 200 ? lighthouse(isFull) : { error: { message: `Lighthouse failed ${status}` } }), { status });
  });
  const render = createPsiRenderer({ apiKey: "k", now, fetchImpl: fetchImpl as unknown as typeof fetch, timeoutMs: options.timeoutMs });
  const count = (kind: string) => calls.filter((call) => call === kind).length;
  return { count, render };
};

describe("PageSpeed renderer", () => {
  it("keeps the full run, and retries its 5xx once within the deadline", async () => {
    const { count, render } = renderer([500, 200]);
    expect((await render("https://shop.test/"))?.auditsPresent).toContain("network-requests");
    expect([count("full"), count("console")]).toEqual([2, 1]);
  });
  it("falls back to the console-only run when the full run keeps failing, so the required console check still has evidence", async () => {
    const { count, render } = renderer([500, 503]);
    expect((await render("https://shop.test/"))?.auditsPresent).toEqual(["errors-in-console"]);
    expect([count("full"), count("console")]).toEqual([2, 1]);
  });
  it("uses the console-only run when a slow full run runs out of time", async () => {
    const { render } = renderer(["hang"], { timeoutMs: 300 });
    expect((await render("https://shop.test/"))?.auditsPresent).toEqual(["errors-in-console"]);
  });
  it("never spends more than three requests on a page, and never retries the console-only run", async () => {
    const { count, render } = renderer([500, 500], { consoleAnswer: 500 });
    await expect(render("https://shop.test/")).rejects.toThrow("Lighthouse failed 500");
    expect([count("full"), count("console")]).toEqual([2, 1]);
  });
  it("does not repeat a request PageSpeed refused itself", async () => {
    const { count, render } = renderer([400], { consoleAnswer: 400 });
    await expect(render("https://shop.test/")).rejects.toThrow("Lighthouse failed 400");
    expect(count("full")).toBe(1);
  });
  it("attributes a run to the document Lighthouse loaded, not an address the theme rewrote", () => {
    const evidence = mapPsiResponse("https://shop.test/products/a", "mobile", { lighthouseResult: {
      requestedUrl: "https://shop.test/products/a", mainDocumentUrl: "https://shop.test/products/a",
      finalDisplayedUrl: "https://shop.test/products/a?quantity=1", audits: { "errors-in-console": { details: { items: [] } } },
    } }, now().toISOString());
    expect(evidence?.url).toBe("https://shop.test/products/a");
  });
});

describe("real-visitor field data", () => {
  const field = (id: string, lcp: number) => ({ id, metrics: { LARGEST_CONTENTFUL_PAINT_MS: { percentile: lcp }, CUMULATIVE_LAYOUT_SHIFT_SCORE: { percentile: 5 } } });
  it("uses the page's own data, else the store's under the store's address (2026-10-30 allbirds.com)", () => {
    const page = "https://shop.test/products/a";
    const own = mapPsiResponse(page, "mobile", { ...lighthouse(true), loadingExperience: field(page, 2100), originLoadingExperience: field("https://shop.test", 3100) }, now().toISOString());
    expect(own?.fieldMetrics).toMatchObject({ url: page, lcpMs: 2100, cls: 0.05 });
    // PageSpeed answers a quiet page with the origin's data, under the origin's id.
    const store = mapPsiResponse(page, "mobile", { ...lighthouse(true), loadingExperience: field("https://shop.test", 3100), originLoadingExperience: field("https://shop.test", 3100) }, now().toISOString());
    expect(store?.fieldMetrics).toMatchObject({ url: "https://shop.test", lcpMs: 3100 });
    const otherStore = mapPsiResponse(page, "mobile", { ...lighthouse(true), originLoadingExperience: field("https://other.test", 3100) }, now().toISOString());
    expect(otherStore?.fieldMetrics).toBeUndefined();
  });
});

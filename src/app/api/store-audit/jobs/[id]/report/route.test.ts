import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
const state = vi.hoisted(() => ({ authorized: true, unlocked: false, complete: true, fail: false }));
vi.mock("@/lib/store-audit/server", () => ({
  readStoreAuditToken: (request: NextRequest) => request.headers.get("x-store-audit-token") ?? "",
  getAuthorizedAudit: async (_id: string, token: string) => state.authorized && token === "test-token" ? { record: { unlocked: state.unlocked, locale: "en", status: state.complete ? "complete" : "running", reportPath: state.complete ? "private/report.json" : undefined } } : null,
  readReport: async () => { if (state.fail) throw new Error("Storage unavailable"); return { findings: [{ title: "exact private evidence" }] }; },
}));
vi.mock("@/lib/store-audit/report-html", () => ({ renderAuditReportHtml: () => "<!doctype html><html><body>private evidence</body></html>" }));
vi.mock("@/lib/monitoring/logger", () => ({ createLogger: () => ({ error: vi.fn() }) }));
import { GET } from "./route";
const params = { params: Promise.resolve({ id: "12345678-1234-1234-1234-123456789abc" }) };
function request(format = "json", token = "test-token") { return new NextRequest(`https://navegaid.test/api/store-audit/jobs/12345678-1234-1234-1234-123456789abc/report?format=${format}`, { headers: { "x-store-audit-token": token } }); }

describe("private report export authorization", () => {
  beforeEach(() => { state.authorized = true; state.unlocked = false; state.complete = true; state.fail = false; });
  it("accepts only a header token and never leaks a locked report", async () => {
    expect((await GET(request("json", ""), params)).status).toBe(404);
    const locked = await GET(request(), params);
    expect(locked.status).toBe(403);
    expect(await locked.text()).not.toContain("exact private evidence");
  });
  it("exports unlocked JSON and HTML with private security headers", async () => {
    state.unlocked = true;
    const json = await GET(request(), params);
    expect(json.status).toBe(200);
    expect(await json.json()).toEqual({ findings: [{ title: "exact private evidence" }] });
    const html = await GET(request("html"), params);
    expect(await html.text()).toContain("private evidence");
    expect(html.headers.get("content-type")).toContain("text/html");
    expect(html.headers.get("cache-control")).toBe("private, no-store");
    expect(html.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(html.headers.get("referrer-policy")).toBe("no-referrer");
    expect(html.headers.get("content-security-policy")).toContain("default-src 'none'");
  });
  it("reports unfinished jobs and infrastructure failure without exposing internals", async () => {
    state.unlocked = true; state.complete = false;
    expect((await GET(request(), params)).status).toBe(409);
    state.complete = true; state.fail = true;
    const failure = await GET(request(), params);
    expect(failure.status).toBe(503);
    expect(await failure.text()).not.toContain("Storage unavailable");
  });
});

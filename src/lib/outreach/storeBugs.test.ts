import { describe, expect, it } from "vitest";
import { parsePageHtml } from "@/lib/audit/html";
import type { AuditReport, CheckResult } from "@/lib/audit/types";
import { bugsFrom } from "./storeBugs";

const SHOP = "https://shop.example";
/** A failed check with one finding per [page, unit]. */
const failed = (checkId: string, seen: [page: string, unit: string][]) =>
  ({ checkId, status: "fail", findings: seen.map(([url, unit]) => ({ evidence: [{ url: `${SHOP}${url}`, unit }] })) }) as unknown as CheckResult;
const report = (checks: CheckResult[], inspected: string[]) =>
  ({ checks, coverage: { pagesInspected: inspected.length, inspectedUrls: inspected.map((path) => `${SHOP}${path}`) } }) as unknown as Pick<AuditReport, "checks" | "coverage">;

describe("bugsFrom", () => {
  it("counts dead links by destination and page problems by page, worst first, without cart and account pages", () => {
    const description = 'head > meta[name="description"]';
    const bugs = bugsFrom(report([
      failed("seo.description.missing", [["/", description], ["/products/tea", description], ["/cart", description], ["/en-gb/account/login", description]]),
      failed("link.internal.404", [["/", `${SHOP}/gone`]]),
    ], ["/", "/products/tea", "/products/mug", "/cart", "/en-gb/account/login"]));
    expect(bugs).toEqual({
      pages: 3,
      found: [
        { id: "link.internal.404", count: 1, example: `${SHOP}/gone` },
        { id: "seo.description.missing", count: 2, example: `${SHOP}/` },
      ],
    });
  });

  it("says nothing about one page, a check it doesn't show, or a store with no bugs", () => {
    expect(bugsFrom(report([failed("seo.title.missing", [["/", "head > title"]]), failed("trust.policy.missing", [["/", "policy:terms"]])], ["/"]))).toBeNull();
    expect(bugsFrom(report([], ["/"]))).toBeNull();
  });
});

it("Cloudflare's hidden email address and a script button's void(0) are not links that can be broken", () => {
  const url = `${SHOP}/`;
  const page = parsePageHtml({
    url, finalUrl: url, status: 200, contentType: "text/html", bytes: 1, redirectChain: [], depth: 0, kind: "home", fetchedAt: "2026-12-14T12:00:00Z",
    html: '<body><a href="/cdn-cgi/l/email-protection#9af3f4">[email protected]</a><a href="void(0)">Zoom</a><a href="/about">About</a></body>',
  });
  expect(page.links.map((link) => link.href)).toEqual(["/about"]);
});

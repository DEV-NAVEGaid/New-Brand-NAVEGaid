import { describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import proxy from "./proxy";

// next-intl imports "next/server" without an extension, which only Next's own bundler resolves.
vi.mock("next-intl/middleware", () => ({ default: () => () => NextResponse.next() }));

const visit = (path: string, { country, choice, host = "www.navegaid.com" }: { country?: string; choice?: string; host?: string } = {}) => {
  const headers = new Headers();
  if (country) headers.set("x-vercel-ip-country", country);
  if (choice) headers.set("cookie", `navegaid_locale=${choice}`);
  const response = proxy(new NextRequest(`https://${host}${path}`, { headers }));
  const location = response.headers.get("location");
  return { status: response.status, to: location && location.replace(`https://${host}`, ""), headers: response.headers };
};

describe("language by location", () => {
  it.each(["DE", "AT", "CH", "LI"])("sends %s to German", (country) => {
    expect(visit("/", { country })).toMatchObject({ status: 307, to: "/de" });
  });

  it("sends everyone else, and unknown countries, to English", () => {
    expect(visit("/", { country: "US" })).toMatchObject({ status: 307, to: "/en" });
    expect(visit("/")).toMatchObject({ status: 307, to: "/en" });
  });

  it("keeps the page and the campaign parameters, and is not cached", () => {
    const { to, headers } = visit("/pricing?utm_source=x&gclid=1", { country: "DE" });
    expect(to).toBe("/de/pricing?utm_source=x&gclid=1");
    expect(headers.get("cache-control")).toContain("no-store");
  });

  it("puts the visitor's own choice above the country", () => {
    expect(visit("/", { country: "DE", choice: "en" }).to).toBe("/en");
    expect(visit("/", { country: "US", choice: "de" }).to).toBe("/de");
    expect(visit("/", { country: "DE", choice: "xx" }).to).toBe("/de");
  });

  it("never redirects an address that has a language", () => {
    expect(visit("/en/pricing", { country: "DE" }).status).toBe(200);
    expect(visit("/de", { country: "US", choice: "en" }).status).toBe(200);
  });

  it("keeps preview hosts out of search results", () => {
    expect(visit("/en", { host: "navegaid.vercel.app" }).headers.get("x-robots-tag")).toContain("noindex");
    expect(visit("/en").headers.get("x-robots-tag")).toBe("index, follow");
  });
});

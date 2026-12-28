import { afterEach, describe, expect, it, vi } from "vitest";

const visit = async (href: string, referrer = "") => {
  vi.resetModules();
  const url = new URL(href);
  vi.stubGlobal("window", { location: { pathname: url.pathname, search: url.search, host: url.host } });
  vi.stubGlobal("document", { referrer });
  return import("./leadOrigin");
};

describe("lead origin", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps the first page and campaign while the visitor moves on to the form", async () => {
    const { noteArrival, leadOrigin } = await visit(
      "https://www.navegaid.com/en/blog/shopify-404-errors?utm_source=saleshandy&utm_campaign=q1",
      "https://www.google.com/",
    );
    noteArrival();
    window.location.pathname = "/en/pricing";
    noteArrival();
    expect(leadOrigin()).toEqual({
      page: "/en/pricing",
      landing: "/en/blog/shopify-404-errors",
      referrer: "www.google.com",
      campaign: "saleshandy / q1",
    });
  });

  it("names ad clicks and ignores our own pages as a referrer", async () => {
    const { noteArrival, leadOrigin } = await visit("https://www.navegaid.com/en?gclid=x", "https://www.navegaid.com/de");
    noteArrival();
    expect(leadOrigin()).toMatchObject({ referrer: "", campaign: "Google Ads" });
  });

  it("lets only short, known text fields into the database", async () => {
    const { originField } = await visit("https://www.navegaid.com/en");
    expect(originField({ page: "/en\n\u0000x", landing: "a".repeat(999), referrer: { $ne: 1 }, admin: "yes" })).toEqual({
      origin: { page: "/en x", landing: "a".repeat(200) },
    });
    expect(originField(undefined)).toEqual({});
    expect(originField({ page: "  " })).toEqual({});
  });
});

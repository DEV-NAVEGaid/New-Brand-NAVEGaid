import { describe, expect, it } from "vitest";
import { allowsFraming } from "./embed";

const headers = (init: Record<string, string>) => new Headers(init);

describe("allowsFraming", () => {
  it("allows stores without framing headers", () => {
    expect(allowsFraming(headers({}))).toBe(true);
  });

  it("allows Shopify's default frame-ancestors *", () => {
    expect(
      allowsFraming(headers({ "content-security-policy": "block-all-mixed-content; frame-ancestors *; upgrade-insecure-requests;" })),
    ).toBe(true);
  });

  it("blocks frame-ancestors 'none' and X-Frame-Options DENY", () => {
    expect(allowsFraming(headers({ "content-security-policy": "frame-ancestors 'none'" }))).toBe(false);
    expect(allowsFraming(headers({ "x-frame-options": "DENY" }))).toBe(false);
    expect(allowsFraming(headers({ "x-frame-options": "sameorigin" }))).toBe(false);
  });

  it("lets frame-ancestors override X-Frame-Options", () => {
    expect(allowsFraming(headers({ "x-frame-options": "DENY", "content-security-policy": "frame-ancestors *" }))).toBe(true);
    expect(allowsFraming(headers({ "content-security-policy": "frame-ancestors https://www.navegaid.com" }))).toBe(true);
    expect(allowsFraming(headers({ "content-security-policy": "frame-ancestors https://other.com" }))).toBe(false);
  });
});

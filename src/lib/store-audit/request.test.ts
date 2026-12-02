import { afterEach, describe, expect, it, vi } from "vitest";
import { auditIpHash } from "./request";

afterEach(() => vi.unstubAllEnvs());

describe("audit admission IP", () => {
  it("uses the Vercel header despite a supplied Cloudflare identity", () => {
    vi.stubEnv("VERCEL", "1");
    const trusted = new Headers({ "x-vercel-forwarded-for": "93.184.216.34" });
    const spoofed = new Headers({ "x-vercel-forwarded-for": "93.184.216.34", "cf-connecting-ip": "1.1.1.1" });
    expect(auditIpHash(spoofed)).toBe(auditIpHash(trusted));
    expect(auditIpHash(spoofed)).not.toBe(auditIpHash(new Headers({ "x-vercel-forwarded-for": "1.1.1.1" })));
  });

  it("does not trust arbitrary proxy headers outside a configured deployment", () => {
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("STORE_AUDIT_TRUSTED_IP_HEADER", "");
    expect(auditIpHash(new Headers({ "x-forwarded-for": "1.1.1.1", "cf-connecting-ip": "8.8.8.8" }))).toBe(auditIpHash(new Headers()));
  });

  it("accepts a deployment's explicit proxy header and rejects invalid IP text", () => {
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("STORE_AUDIT_TRUSTED_IP_HEADER", "x-real-ip");
    expect(auditIpHash(new Headers({ "x-real-ip": "2001:4860:4860::8888" }))).not.toBe(auditIpHash(new Headers()));
    expect(auditIpHash(new Headers({ "x-real-ip": "invented-identity" }))).toBe(auditIpHash(new Headers()));
  });
});

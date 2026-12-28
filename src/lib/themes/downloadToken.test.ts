import { describe, expect, it } from "vitest";
import {
  THEME_DOWNLOAD_TOKEN_TTL_MS,
  createThemeDownloadToken,
  verifyThemeDownloadToken,
} from "./downloadToken";

const SECRET = "a".repeat(40);
const CLAIMS = { theme: "theme-1", download: "0b6c2f1e-1111-4222-8333-444455556666", locale: "de" as const };
const NOW = 1_800_000_000_000;

describe("theme download token", () => {
  it("round-trips its claims while valid", () => {
    const token = createThemeDownloadToken(CLAIMS, SECRET, NOW);
    const result = verifyThemeDownloadToken(token, SECRET, NOW + 1000);
    expect(result).toEqual({ ok: true, claims: { ...CLAIMS, exp: NOW + THEME_DOWNLOAD_TOKEN_TTL_MS } });
  });

  it("expires after 7 days but still names the theme, for the redirect", () => {
    const token = createThemeDownloadToken(CLAIMS, SECRET, NOW);
    const result = verifyThemeDownloadToken(token, SECRET, NOW + THEME_DOWNLOAD_TOKEN_TTL_MS);
    expect(result).toMatchObject({ ok: false, reason: "expired", claims: { theme: "theme-1" } });
  });

  it("rejects a token signed with another secret", () => {
    const token = createThemeDownloadToken(CLAIMS, "b".repeat(40), NOW);
    expect(verifyThemeDownloadToken(token, SECRET, NOW)).toEqual({ ok: false, reason: "invalid" });
  });

  it("rejects edited claims", () => {
    const [, signature] = createThemeDownloadToken(CLAIMS, SECRET, NOW).split(".");
    const forged = Buffer.from(JSON.stringify({ ...CLAIMS, exp: NOW * 2 })).toString("base64url");
    expect(verifyThemeDownloadToken(`${forged}.${signature}`, SECRET, NOW)).toEqual({ ok: false, reason: "invalid" });
  });

  it.each(["", "abc", "a.b.c", "x".repeat(2000)])("rejects malformed token %#", (token) => {
    expect(verifyThemeDownloadToken(token, SECRET, NOW)).toEqual({ ok: false, reason: "invalid" });
  });
});

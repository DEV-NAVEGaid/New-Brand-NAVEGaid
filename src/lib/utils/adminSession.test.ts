import { describe, expect, it, beforeEach } from "vitest";
import {
  createSessionToken,
  readSessionToken,
  totpAt,
  matchTotp,
  verifyAdminPassword,
} from "./adminSession";

// RFC 6238 appendix B seed "12345678901234567890" in base32, SHA-1, 8-digit
// vectors truncated to 6 digits.
const RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

describe("adminSession", () => {
  beforeEach(() => {
    process.env.ADMIN_SECRET = "correct horse battery staple";
    process.env.ADMIN_SESSION_SECRET = "session signing key";
  });

  it("matches RFC 6238 TOTP vectors", () => {
    expect(totpAt(RFC_SECRET, Math.floor(59 / 30))).toBe("287082");
    expect(totpAt(RFC_SECRET, Math.floor(1111111109 / 30))).toBe("081804");
    expect(totpAt(RFC_SECRET, Math.floor(2000000000 / 30))).toBe("279037");
  });

  it("accepts ±1 step drift and rejects others", () => {
    const now = 1111111109_000;
    const step = Math.floor(now / 30_000);
    expect(matchTotp(RFC_SECRET, totpAt(RFC_SECRET, step - 1), now)).toBe(
      step - 1,
    );
    expect(matchTotp(RFC_SECRET, totpAt(RFC_SECRET, step + 2), now)).toBeNull();
    expect(matchTotp(RFC_SECRET, "12345", now)).toBeNull();
  });

  it("round-trips, expires and rejects tampered tokens", () => {
    const now = Date.now();
    const token = createSessionToken(undefined, now);
    expect(
      readSessionToken(createSessionToken("a@navegaid.com", now), now)?.email,
    ).toBe("a@navegaid.com");
    expect(readSessionToken(token, now)?.iat).toBe(now);
    expect(readSessionToken(token, now + 9 * 3600_000)).toBeNull();
    expect(readSessionToken(token.slice(0, -2) + "xx", now)).toBeNull();

    process.env.ADMIN_SESSION_SECRET = "different key";
    expect(readSessionToken(token, now)).toBeNull();
  });

  it("verifies password", () => {
    expect(verifyAdminPassword("correct horse battery staple")).toBe(true);
    expect(verifyAdminPassword("correct horse")).toBe(false);
    expect(verifyAdminPassword("")).toBe(false);
  });
});

import { escapeCSVField } from "./submissionsQuery";

describe("escapeCSVField", () => {
  it("neutralises spreadsheet formulas from form input", () => {
    expect(escapeCSVField('=HYPERLINK("http://x")')).toBe(
      `"'=HYPERLINK(""http://x"")"`,
    );
    expect(escapeCSVField("+1 555")).toBe(`"'+1 555"`);
    expect(escapeCSVField("@SUM(A1)")).toBe(`"'@SUM(A1)"`);
    expect(escapeCSVField("anna@navegaid.com")).toBe(`"anna@navegaid.com"`);
  });
});

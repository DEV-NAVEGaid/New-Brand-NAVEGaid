import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signed links for the free theme download. The visitor only ever sees this link in their
 * email; the ZIP's own id stays server-side. Nothing is stored: the signature proves we issued
 * it, `exp` ends it, and a new ZIP upload (new download id) retires every older link.
 */

export const THEME_DOWNLOAD_LINK_ROUTE = "/api/theme-download/t/";
export const THEME_DOWNLOAD_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type ThemeDownloadClaims = {
  /** Theme document id */
  readonly theme: string;
  /** The ZIP upload the link was issued for */
  readonly download: string;
  readonly locale: "en" | "de";
  /** Expiry, ms since epoch */
  readonly exp: number;
};

export type ThemeDownloadTokenResult =
  | { ok: true; claims: ThemeDownloadClaims }
  | { ok: false; reason: "invalid" }
  | { ok: false; reason: "expired"; claims: ThemeDownloadClaims };

export function themeDownloadSecret(): string | undefined {
  const secret = process.env.THEME_DOWNLOAD_SECRET?.trim();
  return secret && secret.length >= 32 ? secret : undefined;
}

const sign = (payload: string, secret: string) =>
  createHmac("sha256", secret).update(`theme-download:${payload}`).digest("base64url");

export function createThemeDownloadToken(
  claims: Omit<ThemeDownloadClaims, "exp">,
  secret: string,
  now = Date.now(),
): string {
  const full: ThemeDownloadClaims = { ...claims, exp: now + THEME_DOWNLOAD_TOKEN_TTL_MS };
  const payload = Buffer.from(JSON.stringify(full)).toString("base64url");
  return `${payload}.${sign(payload, secret)}`;
}

function parseClaims(payload: string): ThemeDownloadClaims | null {
  try {
    const value: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!value || typeof value !== "object") return null;
    const { theme, download, locale, exp } = value as Record<string, unknown>;
    if (typeof theme !== "string" || !theme || theme.length > 128) return null;
    if (typeof download !== "string" || !download || download.length > 64) return null;
    if (locale !== "en" && locale !== "de") return null;
    if (typeof exp !== "number" || !Number.isSafeInteger(exp)) return null;
    return { theme, download, locale, exp };
  } catch {
    return null;
  }
}

export function verifyThemeDownloadToken(token: string, secret: string, now = Date.now()): ThemeDownloadTokenResult {
  if (token.length > 1024) return { ok: false, reason: "invalid" };
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return { ok: false, reason: "invalid" };

  const expected = Buffer.from(sign(payload, secret));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return { ok: false, reason: "invalid" };

  const claims = parseClaims(payload);
  if (!claims) return { ok: false, reason: "invalid" };
  if (claims.exp <= now) return { ok: false, reason: "expired", claims };
  return { ok: true, claims };
}

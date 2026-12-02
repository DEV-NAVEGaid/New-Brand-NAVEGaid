import crypto, { timingSafeEqual } from "crypto";
import { type NextRequest } from "next/server";

const CSRF_TOKEN_LENGTH = 32;
const CSRF_TOKEN_MAX_AGE = 600; // 10 minutes in seconds

/**
 * Generate a cryptographically random CSRF token
 */
export function generateCsrfToken(): string {
  return crypto.randomBytes(CSRF_TOKEN_LENGTH).toString("hex");
}

/**
 * Validate CSRF token from request (double-submit cookie pattern).
 * Compares the X-CSRF-Token header against the csrf_token cookie
 * using timing-safe comparison.
 */
export function validateCsrfToken(request: NextRequest): boolean {
  const headerToken = request.headers.get("X-CSRF-Token");
  const cookieToken = request.cookies.get(CSRF_COOKIE_NAME)?.value;

  if (!headerToken || !cookieToken) return false;

  const headerBuffer = Buffer.from(headerToken);
  const cookieBuffer = Buffer.from(cookieToken);

  if (headerBuffer.length !== cookieBuffer.length) {
    // Still do a comparison to prevent timing attack on length
    timingSafeEqual(cookieBuffer, cookieBuffer);
    return false;
  }

  return timingSafeEqual(headerBuffer, cookieBuffer);
}

/**
 * CSRF cookie configuration
 */
export const CSRF_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/",
  maxAge: CSRF_TOKEN_MAX_AGE,
};

export const CSRF_COOKIE_NAME = "csrf_token";

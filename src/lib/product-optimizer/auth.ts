import crypto from "crypto";
import type { NextRequest } from "next/server";

export function hashOptimizerToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function createOptimizerToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function readOptimizerToken(request: NextRequest): string {
  return request.headers.get("x-optimizer-token") ?? "";
}

export function tokenMatches(rawToken: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashOptimizerToken(rawToken));
  const expected = Buffer.from(expectedHash);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

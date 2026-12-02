import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue } from "firebase-admin/firestore";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { validateCsrfToken } from "@/lib/utils/csrf";

export const SESSION_MAX_AGE_S = 8 * 60 * 60; // 8 hours

// Google sign-in is limited to company accounts.
export const ADMIN_EMAIL_DOMAIN = "navegaid.com";

// __Host- prefix pins the cookie to this exact host over HTTPS with path=/.
// Browsers reject it on plain http, so dev keeps the bare name.
export const ADMIN_COOKIE_NAME =
  process.env.NODE_ENV === "production"
    ? "__Host-admin_session"
    : "admin_session";

export const ADMIN_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/",
};

interface SessionPayload {
  sid: string; // random session id, used for revocation + audit log
  iat: number; // issued at (ms)
  exp: number; // expiry (ms)
  email?: string; // set for Google sign-ins; absent for the password login
}

// Dedicated signing key, never the login password: a leaked password must not
// be enough to mint session cookies. Unset = admin disabled (503).
export function getSigningKey(): string | undefined {
  return process.env.ADMIN_SESSION_SECRET || undefined;
}

function sign(data: string, key: string): string {
  return createHmac("sha256", key).update(data).digest("base64url");
}

// Hash both sides first so the comparison is constant-time regardless of length.
function safeEqual(a: string, b: string): boolean {
  return timingSafeEqual(
    createHash("sha256").update(a).digest(),
    createHash("sha256").update(b).digest(),
  );
}

export function createSessionToken(email?: string, now = Date.now()): string {
  const key = getSigningKey();
  if (!key) throw new Error("ADMIN_SESSION_SECRET not configured");

  const payload: SessionPayload = {
    sid: randomBytes(12).toString("base64url"),
    iat: now,
    exp: now + SESSION_MAX_AGE_S * 1000,
    ...(email && { email }),
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body, key)}`;
}

/**
 * Verifies signature and expiry only. Revocation is checked in requireAdmin.
 */
export function readSessionToken(
  token: string,
  now = Date.now(),
): SessionPayload | null {
  const key = getSigningKey();
  if (!key || !token) return null;

  const [body, signature] = token.split(".");
  if (!body || !signature || !safeEqual(signature, sign(body, key))) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(body, "base64url").toString(),
    ) as Partial<SessionPayload>;
    if (
      typeof payload.sid !== "string" ||
      typeof payload.iat !== "number" ||
      typeof payload.exp !== "number" ||
      (payload.email !== undefined && typeof payload.email !== "string") ||
      payload.exp < now
    ) {
      return null;
    }
    return payload as SessionPayload;
  } catch {
    return null;
  }
}

export function verifyAdminPassword(password: string): boolean {
  const secret = process.env.ADMIN_SECRET;
  if (!secret || !password) return false;
  return safeEqual(password, secret);
}

// ─── TOTP (RFC 6238) ─────────────────────────────────────────────────────────

function base32Decode(input: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const clean = input.toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of clean) {
    const idx = alphabet.indexOf(char);
    if (idx === -1) throw new Error("Invalid base32 secret");
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function totpAt(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = createHmac("sha1", base32Decode(secret))
    .update(counter)
    .digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return code.toString().padStart(6, "0");
}

/**
 * Returns the matched 30s time step (±1 step drift allowed), or null.
 */
export function matchTotp(
  secret: string,
  code: string,
  now = Date.now(),
): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const current = Math.floor(now / 30_000);
  for (const step of [current - 1, current, current + 1]) {
    if (safeEqual(totpAt(secret, step), code)) return step;
  }
  return null;
}

export function isTotpEnabled(): boolean {
  return Boolean(process.env.ADMIN_TOTP_SECRET);
}

// ─── Firestore-backed state ──────────────────────────────────────────────────

// admin_config/security holds { lastTotpStep } for TOTP replay protection.
const securityDoc = () =>
  initFirebaseAdmin().collection("admin_config").doc("security");

/**
 * Burns a TOTP step so the same code can't be replayed. Returns false if the
 * step (or a later one) was already used.
 */
export async function consumeTotpStep(step: number): Promise<boolean> {
  const db = initFirebaseAdmin();
  return db.runTransaction(async (tx) => {
    const ref = securityDoc();
    const snap = await tx.get(ref);
    const last = (snap.data()?.lastTotpStep as number | undefined) ?? -1;
    if (step <= last) return false;
    tx.set(ref, { lastTotpStep: step }, { merge: true });
    return true;
  });
}

// Signed-out sessions are listed until they would have expired anyway, so a
// copied cookie stops working the moment its owner signs out.
const revokedDoc = (sid: string) =>
  initFirebaseAdmin().collection("admin_revoked_sessions").doc(sid);

export async function revokeSession(session: SessionPayload): Promise<void> {
  // Firestore TTL policy on expiresAt cleans these up.
  await revokedDoc(session.sid).set({ expiresAt: new Date(session.exp) });
}

async function isRevoked(sid: string): Promise<boolean> {
  return (await revokedDoc(sid).get()).exists;
}

/**
 * Verifies a Firebase ID token from Google sign-in and returns the admin's
 * email, or null if the account isn't a verified @navegaid.com Google account.
 */
export async function verifyGoogleAdmin(
  idToken: string,
): Promise<string | null> {
  initFirebaseAdmin();
  try {
    const decoded = await getAuth(getApps()[0]).verifyIdToken(idToken, true);
    const email = decoded.email?.toLowerCase();
    const freshSignIn = Date.now() / 1000 - decoded.auth_time < 5 * 60;
    if (
      decoded.firebase.sign_in_provider !== "google.com" ||
      decoded.email_verified !== true ||
      !email?.endsWith(`@${ADMIN_EMAIL_DOMAIN}`) ||
      !freshSignIn
    ) {
      return null;
    }
    return email;
  } catch {
    return null;
  }
}

function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  // Same-origin fetches always send Origin on POST; absence means non-browser.
  return origin !== null && origin === request.nextUrl.origin;
}

/**
 * Guard for every admin API route. Returns an error response to send back,
 * or the session payload when the caller is an authenticated admin.
 * Pass { mutation: true } on state-changing routes to also enforce CSRF + Origin.
 */
export async function requireAdmin(
  request: NextRequest,
  { mutation = false }: { mutation?: boolean } = {},
): Promise<
  { ok: true; session: SessionPayload } | { ok: false; response: NextResponse }
> {
  const deny = (error: string, status: number) => ({
    ok: false as const,
    response: NextResponse.json({ error }, { status }),
  });

  if (!getSigningKey()) {
    return deny("Admin access not configured", 503);
  }

  const session = readSessionToken(
    request.cookies.get(ADMIN_COOKIE_NAME)?.value ?? "",
  );
  if (!session) return deny("Unauthorized", 401);

  if (mutation && (!sameOrigin(request) || !validateCsrfToken(request))) {
    return deny("Invalid request. Please refresh and try again.", 403);
  }

  try {
    if (await isRevoked(session.sid)) return deny("Unauthorized", 401);
  } catch {
    // Fail closed: if we can't confirm the session is live, don't trust it.
    return deny("Session check unavailable", 503);
  }

  return { ok: true, session };
}

// ─── Login rate limiting ─────────────────────────────────────────────────────

const MAX_ATTEMPTS_PER_IP = 5;
// Caps total failures across all IPs so rotating proxies can't brute-force.
const MAX_ATTEMPTS_GLOBAL = 25;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;
const GLOBAL_KEY = "__global__";

const attemptKey = (ip: string) =>
  createHash("sha256").update(ip).digest("hex").slice(0, 32);

/**
 * Check if login is rate limited for this IP or globally.
 * Fails closed: if Firestore is unreachable, logins are refused.
 */
export async function isRateLimited(
  ip: string,
): Promise<{ limited: boolean; retryAfter?: number }> {
  try {
    const db = initFirebaseAdmin();
    const now = Date.now();
    const [ipDoc, globalDoc] = await Promise.all([
      db.collection("login_attempts").doc(attemptKey(ip)).get(),
      db.collection("login_attempts").doc(GLOBAL_KEY).get(),
    ]);

    for (const [doc, max] of [
      [ipDoc, MAX_ATTEMPTS_PER_IP],
      [globalDoc, MAX_ATTEMPTS_GLOBAL],
    ] as const) {
      const data = doc.data() as { count: number; resetAt: number } | undefined;
      if (data && now < data.resetAt && data.count >= max) {
        return {
          limited: true,
          retryAfter: Math.ceil((data.resetAt - now) / 1000),
        };
      }
    }
    return { limited: false };
  } catch {
    return { limited: true, retryAfter: 60 };
  }
}

async function bumpAttempts(key: string): Promise<void> {
  const db = initFirebaseAdmin();
  const ref = db.collection("login_attempts").doc(key);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const now = Date.now();
    const data = snap.data() as { resetAt: number } | undefined;
    if (!data || now > data.resetAt) {
      tx.set(ref, {
        count: 1,
        resetAt: now + LOCKOUT_DURATION_MS,
        // Firestore TTL policy on this field auto-deletes stale docs.
        expiresAt: new Date(now + LOCKOUT_DURATION_MS),
      });
    } else {
      tx.update(ref, { count: FieldValue.increment(1) });
    }
  });
}

export async function recordFailedAttempt(ip: string): Promise<void> {
  try {
    await Promise.all([bumpAttempts(attemptKey(ip)), bumpAttempts(GLOBAL_KEY)]);
  } catch (error) {
    console.error("Failed to record login attempt:", error);
  }
}

export async function clearLoginAttempts(ip: string): Promise<void> {
  try {
    await initFirebaseAdmin()
      .collection("login_attempts")
      .doc(attemptKey(ip))
      .delete();
  } catch (error) {
    console.error("Failed to clear login attempts:", error);
  }
}

// ─── Audit log ───────────────────────────────────────────────────────────────

export async function recordAudit(
  event: string,
  data: Record<string, string | number | boolean | undefined>,
): Promise<void> {
  try {
    await initFirebaseAdmin()
      .collection("admin_audit_log")
      .add({ event, ...data, timestamp: new Date() });
  } catch (error) {
    // Audit failure must not block the admin action it describes.
    console.error("Failed to write admin audit log:", error);
  }
}

export function getClientIp(request: NextRequest): string {
  return (
    request.headers.get("x-real-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

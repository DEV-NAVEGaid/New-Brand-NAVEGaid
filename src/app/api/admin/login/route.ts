import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  verifyAdminPassword,
  verifyGoogleAdmin,
  createSessionToken,
  isRateLimited,
  recordFailedAttempt,
  clearLoginAttempts,
  recordAudit,
  getClientIp,
  getSigningKey,
  isTotpEnabled,
  matchTotp,
  consumeTotpStep,
  ADMIN_COOKIE_NAME,
  ADMIN_COOKIE_OPTIONS,
  ADMIN_EMAIL_DOMAIN,
  SESSION_MAX_AGE_S,
} from "@/lib/utils/adminSession";
import { validateCsrfToken } from "@/lib/utils/csrf";

export const dynamic = "force-dynamic";

const loginSchema = z.union([
  z.object({ idToken: z.string().min(1).max(8192) }),
  z.object({
    password: z.string().min(1).max(256),
    code: z.string().max(6).optional(),
  }),
]);

// Identical error for every password failure so responses don't reveal
// whether the password or the 2FA code was wrong.
const INVALID = "Invalid credentials";

// The backup password login only exists with 2FA: a shared password alone is
// too weak to be a way in.
const passwordLoginEnabled = () =>
  Boolean(process.env.ADMIN_SECRET) && isTotpEnabled();

// Tells the login form which methods to show.
export async function GET() {
  return NextResponse.json({
    password: passwordLoginEnabled(),
    totp: true,
    domain: ADMIN_EMAIL_DOMAIN,
  });
}

export async function POST(request: NextRequest) {
  try {
    // Without the signing key no session cookie can be minted, whatever the credentials are.
    if (!getSigningKey()) {
      return NextResponse.json(
        { error: "Admin access is not configured: ADMIN_SESSION_SECRET is missing." },
        { status: 503 },
      );
    }

    const ip = getClientIp(request);
    const userAgent =
      request.headers.get("user-agent")?.slice(0, 300) || "unknown";

    if (
      request.headers.get("origin") !== request.nextUrl.origin ||
      !validateCsrfToken(request)
    ) {
      return NextResponse.json(
        { error: "Invalid request. Please refresh and try again." },
        { status: 403 },
      );
    }

    const parsed = loginSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    let email: string | undefined;

    if ("idToken" in parsed.data) {
      const verified = await verifyGoogleAdmin(parsed.data.idToken);
      // Google tokens can't be guessed, so wrong-account attempts aren't rate
      // limited (a mis-click in a shared office must not lock everyone out) and
      // aren't logged (junk tokens would otherwise cost a Firestore write each).
      if (!verified) {
        return NextResponse.json(
          { error: `Use your @${ADMIN_EMAIL_DOMAIN} Google account.` },
          { status: 401 },
        );
      }
      email = verified;
    } else {
      const totpSecret = process.env.ADMIN_TOTP_SECRET;
      if (!passwordLoginEnabled() || !totpSecret) {
        return NextResponse.json(
          { error: "Password sign-in is turned off. Use Google." },
          { status: 403 },
        );
      }

      const rateLimit = await isRateLimited(ip);
      if (rateLimit.limited) {
        return NextResponse.json(
          { error: "Too many login attempts. Please try again later." },
          {
            status: 429,
            headers: { "Retry-After": String(rateLimit.retryAfter || 900) },
          },
        );
      }

      const { password, code } = parsed.data;
      const totpStep = matchTotp(totpSecret, code ?? "");

      if (!verifyAdminPassword(password) || totpStep === null) {
        await recordFailedAttempt(ip);
        await recordAudit("login", {
          ip,
          userAgent,
          success: false,
          method: "password",
        });
        return NextResponse.json({ error: INVALID }, { status: 401 });
      }

      if (!(await consumeTotpStep(totpStep))) {
        await recordAudit("login", {
          ip,
          userAgent,
          success: false,
          method: "password",
          reason: "totp_replay",
        });
        return NextResponse.json(
          { error: "Code already used. Wait for the next one." },
          { status: 401 },
        );
      }
      await clearLoginAttempts(ip);
    }

    await recordAudit("login", {
      ip,
      userAgent,
      success: true,
      method: email ? "google" : "password",
      email,
    });

    const response = NextResponse.json({ success: true });
    response.cookies.set(ADMIN_COOKIE_NAME, createSessionToken(email), {
      ...ADMIN_COOKIE_OPTIONS,
      maxAge: SESSION_MAX_AGE_S,
    });
    return response;
  } catch (error) {
    console.error("Admin login error:", error);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}

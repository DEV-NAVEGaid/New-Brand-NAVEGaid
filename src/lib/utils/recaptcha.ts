/**
 * reCAPTCHA v3 Verification Utility
 * Provides secure verification with action name and hostname validation
 */

export interface RecaptchaVerificationResult {
  passed: boolean;
  score?: number;
  confidence: "high" | "medium" | "low";
  reason?: string;
}

interface RecaptchaResponse {
  success: boolean;
  score?: number;
  action?: string;
  hostname?: string;
  "error-codes"?: string[];
  challenge_ts?: string;
}

// Allowed hostnames for reCAPTCHA verification
// Add your production domain(s) here
const ALLOWED_HOSTNAMES = [
  "navegaid.com",
  "www.navegaid.com",
  "localhost",
  // Vercel preview deployments
  /\.vercel\.app$/,
];

/**
 * Verify reCAPTCHA v3 token with action name and hostname validation
 *
 * @param token - The reCAPTCHA token from the client (untrusted; a missing or
 *   non-string token fails once reCAPTCHA is configured)
 * @param expectedAction - The action name that should match (e.g., "hero_form", "contact_form")
 * @returns Verification result with pass/fail status and confidence level
 */
export async function verifyRecaptcha(
  token: unknown,
  expectedAction: string
): Promise<RecaptchaVerificationResult> {
  const secretKey = process.env.RECAPTCHA_SECRET_KEY;

  // Not configured - allow with low confidence
  if (!secretKey || secretKey === "your_recaptcha_secret_key_here") {
    console.warn(
      "reCAPTCHA secret key not configured, allowing with low confidence"
    );
    return { passed: true, confidence: "low", reason: "not_configured" };
  }

  // Browsers on the site always send one; a request without it is scripted.
  if (typeof token !== "string" || !token) {
    return { passed: false, confidence: "medium", reason: "missing_token" };
  }

  try {
    const response = await fetch(
      "https://www.google.com/recaptcha/api/siteverify",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ secret: secretKey, response: token }),
      }
    );

    const data: RecaptchaResponse = await response.json();

    // Basic verification failed
    if (!data.success) {
      console.warn("reCAPTCHA verification failed", {
        success: data.success,
        errorCodes: data["error-codes"],
      });
      return {
        passed: false,
        score: data.score,
        confidence: "high",
        reason: "verification_failed",
      };
    }

    // Verify action name matches expected action. v3 tokens always carry
    // one (every caller uses execute(action)), so a missing action is a
    // token minted elsewhere (v2 / another flow) and fails too.
    if (data.action !== expectedAction) {
      console.warn("reCAPTCHA action mismatch", {
        expected: expectedAction,
        received: data.action,
      });
      return {
        passed: false,
        score: data.score,
        confidence: "high",
        reason: "action_mismatch",
      };
    }

    // Verify hostname is allowed
    if (data.hostname && !isHostnameAllowed(data.hostname)) {
      console.warn("reCAPTCHA hostname not allowed", {
        hostname: data.hostname,
      });
      return {
        passed: false,
        score: data.score,
        confidence: "high",
        reason: "invalid_hostname",
      };
    }

    // Check score thresholds
    const score = data.score ?? 0;

    // High confidence pass (score >= 0.7)
    if (score >= 0.7) {
      return { passed: true, score, confidence: "high" };
    }

    // Medium confidence pass (score >= 0.5)
    if (score >= 0.5) {
      return { passed: true, score, confidence: "medium" };
    }

    // Low score - fail
    console.warn("reCAPTCHA low score", { score });
    return {
      passed: false,
      score,
      confidence: "high",
      reason: "low_score",
    };
  } catch (error) {
    // Network/service error - allow with low confidence and log
    console.error(
      "reCAPTCHA service error (allowing with low confidence):",
      error
    );
    return { passed: true, confidence: "low", reason: "service_error" };
  }
}

/**
 * Check if a hostname is in the allowed list
 */
function isHostnameAllowed(hostname: string): boolean {
  const normalizedHostname = hostname.toLowerCase();

  for (const allowed of ALLOWED_HOSTNAMES) {
    if (typeof allowed === "string") {
      if (normalizedHostname === allowed) {
        return true;
      }
    } else if (allowed instanceof RegExp) {
      if (allowed.test(normalizedHostname)) {
        return true;
      }
    }
  }

  return false;
}

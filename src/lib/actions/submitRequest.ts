"use server";

import type { Brevo } from "@getbrevo/brevo";
import { getTransactionalEmailsAPI } from "@/lib/brevo/client";
import { BREVO_CONFIG } from "@/lib/brevo/config";
import { addContactToBrevo } from "@/lib/actions/addContact";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { validateServerEnv, getEnvErrorMessage } from "@/lib/utils/validateEnv";
import { headers } from "next/headers";
import crypto from "crypto";
import { createLogger } from "@/lib/monitoring/logger";
import { addBreadcrumb } from "@/lib/monitoring/sentry";
import {
  ValidationError,
  RateLimitError,
  DuplicateSubmissionError,
  BotDetectionError,
  ServiceError,
  toSubmissionError,
} from "@/lib/errors/SubmissionError";
import {
  queueEmail,
  consumeEmailBudget,
  markQueuedEmailsSent,
} from "@/lib/queue/emailQueue";
import { consume } from "@/lib/rate-limit/limiter";
import { extractNameFromEmail } from "@/lib/utils/extractNameFromEmail";
import { retryAsync } from "@/lib/utils/retryAsync";
import { verifyRecaptcha } from "@/lib/utils/recaptcha";
import { sanitizeEmail } from "@/lib/utils/sanitize";
import { originField } from "@/lib/utils/leadOrigin";
import { heroFormTemplate } from "@/lib/email-templates/heroFormTemplate";
import { EMAIL_SUBJECTS, EMAIL_CONFIG } from "@/lib/config/email";

// Helper: Get client IP address
async function getClientIp(): Promise<string> {
  const headersList = await headers();

  // Vercel overwrites both. No cf-connecting-ip: the site isn't behind
  // Cloudflare, so that header is whatever the client sends.
  const forwardedFor = headersList.get("x-forwarded-for");
  const realIp = headersList.get("x-real-ip");

  const ip = realIp || forwardedFor?.split(",")[0] || "unknown";
  return ip.trim();
}

// Helper: Hash IP address (privacy-friendly, GDPR compliant)
function hashIp(ip: string): string {
  return crypto.createHash("sha256").update(ip).digest("hex");
}


export async function submitRequest(
  email: string,
  honeypot?: string,
  recaptchaToken?: string,
  locale?: string,
  /** leadOrigin() from the browser. */
  origin?: unknown,
) {
  const timer = Date.now();

  // Generate submission ID for tracking
  const submissionId = crypto.randomBytes(16).toString("hex");
  const emailHash = hashEmail(email);

  const logger = createLogger({
    submissionId,
    emailHash,
    module: "submitRequest",
  });

  try {
    logger.info("Starting submission processing");
    addBreadcrumb("Submission started", { submissionId, emailHash });

    // 0. VALIDATE ENVIRONMENT VARIABLES
    addBreadcrumb("Validating environment");
    const envValidation = validateServerEnv();
    if (!envValidation.isValid) {
      logger.error("Environment validation failed", undefined, {
        errors: envValidation.errors,
      });
      throw new ServiceError(
        getEnvErrorMessage(envValidation),
        "Configuration",
        false,
      );
    }

    // 1. HONEYPOT CHECK (bot detection)
    addBreadcrumb("Checking honeypot");
    if (honeypot && honeypot.trim() !== "") {
      logger.warn("Bot detected - honeypot filled");
      throw new BotDetectionError("honeypot");
    }

    // 1.5. RECAPTCHA VERIFICATION (if token provided)
    let recaptchaVerified = false;
    if (recaptchaToken) {
      addBreadcrumb("Verifying reCAPTCHA");
      const recaptchaResult = await verifyRecaptcha(recaptchaToken, "hero_form");

      // A failed check counts as unverified, like a missing token: the lead is
      // kept and the admin notified, but that address is sent nothing.
      recaptchaVerified = recaptchaResult.passed;
      if (!recaptchaResult.passed) {
        logger.warn("reCAPTCHA verification failed", {
          score: recaptchaResult.score,
          reason: recaptchaResult.reason,
        });
      } else {
        logger.info("reCAPTCHA verification passed", {
          score: recaptchaResult.score,
          confidence: recaptchaResult.confidence,
          reason: recaptchaResult.reason,
        });
      }
    }

    // 2. EMAIL VALIDATION
    addBreadcrumb("Validating email format");
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      logger.warn("Invalid email format", { email: emailHash });
      throw new ValidationError(
        "Invalid email format",
        "Please enter a valid email address.",
      );
    }

    const cleanEmail = sanitizeEmail(email);

    // Try to extract name from email prefix (e.g., john.smith@company.com → "John Smith")
    const extractedName = extractNameFromEmail(cleanEmail);

    // 3. GET CLIENT INFO
    addBreadcrumb("Getting client info");
    const headersList = await headers();
    const clientIp = await getClientIp();
    const ipHash = hashIp(clientIp);
    const userAgent = headersList.get("user-agent") || "unknown";

    logger.info("Client info retrieved", {
      ipHash: ipHash.substring(0, 8) + "...",
      userAgent: userAgent.substring(0, 50),
    });

    // 4. RATE LIMITING CHECKS
    addBreadcrumb("Checking rate limits");
    let db: ReturnType<typeof initFirebaseAdmin> | null = null;
    const now = new Date();

    try {
      db = initFirebaseAdmin();
    } catch (firebaseError) {
      logger.warn("Firebase initialization failed — degrading to Brevo-only", {
        error: firebaseError,
      });
    }

    // 4a. Check duplicate email (last 10 minutes) when Firestore is available
    if (db) {
      try {
        const tenMinutesAgo = new Date(now.getTime() - 10 * 60 * 1000);
        const recentEmailSubmissions = await db
          .collection("email_submissions")
          .where("email", "==", cleanEmail)
          .where("timestamp", ">=", tenMinutesAgo)
          .limit(1)
          .get();

        if (!recentEmailSubmissions.empty) {
          logger.warn("Duplicate email detected");
          throw new DuplicateSubmissionError(600);
        }
      } catch (dupError) {
        if (dupError instanceof DuplicateSubmissionError) throw dupError;
        logger.warn("Firestore duplicate check failed — degrading to Brevo-only", {
          error: dupError,
        });
        db = null;
      }
    }

    // 4b. IP rate limit (max 5 submissions per hour), fails open to memory when Firestore is unavailable
    if (!(await consume(`form:hero_form:${ipHash}`, 5, 3600))) {
      logger.warn("IP rate limit exceeded");
      throw new RateLimitError("IP rate limit exceeded", 3600);
    }

    // 5 & 6. SAVE TO FIRESTORE AND QUEUE EMAIL (in parallel for better performance)
    // Without a reCAPTCHA token the address is unverified: store the lead,
    // but never queue or send it an email.
    addBreadcrumb("Saving to Firebase and queueing email");
    let docRef: { id: string; update: (data: Record<string, unknown>) => Promise<unknown> } | undefined;
    let queueId: string | undefined;

    if (db) {
      try {
        [docRef, queueId] = await Promise.all([
          db.collection("email_submissions").add({
            email: cleanEmail,
            name: extractedName,
            timestamp: now,
            ipHash: ipHash,
            userAgent: userAgent,
            status: "queued",
            source: "hero_form",
            submissionId: submissionId,
            locale: locale || "en",
            ...originField(origin),
            ...(recaptchaVerified ? {} : { recaptcha: recaptchaToken ? ("failed" as const) : ("missing" as const) }),
          }),
          recaptchaVerified
            ? queueEmail(cleanEmail, {
                source: "hero_form",
                ipHash,
                userAgent,
                locale: locale || "en",
                personalization: {
                  formType: "hero",
                  recipientName: extractedName, // From email prefix if parseable
                },
              })
            : undefined,
        ]);

        logger.success("Saved to Firebase and queued email", {
          docId: docRef.id,
          queueId,
        });
      } catch (error) {
        logger.warn("Firestore save/queue failed — degrading to Brevo-only", {
          error,
        });
        docRef = undefined;
        queueId = undefined;
      }
    }

    // The hero form's only email goes to the submitter, so an unverified
    // lead ends here: stored (when Firestore is up), same success response, nothing sent.
    if (!recaptchaVerified) {
      if (!docRef) {
        throw new ServiceError(
          "Database temporarily unavailable",
          "Firebase",
          true,
        );
      }
      logger.success("Submission stored without email (no reCAPTCHA token)", {
        docId: docRef.id,
        duration: Date.now() - timer,
      });
      return { success: true, queued: true, submissionId };
    }

    // 7. ATTEMPT IMMEDIATE SEND (with graceful degradation)
    addBreadcrumb("Attempting immediate email send");
    let messageId: string | undefined;
    let immediateSuccess = false;

    try {
      // Validate API key before attempting to send
      if (
        !process.env.BREVO_API_KEY ||
        process.env.BREVO_API_KEY.trim() === ""
      ) {
        throw new ServiceError(
          "BREVO_API_KEY is not configured",
          "Brevo",
          false,
        );
      }

      const brevoAPI = getTransactionalEmailsAPI();
      const message: Brevo.SendTransacEmailRequest = {};
      message.sender = {
        name: EMAIL_CONFIG.sender.name,
        email: EMAIL_CONFIG.sender.email,
      };
      message.to = [
        {
          email: cleanEmail,
        },
      ];
      message.subject = EMAIL_SUBJECTS.heroForm;
      message.htmlContent = heroFormTemplate({
        email: cleanEmail,
        recipientName: extractedName,
        locale: locale || "en",
      });

      // 7a. SEND EMAIL (with retry logic - 3 attempts with exponential backoff)
      if (!(await consumeEmailBudget())) {
        throw new ServiceError("Daily email budget exhausted", "Brevo", true);
      }
      try {
        const emailResult = await retryAsync(
          () => brevoAPI.sendTransacEmail(message),
          { maxAttempts: 3, initialDelayMs: 1000, maxDelayMs: 5000 },
        );
        messageId = emailResult.messageId;
        logger.success("Email sent successfully", { messageId });
        immediateSuccess = true;
      } catch (sendError) {
        // All retry attempts failed
        logger.warn("Email send failed after 3 attempts", {
          error: sendError,
        });
        throw sendError; // Let outer catch block handle it
      }

      // 7b. ADD CONTACT TO BREVO LIST
      // Normally deferred to the queue processor; when Firestore is unavailable, save directly to Brevo so the lead isn't lost.
      if (!docRef) {
        try {
          await addContactToBrevo({
            email: cleanEmail,
            listIds: [BREVO_CONFIG.lists.leads],
            attributes: {
              ...(extractedName ? { FIRSTNAME: extractedName } : {}),
              SOURCE: "hero_form",
              SIGNUP_DATE: now.toISOString(),
            },
            updateEnabled: true,
          });
        } catch (contactError) {
          logger.warn("Failed to add contact to Brevo in fallback mode (non-critical)", {
            error: contactError,
          });
        }
      } else {
        addBreadcrumb("Contact addition deferred to queue processor");
      }

      // Update Firebase with success status
      if (docRef) {
        try {
          await docRef.update({
            status: "sent",
            brevoMessageId: messageId,
            queueId,
            // Note: brevoContactId will be added by queue processor
          });
          if (queueId) await markQueuedEmailsSent([queueId]);
        } catch (updateError) {
          logger.warn("Failed to update Firebase doc (non-critical)", {
            error: updateError,
          });
        }
      }
    } catch (emailError) {
      if (!queueId) {
        throw emailError instanceof ServiceError
          ? emailError
          : new ServiceError("Could not deliver your request right now. Please try again.", "Brevo", true);
      }
      // GRACEFUL DEGRADATION: Email send failed, but it's queued
      logger.warn("Immediate email send failed, will be processed by queue", {
        error: emailError,
      });
      addBreadcrumb("Email send failed, relying on queue", {
        error: String(emailError),
      });

      // Update Firebase with queued status
      if (docRef) {
        try {
          await docRef.update({
            status: "queued_for_retry",
            immediateError:
              emailError instanceof Error
                ? emailError.message
                : String(emailError),
            queueId,
          });
        } catch (updateError) {
          logger.warn("Failed to update Firebase with queue status", {
            error: updateError,
          });
        }
      }

      // Don't throw - we still return success because it's queued
    }

    // Record duration for logging
    const duration = Date.now() - timer;

    logger.success("Submission completed", {
      duration,
      immediateSuccess,
      queueId,
      messageId,
    });

    return {
      success: true,
      messageId: messageId,
      queued: !immediateSuccess,
      submissionId,
    };
  } catch (error) {
    // Convert to SubmissionError for consistent handling
    const submissionError = toSubmissionError(error);

    const duration = Date.now() - timer;

    logger.error("Submission failed", error, {
      code: submissionError.code,
      userMessage: submissionError.userMessage,
      isRetryable: submissionError.isRetryable,
      duration,
    });

    return {
      success: false,
      error: submissionError.userMessage,
      errorCode: submissionError.code,
      isRetryable: submissionError.isRetryable,
      ...(submissionError instanceof RateLimitError && {
        retryAfter: submissionError.retryAfter,
      }),
    };
  }
}

// Helper: Hash email for logging (GDPR-compliant)
function hashEmail(email: string): string {
  return crypto
    .createHash("sha256")
    .update(email.toLowerCase().trim())
    .digest("hex")
    .substring(0, 16);
}

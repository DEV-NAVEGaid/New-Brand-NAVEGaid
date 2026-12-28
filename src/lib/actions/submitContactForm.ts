"use server";

import { z } from "zod";
import type { Brevo } from "@getbrevo/brevo";
import { getTransactionalEmailsAPI } from "@/lib/brevo/client";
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
import { addContactToBrevo } from "@/lib/actions/addContact";
import { verifyRecaptcha } from "@/lib/utils/recaptcha";
import {
  sanitizeName,
  sanitizeMessage,
  sanitizePhone,
  sanitizeTextField,
} from "@/lib/utils/sanitize";
import { BREVO_CONFIG } from "@/lib/brevo/config";
import {
  getContactFormAdminTemplate,
  getContactFormUserTemplate,
} from "@/lib/email-templates/contactFormTemplate";
import { EMAIL_CONFIG, EMAIL_SUBJECTS } from "@/lib/config/email";
import { retryAsync } from "@/lib/utils/retryAsync";
import { originField } from "@/lib/utils/leadOrigin";
import { contactFormSchema } from "@/lib/schemas/contactForm";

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

// Helper: Hash email for logging (GDPR-compliant)
function hashEmail(email: string): string {
  return crypto
    .createHash("sha256")
    .update(email.toLowerCase().trim())
    .digest("hex")
    .substring(0, 16);
}

// Helper: Extract first/last name from full name
function parseFullName(fullName: string): {
  firstName: string;
  lastName: string;
} {
  const parts = fullName.trim().split(/\s+/);
  const firstName = parts[0] || "";
  const lastName = parts.length > 1 ? parts.slice(1).join(" ") : "";
  return { firstName, lastName };
}


export async function submitContactForm(
  data: {
    name: string;
    email: string;
    phone?: string;
    businessName?: string;
    industry?: string;
    project?: string;
    message: string;
  },
  honeypot?: string,
  recaptchaToken?: string,
  locale?: string,
  /** leadOrigin() from the browser. */
  origin?: unknown,
) {
  const timer = Date.now();

  // Generate submission ID for tracking
  const submissionId = crypto.randomBytes(16).toString("hex");
  const emailHash = hashEmail(data.email);

  const logger = createLogger({
    submissionId,
    emailHash,
    module: "submitContactForm",
  });

  try {
    logger.info("Starting contact form submission processing");
    addBreadcrumb("Contact submission started", { submissionId, emailHash });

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
      const recaptchaResult = await verifyRecaptcha(recaptchaToken, "contact_form");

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

    // 2. INPUT VALIDATION
    addBreadcrumb("Validating contact form inputs");
    let validatedData: z.infer<typeof contactFormSchema>;
    try {
      validatedData = contactFormSchema.parse(data);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const firstError = error.issues[0];
        logger.warn("Validation failed", { error: firstError });
        throw new ValidationError(
          `Validation failed: ${firstError.path.join(".")}`,
          firstError.message,
        );
      }
      throw error;
    }

    // Sanitize all inputs to prevent XSS and injection attacks
    const cleanEmail = validatedData.email; // Already sanitized by Zod (lowercase, trim)
    const cleanName = sanitizeName(validatedData.name);
    const cleanPhone = sanitizePhone(validatedData.phone || "");
    const cleanBusinessName = sanitizeTextField(validatedData.businessName || "");
    const cleanIndustry = sanitizeTextField(validatedData.industry || "");
    const cleanProject = sanitizeTextField(validatedData.project || "");
    const cleanMessage = sanitizeMessage(validatedData.message);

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
          .collection("contact_submissions")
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
    if (!(await consume(`form:contact_form:${ipHash}`, 5, 3600))) {
      logger.warn("IP rate limit exceeded");
      throw new RateLimitError(
        "IP rate limit exceeded for contact forms",
        3600,
      );
    }

    // 5 & 6. SAVE TO FIRESTORE AND QUEUE EMAILS (in parallel for better performance)
    // Without a reCAPTCHA token the address is unverified: the admin is
    // still notified, but the submitter is never queued or sent an email.
    addBreadcrumb("Saving to Firebase and queueing emails");
    let docRef: { id: string; update: (data: Record<string, unknown>) => Promise<unknown> } | undefined;
    let adminQueueId: string | undefined;
    let userQueueId: string | undefined;

    if (db) {
      try {
        // Save submission to Firestore
        const submissionData = {
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          businessName: cleanBusinessName,
          industry: cleanIndustry,
          project: cleanProject,
          message: cleanMessage,
          timestamp: now,
          ipHash: ipHash,
          userAgent: userAgent,
          status: "queued" as const,
          source: "contact_form" as const,
          submissionId: submissionId,
          locale: locale || "en",
          ...originField(origin),
          ...(recaptchaVerified ? {} : { recaptcha: recaptchaToken ? ("failed" as const) : ("missing" as const) }),
        };

        [docRef, adminQueueId, userQueueId] = await Promise.all([
          db.collection("contact_submissions").add(submissionData),
          // Queue admin notification email (no personalization needed - internal use)
          queueEmail(process.env.BREVO_SENDER_EMAIL || "dev@navegaid.com", {
            source: "contact_form_admin",
            ipHash,
            userAgent,
          }),
          // Queue user thank-you email with personalization
          recaptchaVerified
            ? queueEmail(cleanEmail, {
                source: "contact_form_user",
                ipHash,
                userAgent,
                locale: locale || "en",
                personalization: {
                  formType: "contact",
                  recipientName: cleanName,
                  additionalContext: {
                    phone: cleanPhone || undefined,
                    projectType: cleanProject || undefined,
                    messagePreview: cleanMessage.substring(0, 100),
                  },
                },
              })
            : undefined,
        ]);

        logger.success("Saved to Firebase and queued emails", {
          docId: docRef.id,
          adminQueueId,
          userQueueId,
        });
      } catch (error) {
        logger.warn("Firestore save/queue failed — degrading to Brevo-only", {
          error,
        });
        docRef = undefined;
        adminQueueId = undefined;
        userQueueId = undefined;
      }
    }

    // 7. ATTEMPT IMMEDIATE SEND (with graceful degradation)
    addBreadcrumb("Attempting immediate email send");
    let adminMessageId: string | undefined;
    let userMessageId: string | undefined;
    let brevoContactId: number | undefined;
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

      // 7a. SEND ADMIN NOTIFICATION EMAIL
      const adminTemplate = getContactFormAdminTemplate({
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        businessName: cleanBusinessName,
        industry: cleanIndustry,
        project: cleanProject,
        message: cleanMessage,
      });

      const adminMessage: Brevo.SendTransacEmailRequest = {};
      adminMessage.sender = {
        name: `${EMAIL_CONFIG.sender.name} Contact Form`,
        email: EMAIL_CONFIG.sender.email,
      };
      adminMessage.to = [
        {
          email: EMAIL_CONFIG.sender.email,
        },
      ];
      adminMessage.subject = EMAIL_SUBJECTS.contactForm.admin;
      adminMessage.htmlContent = adminTemplate.htmlContent;

      if (!(await consumeEmailBudget())) {
        throw new ServiceError("Daily email budget exhausted", "Brevo", true);
      }
      try {
        const adminEmailResult = await retryAsync(
          () => brevoAPI.sendTransacEmail(adminMessage),
          { maxAttempts: 3, initialDelayMs: 1000, maxDelayMs: 5000 },
        );
        adminMessageId = adminEmailResult.messageId;
        logger.success("Admin notification email sent", {
          messageId: adminMessageId,
        });
      } catch (sendError) {
        logger.warn("Admin email send failed after 3 attempts", {
          error: sendError,
        });
        throw sendError;
      }

      // 7b-c. Only a reCAPTCHA-verified address gets a thank-you email or
      // joins the Brevo list.
      if (recaptchaVerified) {
        // 7b. SEND USER THANK-YOU EMAIL
        const userTemplate = getContactFormUserTemplate(
          cleanName,
          cleanEmail,
          {
            phone: cleanPhone || undefined,
            projectType: cleanProject || undefined,
            messagePreview: cleanMessage.substring(0, 100),
          },
          locale || "en",
        );

        const userMessage: Brevo.SendTransacEmailRequest = {};
        userMessage.sender = {
          name: EMAIL_CONFIG.sender.name,
          email: EMAIL_CONFIG.sender.email,
        };
        userMessage.to = [
          {
            email: cleanEmail,
          },
        ];
        userMessage.subject = EMAIL_SUBJECTS.contactForm.user;
        userMessage.htmlContent = userTemplate.htmlContent;

        if (!(await consumeEmailBudget())) {
          throw new ServiceError("Daily email budget exhausted", "Brevo", true);
        }
        try {
          const userEmailResult = await retryAsync(
            () => brevoAPI.sendTransacEmail(userMessage),
            { maxAttempts: 3, initialDelayMs: 1000, maxDelayMs: 5000 },
          );
          userMessageId = userEmailResult.messageId;
          logger.success("User thank-you email sent", {
            messageId: userMessageId,
          });
        } catch (sendError) {
          logger.warn("User email send failed after 3 attempts", {
            error: sendError,
          });
          throw sendError;
        }

        // 7c. ADD CONTACT TO BREVO LIST (deferred - non-critical operation)
        addBreadcrumb("Adding contact to Brevo list");
        try {
          const { firstName, lastName } = parseFullName(cleanName);

          const contactResult = await addContactToBrevo({
            email: cleanEmail,
            listIds: [BREVO_CONFIG.lists.contacts], // ID: 7
            attributes: {
              FIRSTNAME: firstName,
              LASTNAME: lastName,
              SMS: cleanPhone,
              SOURCE: "contact_form",
              SIGNUP_DATE: now.toISOString(),
              BUSINESS_NAME: cleanBusinessName || "Not specified",
              INDUSTRY: cleanIndustry || "Not specified",
              PROJECT_TYPE: cleanProject || "Not specified",
              MESSAGE_PREVIEW: cleanMessage.substring(0, 100),
            },
            updateEnabled: true,
          });

          if (contactResult.success && contactResult.contactId) {
            brevoContactId = contactResult.contactId;
            logger.success("Contact added to Brevo", {
              contactId: brevoContactId,
            });
          }
        } catch (contactError) {
          logger.warn("Failed to add contact to Brevo (non-critical)", {
            error: contactError,
          });
          // Don't throw - emails were sent successfully
        }
      }
      immediateSuccess = true;

      // Update Firebase with success status
      if (docRef) {
        try {
          await docRef.update({
            status: "sent",
            brevoAdminMessageId: adminMessageId,
            brevoUserMessageId: userMessageId,
            brevoContactId: brevoContactId,
            adminQueueId,
            userQueueId,
          });
          if (adminQueueId || userQueueId) await markQueuedEmailsSent([adminQueueId, userQueueId]);
        } catch (updateError) {
          logger.warn("Failed to update Firebase doc (non-critical)", {
            error: updateError,
          });
        }
      }
    } catch (emailError) {
      if (!adminQueueId) {
        throw emailError instanceof ServiceError
          ? emailError
          : new ServiceError("Could not deliver your message right now. Please try again.", "Brevo", true);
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
            adminQueueId,
            userQueueId,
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

    logger.success("Contact submission completed", {
      duration,
      immediateSuccess,
      adminMessageId,
      userMessageId,
      brevoContactId,
    });

    return {
      success: true,
      adminMessageId,
      userMessageId,
      contactId: brevoContactId,
      queued: !immediateSuccess,
      submissionId,
    };
  } catch (error) {
    // Convert to SubmissionError for consistent handling
    const submissionError = toSubmissionError(error);

    const duration = Date.now() - timer;

    logger.error("Contact submission failed", error, {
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

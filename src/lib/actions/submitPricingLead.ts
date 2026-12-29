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
import { verifyRecaptcha } from "@/lib/utils/recaptcha";
import { addContactToBrevo } from "@/lib/actions/addContact";
import { BREVO_CONFIG } from "@/lib/brevo/config";
import {
  getPricingLeadAdminTemplate,
  getPricingLeadUserTemplate,
} from "@/lib/email-templates/pricingLeadTemplate";
import { EMAIL_CONFIG } from "@/lib/config/email";
import { retryAsync } from "@/lib/utils/retryAsync";
import { pricingLeadSchema } from "@/lib/schemas/pricingForm";
import {
  sanitizeName,
  sanitizeMessage,
  sanitizeTextField,
} from "@/lib/utils/sanitize";
import { originField } from "@/lib/utils/leadOrigin";

async function getClientIp(): Promise<string> {
  const headersList = await headers();
  const forwardedFor = headersList.get("x-forwarded-for");
  const realIp = headersList.get("x-real-ip");
  // No cf-connecting-ip: not behind Cloudflare, so it's client-controlled.
  const ip = realIp || forwardedFor?.split(",")[0] || "unknown";
  return ip.trim();
}

function hashIp(ip: string): string {
  return crypto.createHash("sha256").update(ip).digest("hex");
}

function hashEmail(email: string): string {
  return crypto
    .createHash("sha256")
    .update(email.toLowerCase().trim())
    .digest("hex")
    .substring(0, 16);
}

function parseFullName(fullName: string): {
  firstName: string;
  lastName: string;
} {
  const parts = fullName.trim().split(/\s+/);
  const firstName = parts[0] || "";
  const lastName = parts.length > 1 ? parts.slice(1).join(" ") : "";
  return { firstName, lastName };
}

export async function submitPricingLead(
  data: {
    name: string;
    email: string;
    company?: string;
    projectDescription?: string;
    platform: string;
    estimatedPrice: number;
    wizardSummary: string;
    aiEstimate?: {
      lowEstimate: number;
      highEstimate: number;
      timeRangeLow: number;
      timeRangeHigh: number;
      confidence: number;
      assumptions: string[];
    };
    chatTranscript?: string;
  },
  honeypot?: string,
  recaptchaToken?: string,
  /** leadOrigin() from the browser. */
  origin?: unknown,
) {
  const timer = Date.now();
  const submissionId = crypto.randomBytes(16).toString("hex");
  const emailHash = hashEmail(data.email);

  const logger = createLogger({
    submissionId,
    emailHash,
    module: "submitPricingLead",
  });

  try {
    logger.info("Starting pricing lead submission processing");
    addBreadcrumb("Pricing lead submission started", {
      submissionId,
      emailHash,
    });

    // Validate environment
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

    // Honeypot check
    if (honeypot && honeypot.trim() !== "") {
      logger.warn("Bot detected - honeypot filled");
      throw new BotDetectionError("honeypot");
    }

    // reCAPTCHA verification (if token provided)
    let recaptchaVerified = false;
    if (recaptchaToken) {
      const recaptchaResult = await verifyRecaptcha(recaptchaToken, "pricing_lead");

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

    // Validate form fields and the wizard's payload
    let validatedData: z.infer<typeof pricingLeadSchema>;
    try {
      validatedData = pricingLeadSchema.parse(data);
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

    // Sanitize inputs
    const cleanEmail = validatedData.email;
    const cleanName = sanitizeName(validatedData.name);
    const cleanCompany = sanitizeTextField(validatedData.company || "");
    const cleanDescription = sanitizeMessage(
      validatedData.projectDescription || "",
    );
    const cleanPlatform = validatedData.platform;
    const cleanSummary = sanitizeMessage(validatedData.wizardSummary);
    const { estimatedPrice, aiEstimate } = validatedData;
    const cleanTranscript = validatedData.chatTranscript
      ? sanitizeMessage(validatedData.chatTranscript)
      : undefined;

    // Get client info
    const headersList = await headers();
    const clientIp = await getClientIp();
    const ipHash = hashIp(clientIp);
    const userAgent = headersList.get("user-agent") || "unknown";

    // Rate limiting
    let db: ReturnType<typeof initFirebaseAdmin> | null = null;
    const now = new Date();

    try {
      db = initFirebaseAdmin();
    } catch (firebaseError) {
      logger.warn("Firebase initialization failed — degrading to Brevo-only", {
        error: firebaseError,
      });
    }

    if (db) {
      try {
        const tenMinutesAgo = new Date(now.getTime() - 10 * 60 * 1000);
        const recentEmailSubmissions = await db
          .collection("pricing_submissions")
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

    // IP rate limit (max 5 per hour), fails open to memory when Firestore is unavailable
    if (!(await consume(`form:pricing_lead:${ipHash}`, 5, 3600))) {
      logger.warn("IP rate limit exceeded");
      throw new RateLimitError(
        "IP rate limit exceeded for pricing leads",
        3600,
      );
    }

    // Save to Firestore and queue emails. Without a reCAPTCHA token the
    // address is unverified: the admin is notified, the submitter never is.
    let docRef: { id: string; update: (data: Record<string, unknown>) => Promise<unknown> } | undefined;
    let adminQueueId: string | undefined;
    let userQueueId: string | undefined;

    if (db) {
      try {
        const submissionData = {
          name: cleanName,
          email: cleanEmail,
          company: cleanCompany,
          projectDescription: cleanDescription,
          platform: cleanPlatform,
          estimatedPrice,
          currency: "EUR" as const,
          wizardSummary: cleanSummary,
          ...(aiEstimate && { aiEstimate }),
          ...(cleanTranscript && { chatTranscript: cleanTranscript }),
          timestamp: now,
          ipHash,
          userAgent,
          status: "queued" as const,
          source: "pricing_wizard" as const,
          submissionId,
          ...originField(origin),
          ...(recaptchaVerified ? {} : { recaptcha: recaptchaToken ? ("failed" as const) : ("missing" as const) }),
        };

        [docRef, adminQueueId, userQueueId] = await Promise.all([
          db.collection("pricing_submissions").add(submissionData),
          queueEmail(process.env.BREVO_SENDER_EMAIL || "dev@navegaid.com", {
            source: "pricing_lead_admin",
            ipHash,
            userAgent,
          }),
          recaptchaVerified
            ? queueEmail(cleanEmail, {
                source: "pricing_lead_user",
                ipHash,
                userAgent,
                personalization: {
                  formType: "contact",
                  recipientName: cleanName,
                  additionalContext: {
                    projectType: cleanPlatform,
                    messagePreview: `Estimated: €${estimatedPrice}`,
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

    // Attempt immediate send
    let adminMessageId: string | undefined;
    let userMessageId: string | undefined;
    let brevoContactId: number | undefined;
    let immediateSuccess = false;

    try {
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

      const templateData = {
        name: cleanName,
        email: cleanEmail,
        company: cleanCompany,
        projectDescription: cleanDescription,
        platform: cleanPlatform,
        estimatedPrice,
        wizardSummary: cleanSummary,
        ...(aiEstimate && { aiEstimate }),
        ...(cleanTranscript && { chatTranscript: cleanTranscript }),
      };

      // Admin notification
      const adminTemplate = getPricingLeadAdminTemplate(templateData);
      const adminMessage: Brevo.SendTransacEmailRequest = {};
      adminMessage.sender = {
        name: `${EMAIL_CONFIG.sender.name} Pricing`,
        email: EMAIL_CONFIG.sender.email,
      };
      adminMessage.to = [{ email: EMAIL_CONFIG.sender.email }];
      adminMessage.subject = adminTemplate.subject;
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

      // Only a reCAPTCHA-verified address gets a confirmation email or
      // joins the Brevo list.
      if (recaptchaVerified) {
        // User confirmation
        const userTemplate = getPricingLeadUserTemplate(templateData);
        const userMessage: Brevo.SendTransacEmailRequest = {};
        userMessage.sender = {
          name: EMAIL_CONFIG.sender.name,
          email: EMAIL_CONFIG.sender.email,
        };
        userMessage.to = [{ email: cleanEmail }];
        userMessage.subject = userTemplate.subject;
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
          logger.success("User confirmation email sent", {
            messageId: userMessageId,
          });
        } catch (sendError) {
          logger.warn("User email send failed after 3 attempts", {
            error: sendError,
          });
          throw sendError;
        }

        // Add contact to Brevo list
        try {
          const { firstName, lastName } = parseFullName(cleanName);
          const contactResult = await addContactToBrevo({
            email: cleanEmail,
            listIds: [BREVO_CONFIG.lists.leads],
            attributes: {
              FIRSTNAME: firstName,
              LASTNAME: lastName,
              SOURCE: "pricing_wizard",
              SIGNUP_DATE: now.toISOString(),
              BUSINESS_NAME: cleanCompany || "Not specified",
              PROJECT_TYPE: cleanPlatform,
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
        }
      }
      immediateSuccess = true;

      // Update Firebase with success
      if (docRef) {
        try {
          await docRef.update({
            status: "sent",
            brevoAdminMessageId: adminMessageId,
            brevoUserMessageId: userMessageId,
            brevoContactId,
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
          : new ServiceError("Could not deliver your request right now. Please try again.", "Brevo", true);
      }
      logger.warn("Immediate email send failed, will be processed by queue", {
        error: emailError,
      });
      addBreadcrumb("Email send failed, relying on queue", {
        error: String(emailError),
      });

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
    }

    const duration = Date.now() - timer;

    logger.success("Pricing lead submission completed", {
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
    const submissionError = toSubmissionError(error);
    const duration = Date.now() - timer;

    logger.error("Pricing lead submission failed", error, {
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

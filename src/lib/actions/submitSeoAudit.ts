"use server";

import { z } from "zod";
import type { Brevo } from "@getbrevo/brevo";
import { getTransactionalEmailsAPI } from "@/lib/brevo/client";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { validateServerEnv, getEnvErrorMessage } from "@/lib/utils/validateEnv";
import { headers } from "next/headers";
import crypto from "crypto";
import { createLogger } from "@/lib/monitoring/logger";
import { addBreadcrumb, startTransaction } from "@/lib/monitoring/sentry";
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
  getSeoAuditAdminTemplate,
  getSeoAuditUserTemplate,
} from "@/lib/email-templates/seoAuditTemplate";
import { EMAIL_CONFIG } from "@/lib/config/email";
import { retryAsync } from "@/lib/utils/retryAsync";
import { seoAuditFormSchema } from "@/lib/schemas/seoAuditForm";
import {
  sanitizeName,
  sanitizeMessage,
  sanitizeTextField,
} from "@/lib/utils/sanitize";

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

export interface SeoAuditSubmission {
  websiteUrl: string;
  name: string;
  email: string;
  phone?: string;
  sells?: string;
  revenueBand?: string;
  markets?: string;
  seoProvider?: string;
  mainGoal?: string;
  platform?: string;
  platformOther?: string;
  /** Which SEO pricing card opened the modal. */
  plan?: string;
}

/**
 * SEO Free Audit and Strategy Call lead.
 *
 * Mirrors the submitPricingLead pipeline but writes to its own Firestore
 * collection so the SEO and development funnels never mix.
 */
export async function submitSeoAudit(
  data: SeoAuditSubmission,
  honeypot?: string,
  recaptchaToken?: string,
) {
  const transaction = startTransaction("submitSeoAudit", "http.server");
  const timer = Date.now();
  const submissionId = crypto.randomBytes(16).toString("hex");
  const emailHash = hashEmail(data.email);

  const logger = createLogger({
    submissionId,
    emailHash,
    module: "submitSeoAudit",
  });

  try {
    logger.info("Starting SEO audit submission processing");
    addBreadcrumb("SEO audit submission started", { submissionId, emailHash });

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

    if (honeypot && honeypot.trim() !== "") {
      logger.warn("Bot detected - honeypot filled");
      throw new BotDetectionError("honeypot");
    }

    let recaptchaVerified = false;
    if (recaptchaToken) {
      const recaptchaResult = await verifyRecaptcha(recaptchaToken, "seo_audit");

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

    let validatedData: z.infer<typeof seoAuditFormSchema>;
    try {
      validatedData = seoAuditFormSchema.parse(data);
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
    const cleanWebsiteUrl = sanitizeTextField(validatedData.websiteUrl);
    const cleanPhone = sanitizeTextField(validatedData.phone || "");
    const cleanSells = sanitizeTextField(validatedData.sells || "");
    const cleanRevenueBand = sanitizeTextField(validatedData.revenueBand || "");
    const cleanMarkets = sanitizeMessage(validatedData.markets || "");
    const cleanSeoProvider = sanitizeTextField(validatedData.seoProvider || "");
    const cleanMainGoal = sanitizeMessage(validatedData.mainGoal || "");
    const cleanPlan = sanitizeTextField(validatedData.plan || "");
    // The "other" free text replaces the option id -- the sales team wants the
    // answer, not the fact that a radio said "other".
    const cleanPlatform = sanitizeTextField(
      validatedData.platform === "other"
        ? validatedData.platformOther || "other"
        : validatedData.platform || "",
    );

    const headersList = await headers();
    const clientIp = await getClientIp();
    const ipHash = hashIp(clientIp);
    const userAgent = headersList.get("user-agent") || "unknown";

    let db;
    const now = new Date();

    try {
      db = initFirebaseAdmin();
    } catch (firebaseError) {
      logger.error("Firebase initialization failed", firebaseError);
      throw new ServiceError(
        "Database temporarily unavailable",
        "Firebase",
        true,
      );
    }

    const tenMinutesAgo = new Date(now.getTime() - 10 * 60 * 1000);
    const recentEmailSubmissions = await db
      .collection("seo_audit_submissions")
      .where("email", "==", cleanEmail)
      .where("timestamp", ">=", tenMinutesAgo)
      .limit(1)
      .get();

    if (!recentEmailSubmissions.empty) {
      logger.warn("Duplicate email detected");
      throw new DuplicateSubmissionError(600);
    }

    // IP rate limit (max 5 per hour), atomic across instances
    if (!(await consume(`form:seo_audit:${ipHash}`, 5, 3600))) {
      logger.warn("IP rate limit exceeded");
      throw new RateLimitError("IP rate limit exceeded for SEO audits", 3600);
    }

    const templateData = {
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      websiteUrl: cleanWebsiteUrl,
      sells: cleanSells,
      revenueBand: cleanRevenueBand,
      markets: cleanMarkets,
      seoProvider: cleanSeoProvider,
      mainGoal: cleanMainGoal,
      platform: cleanPlatform,
      plan: cleanPlan,
    };

    // Without a reCAPTCHA token the address is unverified: the admin is
    // notified, the submitter is never queued or sent an email.
    let docRef;
    let adminQueueId: string;
    let userQueueId: string | undefined;

    try {
      const submissionData = {
        ...templateData,
        timestamp: now,
        ipHash,
        userAgent,
        status: "queued" as const,
        source: "seo_audit" as const,
        submissionId,
        ...(recaptchaVerified ? {} : { recaptcha: recaptchaToken ? ("failed" as const) : ("missing" as const) }),
      };

      [docRef, adminQueueId, userQueueId] = await Promise.all([
        db.collection("seo_audit_submissions").add(submissionData),
        queueEmail(process.env.BREVO_SENDER_EMAIL || "dev@navegaid.com", {
          source: "seo_audit_admin",
          ipHash,
          userAgent,
        }),
        recaptchaVerified
          ? queueEmail(cleanEmail, {
              source: "seo_audit_user",
              ipHash,
              userAgent,
              personalization: {
                formType: "contact",
                recipientName: cleanName,
                additionalContext: {
                  projectType: cleanPlatform || "SEO",
                  messagePreview: `Free SEO audit for ${cleanWebsiteUrl}`,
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
      if (
        error &&
        typeof error === "object" &&
        "message" in error &&
        (error as Error).message.includes("queue")
      ) {
        logger.error("Failed to queue email", error);
        throw new ServiceError(
          "Failed to queue email for delivery",
          "Email queue",
          true,
        );
      }
      throw error;
    }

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

      const adminTemplate = getSeoAuditAdminTemplate(templateData);
      const adminMessage: Brevo.SendTransacEmailRequest = {};
      adminMessage.sender = {
        name: `${EMAIL_CONFIG.sender.name} SEO`,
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
        const userTemplate = getSeoAuditUserTemplate(templateData);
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

        try {
          const { firstName, lastName } = parseFullName(cleanName);
          const contactResult = await addContactToBrevo({
            email: cleanEmail,
            listIds: [BREVO_CONFIG.lists.leads],
            attributes: {
              FIRSTNAME: firstName,
              LASTNAME: lastName,
              SOURCE: "seo_audit",
              SIGNUP_DATE: now.toISOString(),
              BUSINESS_NAME: cleanWebsiteUrl,
              PROJECT_TYPE: cleanPlatform || "SEO",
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

      try {
        await docRef.update({
          status: "sent",
          brevoAdminMessageId: adminMessageId,
          brevoUserMessageId: userMessageId,
          brevoContactId,
          adminQueueId,
          userQueueId,
        });
        await markQueuedEmailsSent([adminQueueId, userQueueId]);
      } catch (updateError) {
        logger.warn("Failed to update Firebase doc (non-critical)", {
          error: updateError,
        });
      }
    } catch (emailError) {
      logger.warn("Immediate email send failed, will be processed by queue", {
        error: emailError,
      });
      addBreadcrumb("Email send failed, relying on queue", {
        error: String(emailError),
      });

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

    const duration = Date.now() - timer;
    if (transaction) transaction.finish();

    logger.success("SEO audit submission completed", {
      duration,
      immediateSuccess,
      adminMessageId,
      userMessageId,
      brevoContactId,
    });

    return {
      success: true as const,
      adminMessageId,
      userMessageId,
      contactId: brevoContactId,
      queued: !immediateSuccess,
      submissionId,
    };
  } catch (error) {
    const submissionError = toSubmissionError(error);
    const duration = Date.now() - timer;

    logger.error("SEO audit submission failed", error, {
      code: submissionError.code,
      userMessage: submissionError.userMessage,
      isRetryable: submissionError.isRetryable,
      duration,
    });

    if (transaction) transaction.finish();

    return {
      success: false as const,
      error: submissionError.userMessage,
      errorCode: submissionError.code,
      isRetryable: submissionError.isRetryable,
      ...(submissionError instanceof RateLimitError && {
        retryAfter: submissionError.retryAfter,
      }),
    };
  }
}

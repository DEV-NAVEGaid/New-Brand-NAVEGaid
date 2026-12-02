/**
 * Email Queue System with Background Processing
 * Ensures no submissions are lost even if Brevo API fails
 */

import { initFirebaseAdmin } from "@/lib/firebase/admin";
import type { Brevo } from "@getbrevo/brevo";
import { getTransactionalEmailsAPI } from "@/lib/brevo/client";
import { addContactToBrevo } from "@/lib/actions/addContact";
import { BREVO_CONFIG } from "@/lib/brevo/config";
import { createLogger } from "@/lib/monitoring/logger";
import { retryWithBackoff, isRetryableError } from "@/lib/utils/retry";
import { heroFormTemplate } from "@/lib/email-templates/heroFormTemplate";
import { getContactFormUserTemplate } from "@/lib/email-templates/contactFormTemplate";
import { EMAIL_SUBJECTS, EMAIL_CONFIG } from "@/lib/config/email";
import crypto from "crypto";
import { escapeHtml } from "@/lib/utils/sanitize";
import { consume } from "@/lib/rate-limit/limiter";

const logger = createLogger({ module: "emailQueue" });

/**
 * Brevo's free plan allows 300 emails/day for the whole site; the lead forms
 * and this queue share 200 of them. Call once right before each send: false
 * means the day's budget is spent and the email must wait.
 */
export function consumeEmailBudget(): Promise<boolean> {
  return consume("forms:email", 200, 86400);
}

/**
 * Close queue items whose email the form already delivered, so the cron
 * doesn't send them a second time.
 */
export async function markQueuedEmailsSent(
  queueIds: Array<string | undefined>,
): Promise<void> {
  const db = initFirebaseAdmin();
  await Promise.all(
    queueIds
      .filter((id): id is string => Boolean(id))
      .map((id) => db.collection("email_queue").doc(id).update({ status: "sent" })),
  );
}

export interface QueuedEmail {
  id?: string;
  email: string;
  status: "queued" | "processing" | "sent" | "failed" | "retrying";
  attempts: number;
  maxAttempts: number;
  createdAt: Date;
  lastAttemptAt?: Date;
  nextRetryAt?: Date;
  error?: string;
  brevoMessageId?: string;
  brevoContactId?: number;
  locale?: string;
  metadata?: {
    source?: string;
    ipHash?: string;
    userAgent?: string;
    locale?: string;
    // Personalization data for template generation
    personalization?: {
      recipientName?: string;
      formType: "hero" | "contact" | "cta";
      additionalContext?: {
        phone?: string;
        projectType?: string;
        messagePreview?: string;
      };
    };
  };
}

const MAX_ATTEMPTS = 5;
const RETRY_DELAYS = [60, 300, 900, 3600, 7200]; // 1min, 5min, 15min, 1hr, 2hr

/**
 * Add email to queue
 */
export async function queueEmail(
  email: string,
  metadata?: QueuedEmail["metadata"],
): Promise<string> {
  try {
    const db = initFirebaseAdmin();
    const now = new Date();

    const queueItem: Omit<QueuedEmail, "id"> = {
      email: email.toLowerCase().trim(),
      status: "queued",
      attempts: 0,
      maxAttempts: MAX_ATTEMPTS,
      createdAt: now,
      nextRetryAt: now, // Process immediately
      locale: metadata?.locale || "en",
      metadata,
    };

    const docRef = await db.collection("email_queue").add(queueItem);

    logger.info("Email queued", {
      queueId: docRef.id,
      emailHash: hashEmail(email),
    });

    return docRef.id;
  } catch (error) {
    logger.error("Failed to queue email", error);
    throw error;
  }
}

/**
 * Process queued emails (called by cron job)
 */
export async function processEmailQueue(): Promise<{
  processed: number;
  succeeded: number;
  failed: number;
}> {
  const startTime = logger.startTimer();
  let processed = 0;
  let succeeded = 0;
  let failed = 0;

  try {
    const db = initFirebaseAdmin();
    const now = new Date();

    // Get emails ready for processing
    const snapshot = await db
      .collection("email_queue")
      .where("status", "in", ["queued", "retrying"])
      .where("nextRetryAt", "<=", now)
      .where("attempts", "<", MAX_ATTEMPTS)
      .limit(50) // Process 50 at a time
      .get();

    logger.info(`Found ${snapshot.size} emails to process`);

    for (const doc of snapshot.docs) {
      const queueItem = doc.data() as QueuedEmail;

      // Checked before the item is touched, so the rest stay queued as-is
      // for the next run instead of draining the day's Brevo quota.
      if (!(await consumeEmailBudget())) {
        logger.warn("Daily email budget exhausted, stopping queue run", {
          remaining: snapshot.size - processed,
        });
        break;
      }
      processed++;

      try {
        // Mark as processing
        await doc.ref.update({
          status: "processing",
          lastAttemptAt: now,
          attempts: queueItem.attempts + 1,
        });

        // Send email (pass metadata for better tracking)
        const result = await sendQueuedEmail(
          queueItem.email,
          queueItem.metadata,
          queueItem.locale,
        );

        // Mark as sent
        await doc.ref.update({
          status: "sent",
          brevoMessageId: result.messageId,
          brevoContactId: result.contactId,
          error: null,
        });

        succeeded++;
        logger.success("Email sent from queue", {
          queueId: doc.id,
          emailHash: hashEmail(queueItem.email),
          attempts: queueItem.attempts + 1,
        });
      } catch (error) {
        const attempts = queueItem.attempts + 1;
        const shouldRetry = attempts < MAX_ATTEMPTS && isRetryableError(error);

        if (shouldRetry) {
          // Calculate next retry time
          const retryDelay = RETRY_DELAYS[attempts - 1] || 7200;
          const nextRetryAt = new Date(now.getTime() + retryDelay * 1000);

          await doc.ref.update({
            status: "retrying",
            error: error instanceof Error ? error.message : String(error),
            nextRetryAt,
          });

          logger.warn("Email send failed, will retry", {
            queueId: doc.id,
            emailHash: hashEmail(queueItem.email),
            attempts,
            nextRetryAt,
            error,
          });
        } else {
          // Max attempts reached or non-retryable error
          const errorMessage =
            error instanceof Error ? error.message : String(error);

          await doc.ref.update({
            status: "failed",
            error: errorMessage,
          });

          failed++;
          logger.error("Email send failed permanently", error, {
            queueId: doc.id,
            emailHash: hashEmail(queueItem.email),
            attempts,
          });

          // Notify admin of permanently failed email
          await notifyAdminOfFailedEmail(queueItem, doc.id, errorMessage);
        }
      }
    }

    const duration = startTime();
    logger.info("Queue processing complete", {
      processed,
      succeeded,
      failed,
      duration,
    });

    return { processed, succeeded, failed };
  } catch (error) {
    logger.error("Queue processing error", error);
    throw error;
  }
}

/**
 * Send a queued email via Brevo
 */
async function sendQueuedEmail(
  email: string,
  metadata?: QueuedEmail["metadata"],
  locale?: string,
): Promise<{ messageId?: string; contactId?: number }> {
  const cleanEmail = email.toLowerCase().trim();
  const personalization = metadata?.personalization;
  const effectiveLocale = locale || metadata?.locale || "en";

  // Generate email content with personalization
  let htmlContent: string;
  let subject: string;

  if (personalization?.formType === "contact") {
    // Contact form - use personalized template
    const template = getContactFormUserTemplate(
      personalization.recipientName || "Valued Customer",
      cleanEmail,
      personalization.additionalContext,
      effectiveLocale,
    );
    htmlContent = template.htmlContent;
    subject = template.subject;
  } else {
    // Hero or CTA form (or legacy queue items without personalization)
    htmlContent = heroFormTemplate({
      email: cleanEmail,
      recipientName: personalization?.recipientName,
      locale: effectiveLocale,
    });
    subject = EMAIL_SUBJECTS.heroForm;
  }

  // Send email with retry
  const brevoAPI = getTransactionalEmailsAPI();
  const message: Brevo.SendTransacEmailRequest = {};
  message.sender = {
    name: EMAIL_CONFIG.sender.name,
    email: EMAIL_CONFIG.sender.email,
  };
  message.to = [{ email: cleanEmail }];
  message.subject = subject;
  message.htmlContent = htmlContent;

  const emailResult = await retryWithBackoff(
    async () => {
      return await brevoAPI.sendTransacEmail(message);
    },
    {
      maxAttempts: 3,
      baseDelay: 1000,
      shouldRetry: isRetryableError,
    },
  );

  const messageId = emailResult.messageId;

  // Add to contact list (non-critical, don't fail if this errors)
  let contactId: number | undefined;
  try {
    const contactResult = await retryWithBackoff(
      async () => {
        return await addContactToBrevo({
          email: cleanEmail,
          listIds: [BREVO_CONFIG.lists.leads],
          attributes: {
            SOURCE: metadata?.source || "queued_submission",
            SIGNUP_DATE: new Date().toISOString(),
          },
          updateEnabled: true,
        });
      },
      {
        maxAttempts: 2,
        baseDelay: 500,
        shouldRetry: isRetryableError,
      },
    );

    if (contactResult.success && contactResult.contactId) {
      contactId = contactResult.contactId;
    }
  } catch (contactError) {
    logger.warn("Failed to add contact from queue", { error: contactError });
    // Don't throw - email was sent successfully
  }

  return { messageId, contactId };
}

// Queue stats removed - check Firebase Console directly when needed

/**
 * Retry a failed email manually
 */
export async function retryFailedEmail(queueId: string): Promise<void> {
  try {
    const db = initFirebaseAdmin();
    const docRef = db.collection("email_queue").doc(queueId);
    const doc = await docRef.get();

    if (!doc.exists) {
      throw new Error("Queue item not found");
    }

    const queueItem = doc.data() as QueuedEmail;

    if (queueItem.status !== "failed") {
      throw new Error(`Cannot retry email with status: ${queueItem.status}`);
    }

    // Reset for retry
    await docRef.update({
      status: "queued",
      nextRetryAt: new Date(),
      attempts: 0,
      error: null,
    });

    logger.info("Email marked for retry", { queueId });
  } catch (error) {
    logger.error("Failed to retry email", error, { queueId });
    throw error;
  }
}

/**
 * Hash email for logging
 */
function hashEmail(email: string): string {
  return crypto
    .createHash("sha256")
    .update(email)
    .digest("hex")
    .substring(0, 16);
}

/**
 * Send admin notification for permanently failed emails
 * This alerts the team when emails fail after all retry attempts
 */
async function notifyAdminOfFailedEmail(
  queueItem: QueuedEmail,
  queueId: string,
  errorMessage: string
): Promise<void> {
  try {
    const adminEmail = EMAIL_CONFIG.sender.email;

    // Don't send notification if admin email is the one that failed
    if (queueItem.email.toLowerCase() === adminEmail.toLowerCase()) {
      logger.warn("Cannot notify admin - failed email is admin email", {
        queueId,
      });
      return;
    }

    if (!(await consumeEmailBudget())) {
      logger.warn("Daily email budget exhausted, skipping failed-email alert", {
        queueId,
      });
      return;
    }

    const brevoAPI = getTransactionalEmailsAPI();
    const message: Brevo.SendTransacEmailRequest = {};

    message.sender = {
      name: `${EMAIL_CONFIG.sender.name} Alert`,
      email: EMAIL_CONFIG.sender.email,
    };
    message.to = [{ email: adminEmail }];
    message.subject = `⚠️ Email Delivery Failed - Action Required`;
    message.htmlContent = generateFailedEmailNotification(
      queueItem,
      queueId,
      errorMessage
    );

    await brevoAPI.sendTransacEmail(message);
    logger.info("Admin notified of failed email", { queueId });
  } catch (notifyError) {
    // Don't throw - this is a best-effort notification
    logger.warn("Failed to notify admin of failed email", {
      error: notifyError,
      queueId,
    });
  }
}

/**
 * Generate HTML content for failed email notification
 */
function generateFailedEmailNotification(
  queueItem: QueuedEmail,
  queueId: string,
  errorMessage: string
): string {
  const timestamp = new Date().toISOString();
  const source = queueItem.metadata?.source || "unknown";

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Email Delivery Failed</title>
    </head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 20px; background-color: #f5f5f5;">
      <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
        <div style="background: #dc2626; color: white; padding: 20px; text-align: center;">
          <h1 style="margin: 0; font-size: 24px;">⚠️ Email Delivery Failed</h1>
        </div>
        <div style="padding: 24px;">
          <p style="color: #374151; margin-bottom: 20px;">
            An email has permanently failed after ${MAX_ATTEMPTS} retry attempts and requires manual attention.
          </p>

          <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
            <tr>
              <td style="padding: 12px; background: #f9fafb; border: 1px solid #e5e7eb; font-weight: 600; width: 140px;">Queue ID</td>
              <td style="padding: 12px; border: 1px solid #e5e7eb; font-family: monospace;">${escapeHtml(queueId)}</td>
            </tr>
            <tr>
              <td style="padding: 12px; background: #f9fafb; border: 1px solid #e5e7eb; font-weight: 600;">Recipient</td>
              <td style="padding: 12px; border: 1px solid #e5e7eb;">${escapeHtml(queueItem.email)}</td>
            </tr>
            <tr>
              <td style="padding: 12px; background: #f9fafb; border: 1px solid #e5e7eb; font-weight: 600;">Source</td>
              <td style="padding: 12px; border: 1px solid #e5e7eb;">${escapeHtml(source)}</td>
            </tr>
            <tr>
              <td style="padding: 12px; background: #f9fafb; border: 1px solid #e5e7eb; font-weight: 600;">Attempts</td>
              <td style="padding: 12px; border: 1px solid #e5e7eb;">${queueItem.attempts} / ${MAX_ATTEMPTS}</td>
            </tr>
            <tr>
              <td style="padding: 12px; background: #f9fafb; border: 1px solid #e5e7eb; font-weight: 600;">Failed At</td>
              <td style="padding: 12px; border: 1px solid #e5e7eb;">${timestamp}</td>
            </tr>
            <tr>
              <td style="padding: 12px; background: #f9fafb; border: 1px solid #e5e7eb; font-weight: 600;">Error</td>
              <td style="padding: 12px; border: 1px solid #e5e7eb; color: #dc2626;">${escapeHtml(errorMessage)}</td>
            </tr>
          </table>

          <div style="background: #fef3c7; border: 1px solid #f59e0b; border-radius: 6px; padding: 16px; margin-bottom: 20px;">
            <p style="color: #92400e; margin: 0; font-size: 14px;">
              <strong>Action Required:</strong> Please check the admin dashboard to review this submission and manually contact the user if necessary.
            </p>
          </div>

          <p style="color: #6b7280; font-size: 12px; margin: 0;">
            This is an automated notification from the NAVEGaid email queue system.
          </p>
        </div>
      </div>
    </body>
    </html>
  `;
}

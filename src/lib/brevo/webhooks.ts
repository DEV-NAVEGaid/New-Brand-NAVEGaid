/**
 * Brevo Webhook Handler
 * Process delivery events from Brevo (delivered, bounced, unsubscribed)
 */

import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { createLogger } from "@/lib/monitoring/logger";
import crypto from "crypto";

const logger = createLogger({ module: "brevoWebhook" });

export interface BrevoWebhookEvent {
  event: "delivered" | "hard_bounce" | "soft_bounce" | "blocked" | "spam" | "unsubscribe" | "opened" | "click";
  email: string;
  id: number; // Message ID
  date: string; // ISO date string
  "message-id": string;
  ts: number; // Unix timestamp
  subject?: string;
  tag?: string;
  sending_ip?: string;
  ts_event?: number;
  reason?: string; // For bounces
  link?: string; // For clicks
}

/**
 * Verify webhook signature (optional but recommended)
 * Brevo doesn't provide built-in signature verification,
 * so we use a secret token in the webhook URL
 */
export function verifyWebhookSecret(providedSecret?: string): boolean {
  const expectedSecret = process.env.BREVO_WEBHOOK_SECRET;
  
  if (!expectedSecret) {
    if (process.env.NODE_ENV === "production") {
      // Fail closed like requireAdmin/isCronAuthorized: without this a
      // production deploy silently accepts forged lead-status updates.
      logger.error("BREVO_WEBHOOK_SECRET not configured - rejecting webhook");
      return false;
    }
    logger.warn("BREVO_WEBHOOK_SECRET not configured - webhook verification disabled");
    return true; // Allow if not configured (development mode)
  }

  if (!providedSecret) {
    logger.warn("No webhook secret provided");
    return false;
  }

  // Hash both sides: timingSafeEqual throws on unequal lengths, which would
  // leak the secret length and turn a wrong guess into a 200 with the error.
  return crypto.timingSafeEqual(
    crypto.createHash("sha256").update(expectedSecret).digest(),
    crypto.createHash("sha256").update(providedSecret).digest()
  );
}

/**
 * Process webhook event from Brevo
 */
export async function processBrevoWebhook(event: BrevoWebhookEvent): Promise<void> {
  try {
    logger.info("Processing Brevo webhook", {
      event: event.event,
      messageId: event["message-id"],
      email: hashEmail(event.email),
    });

    const db = initFirebaseAdmin();
    const cleanEmail = event.email.toLowerCase().trim();

    // Find the submission by email and message ID
    const submissionsRef = db.collection("email_submissions");
    const snapshot = await submissionsRef
      .where("email", "==", cleanEmail)
      .where("brevoMessageId", "==", event["message-id"])
      .limit(1)
      .get();

    if (snapshot.empty) {
      logger.warn("No matching submission found for webhook event", {
        messageId: event["message-id"],
        email: hashEmail(cleanEmail),
      });
      return;
    }

    const doc = snapshot.docs[0];
    const updateData: Record<string, unknown> = {
      lastWebhookEvent: event.event,
      lastWebhookTimestamp: new Date(event.date),
    };

    // Handle different event types - simplified for lead generation
    switch (event.event) {
      case "delivered":
        updateData.deliveryStatus = "delivered";
        updateData.deliveredAt = new Date(event.date);
        logger.success("Email delivered", {
          messageId: event["message-id"],
          email: hashEmail(cleanEmail),
        });
        break;

      case "hard_bounce":
      case "soft_bounce":
        updateData.deliveryStatus = "bounced";
        updateData.bounceReason = event.reason || event.event;
        updateData.bouncedAt = new Date(event.date);
        logger.warn("Email bounced", {
          messageId: event["message-id"],
          email: hashEmail(cleanEmail),
          reason: event.reason,
          type: event.event,
        });
        break;

      default:
        // Ignore other events (opened, click, spam, unsubscribe, etc.)
        logger.info("Ignoring webhook event", {
          event: event.event,
          messageId: event["message-id"],
        });
        return;
    }

    // Update the submission document
    await doc.ref.update(updateData);
    
    logger.success("Webhook processed", {
      event: event.event,
      messageId: event["message-id"],
    });
  } catch (error) {
    logger.error("Failed to process webhook", error, {
      event: event.event,
      messageId: event["message-id"],
    });
    throw error;
  }
}

/**
 * Hash email for logging (GDPR-compliant)
 */
function hashEmail(email: string): string {
  return crypto.createHash("sha256")
    .update(email.toLowerCase().trim())
    .digest("hex")
    .substring(0, 16);
}


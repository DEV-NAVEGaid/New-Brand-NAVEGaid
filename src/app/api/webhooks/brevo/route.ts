/**
 * Brevo Webhook Endpoint
 * Receives delivery events from Brevo and updates submission status
 * 
 * Configure in Brevo Dashboard:
 * Transactional > Settings > Webhooks
 * URL: https://www.navegaid.com/api/webhooks/brevo?secret=YOUR_SECRET
 * Events: delivered, hard_bounce, soft_bounce, blocked, spam, unsubscribe, opened, click
 */

import { NextRequest, NextResponse } from "next/server";
import { processBrevoWebhook, verifyWebhookSecret, BrevoWebhookEvent } from "@/lib/brevo/webhooks";
import { createLogger } from "@/lib/monitoring/logger";

const logger = createLogger({ module: "brevoWebhookAPI" });

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    // Verify webhook secret
    const secret = request.nextUrl.searchParams.get("secret");
    if (!verifyWebhookSecret(secret || undefined)) {
      logger.warn("Unauthorized webhook attempt", {
        ip: request.headers.get("x-forwarded-for") || "unknown",
      });
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Parse webhook payload
    const event: BrevoWebhookEvent = await request.json();

    // Validate required fields
    if (!event.event || !event.email || !event["message-id"]) {
      logger.warn("Invalid webhook payload", { event });
      return NextResponse.json(
        { error: "Invalid payload" },
        { status: 400 }
      );
    }

    // Process the webhook
    await processBrevoWebhook(event);

    logger.success("Webhook processed successfully", {
      event: event.event,
      messageId: event["message-id"],
    });

    return NextResponse.json({
      success: true,
      event: event.event,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error("Webhook processing failed", error);
    
    // Return 200 anyway to avoid Brevo retrying (we've logged the error)
    return NextResponse.json(
      {
        success: false,
        error: "processing_failed",
        timestamp: new Date().toISOString(),
      },
      { status: 200 } // Return 200 to acknowledge receipt
    );
  }
}

// Health check endpoint
export async function GET() {
  return NextResponse.json({
    status: "ok",
    endpoint: "brevo-webhook",
    timestamp: new Date().toISOString(),
  });
}


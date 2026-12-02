/**
 * Cron Job: Process Email Queue
 * Runs once per day to process queued/failed emails
 * Scheduled via vercel.json crons configuration
 *
 * Schedule: 0 0 * * * (daily at midnight UTC)
 * Note: Vercel Hobby plan only supports daily cron jobs.
 *       Upgrade to Pro for more frequent schedules (e.g., every 15 minutes).
 *
 * Max duration: 5 minutes (300s)
 *
 * Authentication: Requires CRON_SECRET in Authorization header
 * Vercel automatically adds this header for scheduled cron jobs
 */

import { NextRequest, NextResponse } from "next/server";
import { processEmailQueue } from "@/lib/queue/emailQueue";
import { createLogger } from "@/lib/monitoring/logger";
import { isCronAuthorized } from "@/lib/utils/cronAuth";

const logger = createLogger({ module: "cron" });

export const maxDuration = 300; // 5 minutes max (matches vercel.json)
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    // Verify cron secret for security - REQUIRED
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;

    // FAIL-SECURE: If no secret is configured, reject all requests
    if (!cronSecret) {
      logger.error("CRON_SECRET not configured - rejecting request for security");
      return NextResponse.json(
        { error: "Service misconfigured" },
        { status: 503 }
      );
    }

    // Validate the authorization header
    if (!isCronAuthorized(authHeader)) {
      logger.warn("Unauthorized cron job attempt", {
        hasAuthHeader: !!authHeader,
      });
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    logger.info("Starting email queue processing");

    const result = await processEmailQueue();

    logger.success("Email queue processed", result);

    return NextResponse.json({
      success: true,
      ...result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error("Cron job failed", error);

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}


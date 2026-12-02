import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/utils/adminSession";
import { retryFailedEmail } from "@/lib/queue/emailQueue";
import { retryRequestSchema } from "@/lib/schemas/admin";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdmin(request, { mutation: true });
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const parsed = retryRequestSchema.parse(body);

    // Single retry (backward compat)
    if ("queueId" in parsed) {
      await retryFailedEmail(parsed.queueId);
      return NextResponse.json({
        success: true,
        retried: 1,
        failed: 0,
        errors: [],
      });
    }

    // Bulk retry
    let retried = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const queueId of parsed.queueIds) {
      try {
        await retryFailedEmail(queueId);
        retried++;
      } catch (err) {
        failed++;
        errors.push(
          `${queueId}: ${err instanceof Error ? err.message : "Unknown error"}`,
        );
      }
    }

    return NextResponse.json({ success: true, retried, failed, errors });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid request data", issues: error.issues },
        { status: 400 },
      );
    }
    console.error("Retry submission error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred. Please try again." },
      { status: 500 },
    );
  }
}

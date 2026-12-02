import { NextRequest, NextResponse } from "next/server";
import { readOptimizerToken } from "@/lib/product-optimizer/auth";
import { allowOptimizerRetry } from "@/lib/product-optimizer/rateLimit";
import { getAuthorizedJob } from "@/lib/product-optimizer/server";
import { advanceOptimizerJob } from "@/lib/product-optimizer/processor";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const authorized = await getAuthorizedJob(id, readOptimizerToken(request));
  if (!authorized) return NextResponse.json({ error: "Job not found." }, { status: 404 });
  // Only failed jobs are capped: a deterministic DPO rejection would otherwise
  // loop full-batch retries. Normal progress ticks never touch this budget.
  if (authorized.record.status === "failed" && !(await allowOptimizerRetry(id))) {
    return NextResponse.json(
      { error: "This catalog has failed too many times today. Please try again tomorrow." },
      { status: 429 },
    );
  }

  const outcome = await advanceOptimizerJob(id, authorized.ref);
  if (!outcome.ok) {
    if (outcome.reason === "not_found") {
      return NextResponse.json({ error: "Job not found." }, { status: 404 });
    }
    if (outcome.reason === "missing_source") {
      return NextResponse.json({ error: "Source catalog is missing." }, { status: 409 });
    }
    if (outcome.reason === "already_processing") {
      // Transient: another worker holds the job lease. The browser waits for
      // the `busy` code and polls again instead of surfacing a failure.
      return NextResponse.json(
        { error: "This batch is already processing.", code: "busy" },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: outcome.message ?? "The optimizer could not finish this batch." },
      { status: 502 },
    );
  }
  return NextResponse.json({ status: outcome.status, processedProducts: outcome.processedProducts });
}

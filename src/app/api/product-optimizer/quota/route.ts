import { NextResponse } from "next/server";
import { getClientIpHash } from "@/lib/actions/estimatorChat";
import { JOBS_PER_IP_PER_DAY, optimizerRunsLeft } from "@/lib/product-optimizer/rateLimit";

export const runtime = "nodejs";

/** Remaining free runs for this visitor, so the page can show them before an upload. */
export async function GET() {
  const runsLeft = await optimizerRunsLeft(await getClientIpHash());
  return NextResponse.json(
    { runsLeft, runsPerDay: JOBS_PER_IP_PER_DAY },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

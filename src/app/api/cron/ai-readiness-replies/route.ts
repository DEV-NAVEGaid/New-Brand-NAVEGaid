import { NextRequest, NextResponse } from "next/server";
import { checkCameBack, checkReplies } from "@/lib/outreach/aiReadiness";
import { config } from "@/lib/outreach/config";
import { isCronAuthorized } from "@/lib/utils/cronAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Daily: reads back from Saleshandy which AI readiness stores replied, bounced or unsubscribed (checkReplies), and
 * from Google which booked a call or shared Search Console (checkCameBack). Each runs when it's set up; one failing
 * doesn't stop the other.
 */
export async function GET(request: NextRequest) {
  if (!isCronAuthorized(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const run = async (name: string, check: () => Promise<unknown>) => {
    try {
      return await check();
    } catch (error) {
      console.error(`AI readiness ${name} check failed`, error instanceof Error ? error.message : error);
      return { error: `The ${name} check could not finish.` };
    }
  };
  const replies = config.saleshandy.apiKey ? await run("reply", checkReplies) : { skipped: "SALESHANDY_API_KEY isn't set" };
  const cameBack = (await run("Google", checkCameBack)) ?? { skipped: "AI_GOOGLE_* isn't set" };
  const failed = [replies, cameBack].some((r) => typeof r === "object" && r !== null && "error" in r);
  return NextResponse.json({ replies, cameBack }, { status: failed ? 503 : 200 });
}

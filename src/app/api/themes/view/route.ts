import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { consume } from "@/lib/rate-limit/limiter";
import { auditIpHash } from "@/lib/store-audit/request";
import { recordThemeView } from "@/lib/themes/store";
import { createLogger } from "@/lib/monitoring/logger";

export const dynamic = "force-dynamic";

const logger = createLogger({ module: "theme-views" });

const bodySchema = z.object({ slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(60) });

/** Crawlers and preview fetchers that run JavaScript; their visits aren't customer interest. */
const BOT_AGENT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|embedly|python|curl|wget/i;

/**
 * Counts a detail page visit: same-origin only, no known bots, and once a day
 * per visitor (the page also sends it only once per browser session per theme).
 * The visitor key comes only from the deployment-controlled proxy IP — Vercel
 * passes client-set cf-connecting-ip through untouched — and each IP is
 * rate-capped so the two writes per new visitor cannot be looped to drain the
 * Firestore quota every form shares, or to inflate views.
 */
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return new NextResponse(null, { status: 403 });
  }
  const agent = request.headers.get("user-agent") ?? "";
  if (!agent || BOT_AGENT.test(agent)) return new NextResponse(null, { status: 204 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new NextResponse(null, { status: 400 });

  const ipHash = auditIpHash(request.headers);
  if (!(await consume(`theme-views:ip:${ipHash}`, 30, 3600))) {
    return new NextResponse(null, { status: 204 });
  }

  try {
    const counted = await recordThemeView(parsed.data.slug, ipHash);
    return new NextResponse(null, { status: counted ? 204 : 404 });
  } catch (error) {
    logger.error("Failed to record a theme view", error);
    return new NextResponse(null, { status: 500 });
  }
}

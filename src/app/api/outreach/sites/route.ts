import { NextRequest, NextResponse } from "next/server";
import { receiveSite } from "@/lib/outreach/pipeline";

export const dynamic = "force-dynamic";

/**
 * The site engine sends finished sites here (contract in src/lib/outreach/siteEngine.ts).
 * Server to server: signed with SITE_ENGINE_SECRET instead of the admin session.
 */
export async function POST(request: NextRequest) {
  const { status, message } = await receiveSite(
    await request.text(),
    request.headers.get("x-timestamp"),
    request.headers.get("x-signature"),
  );
  return NextResponse.json({ message }, { status });
}

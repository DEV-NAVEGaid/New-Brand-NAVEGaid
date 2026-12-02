import { NextRequest, NextResponse } from "next/server";
import { isBackgroundTarget, isContinuationAuthorized, runInBackground } from "@/lib/store-audit/background";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Internal: runs the next slice of a yielded scan in a fresh invocation. */
export async function POST(request: NextRequest) {
  if (!isContinuationAuthorized(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as { kind?: unknown; path?: unknown } | null;
  if (!isBackgroundTarget(body?.kind, body?.path)) return NextResponse.json({ error: "Invalid target" }, { status: 400 });
  runInBackground(body.kind, body.path as string);
  return NextResponse.json({ accepted: true }, { status: 202 });
}

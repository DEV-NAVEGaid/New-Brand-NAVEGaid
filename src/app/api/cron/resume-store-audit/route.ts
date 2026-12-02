import { NextRequest, NextResponse } from "next/server";
import { stalledShopifyScans } from "@/lib/sqa-shopify/scans";
import { recoverShopifyPurges } from "@/lib/sqa-shopify/webhooks";
import { isContinuationAuthorized, requestContinuation, type BackgroundKind } from "@/lib/store-audit/background";
import { stalledObservations } from "@/lib/store-audit/observations";
import { cleanupPublicAudits, stalledPublicAudits } from "@/lib/store-audit/maintenance";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Safety net: runs uninstall erasure first, then resumes scans whose invocation died and applies retention. */
export async function GET(request: NextRequest) {
  if (!isContinuationAuthorized(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  // Erasure must run even when the scan/retention steps below throw.
  await recoverShopifyPurges(10).catch((error: unknown) => console.error("SQA purge recovery failed", error instanceof Error ? error.name : "UnknownError"));
  try {
    const [publicPaths, observationPaths, shopifyPaths] = await Promise.all([stalledPublicAudits(), stalledObservations(), stalledShopifyScans()]);
    const work: [BackgroundKind, string][] = [
      ...publicPaths.map((path): [BackgroundKind, string] => ["public", path]),
      ...observationPaths.map((path): [BackgroundKind, string] => ["observation", path]),
      ...shopifyPaths.map((path): [BackgroundKind, string] => ["shopify", path]),
    ];
    const resumed = await Promise.allSettled(work.map(([kind, path]) => requestContinuation(kind, path)));
    const deleted = await cleanupPublicAudits();
    return NextResponse.json({ resumed: resumed.filter((result) => result.status === "fulfilled").length, deleted });
  } catch (error) {
    console.error("SQA maintenance failed", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json({ error: "Maintenance could not finish." }, { status: 503 });
  }
}

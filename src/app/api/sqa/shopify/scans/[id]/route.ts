import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { apiResult, authenticatedShop } from "@/lib/sqa-shopify/server";
import { readShopifyScan } from "@/lib/sqa-shopify/scans";
import { runInBackground } from "@/lib/store-audit/background";
export const runtime = "nodejs";
export const maxDuration = 300;
export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  return apiResult(async () => {
    const { ref, tenant } = await authenticatedShop(request);
    const { id } = await context.params;
    const { stalled, ...scan } = await readShopifyScan(ref, id, tenant.installationId);
    // Polling resumes a scan whose previous invocation died; a live lease makes this a no-op.
    if (stalled) runInBackground("shopify", ref.collection("scans").doc(id).path);
    return NextResponse.json(scan, { headers: { "Cache-Control": "no-store" } });
  });
}

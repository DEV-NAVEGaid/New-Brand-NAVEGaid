import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { apiResult, authenticatedShop, requestJson } from "@/lib/sqa-shopify/server";
import { createShopifyScan } from "@/lib/sqa-shopify/scans";
import { runInBackground } from "@/lib/store-audit/background";
export const runtime = "nodejs";
export const maxDuration = 300;
export async function POST(request: NextRequest) {
  return apiResult(async () => {
    const { ref, tenant } = await authenticatedShop(request);
    const { path, ...result } = await createShopifyScan(ref, tenant, await requestJson(request));
    runInBackground("shopify", path);
    return NextResponse.json(result, { status: 202, headers: { "Cache-Control": "no-store" } });
  });
}
export async function GET(request: NextRequest) {
  return apiResult(async () => {
    const { ref, tenant } = await authenticatedShop(request);
    const docs = await ref.collection("scans").where("installationId", "==", tenant.installationId).orderBy("createdAtMs", "desc").limit(50).get();
    return NextResponse.json({ scans: docs.docs.map((doc) => {
      const data = doc.data();
      return { id: doc.id, status: data.status, tier: data.tier, stage: data.stage, pagesInspected: data.pagesInspected,
        pageBudget: data.pageBudget, createdAtMs: data.createdAtMs, finishedAtMs: data.finishedAtMs, error: data.error,
        themeId: data.themeId ?? null, pageLimit: data.pageLimit ?? null, digest: data.digest ?? null };
    }) }, { headers: { "Cache-Control": "no-store" } });
  });
}

import { NextRequest, NextResponse } from "next/server";
import { apiResult, authenticatedShop, requestJson } from "@/lib/sqa-shopify/server";
import { createSubscription, refreshBilling } from "@/lib/sqa-shopify/billing";
import { usagePeriod, visualLimit } from "@/lib/sqa-shopify/policy";
import { isBrowserAuditConfigured } from "@/lib/store-audit/browser";
import { isVisionConfigured } from "@/lib/store-audit/ai";
export const runtime = "nodejs";
export async function GET(request: NextRequest) {
  return apiResult(async () => {
    const auth = await authenticatedShop(request);
    const tenant = await refreshBilling(auth.ref, auth.tenant);
    const period = usagePeriod(tenant, Date.now());
    const paid = tenant.plan !== "free" && tenant.subscriptionStatus === "ACTIVE";
    const currentPeriod = tenant.usageMonth === period;
    return NextResponse.json({ plan: tenant.plan, subscriptionStatus: tenant.subscriptionStatus,
      period, scansUsed: currentPeriod ? tenant.scansUsed : 0, freeScanLimit: 10,
      paidTier1Unlimited: paid, visualAvailable: paid && isBrowserAuditConfigured() && isVisionConfigured(),
      visualUsed: currentPeriod ? tenant.visualUsed : 0, visualLimit: paid ? visualLimit(tenant.plan) : null,
      previewAvailable: isBrowserAuditConfigured(), activeScanId: tenant.activeScanId,
      upgradeEndpoint: "/api/sqa/shopify/billing" }, { headers: { "Cache-Control": "no-store" } });
  });
}
export async function POST(request: NextRequest) {
  return apiResult(async () => {
    const { ref, tenant } = await authenticatedShop(request);
    const body = await requestJson(request);
    return NextResponse.json(await createSubscription(ref, tenant, body.plan), { status: 201, headers: { "Cache-Control": "no-store" } });
  });
}

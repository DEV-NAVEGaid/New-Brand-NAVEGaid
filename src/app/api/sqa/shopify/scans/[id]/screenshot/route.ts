import type { NextRequest } from "next/server";
import { apiResult, authenticatedShop } from "@/lib/sqa-shopify/server";
import { readShopifyScan } from "@/lib/sqa-shopify/scans";
import { readScreenshot } from "@/lib/sqa-shopify/artifacts";
import { SqaError } from "@/lib/sqa-shopify/security";
export const runtime = "nodejs";
export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  return apiResult(async () => {
    const { ref, tenant } = await authenticatedShop(request);
    const { id } = await context.params;
    const scan = await readShopifyScan(ref, id, tenant.installationId);
    const index = Number(request.nextUrl.searchParams.get("index"));
    if (!Number.isSafeInteger(index) || index < 0 || !scan.report?.screenshots?.[index]) throw new SqaError(404, "Screenshot not found.");
    const bytes = await readScreenshot(scan.report.screenshots[index].ref);
    return new Response(new Uint8Array(bytes), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  });
}

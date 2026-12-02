import { NextRequest, NextResponse } from "next/server";
import { apiResult, authenticatedShop } from "@/lib/sqa-shopify/server";
import { readThemeFiles, readThemes } from "@/lib/sqa-shopify/admin";
export const runtime = "nodejs";
export async function GET(request: NextRequest) {
  return apiResult(async () => {
    const { tenant } = await authenticatedShop(request);
    const themeId = request.nextUrl.searchParams.get("themeId");
    const result = themeId ? await readThemeFiles(tenant, themeId, request.nextUrl.searchParams.get("after")) : await readThemes(tenant);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  });
}

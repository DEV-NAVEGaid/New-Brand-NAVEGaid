import { NextRequest, NextResponse } from "next/server";
import { apiResult } from "@/lib/sqa-shopify/server";
import { consumeOAuthState, exchangeAuthorizationCode, OAUTH_COOKIE } from "@/lib/sqa-shopify/install";
import { shopifyConfig } from "@/lib/sqa-shopify/config";
import { verifiedQueryShop } from "@/lib/sqa-shopify/security";
export const runtime = "nodejs";
export async function GET(request: NextRequest) {
  return apiResult(async () => {
    const config = shopifyConfig();
    const params = request.nextUrl.searchParams;
    const shop = verifiedQueryShop(params, config.apiSecret);
    await consumeOAuthState(params.get("state") ?? "", request.cookies.get(OAUTH_COOKIE)?.value ?? "", shop);
    await exchangeAuthorizationCode(shop, params.get("code") ?? "");
    // Open the embedded app inside the merchant's admin; App Bridge needs the admin frame.
    const response = NextResponse.redirect(`https://${shop}/admin/apps/${config.apiKey}`);
    response.cookies.delete(OAUTH_COOKIE);
    response.headers.set("Cache-Control", "no-store");
    return response;
  });
}

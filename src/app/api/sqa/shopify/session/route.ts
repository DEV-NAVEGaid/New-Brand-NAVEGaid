import { NextRequest, NextResponse } from "next/server";
import { apiResult, sqaTenants } from "@/lib/sqa-shopify/server";
import { readShop } from "@/lib/sqa-shopify/admin";
import type { ShopifyTenant } from "@/lib/sqa-shopify/types";
import { exchangeEmbeddedToken } from "@/lib/sqa-shopify/install";
import { shopifyConfig } from "@/lib/sqa-shopify/config";
import { SqaError, verifySessionToken } from "@/lib/sqa-shopify/security";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  return apiResult(async () => {
    const config = shopifyConfig();
    const authorization = request.headers.get("authorization");
    if (!authorization?.startsWith("Bearer ")) throw new SqaError(401, "A Shopify session token is required.");
    const token = authorization.slice(7);
    const claims = verifySessionToken(token, config.apiKey, config.apiSecret);
    await exchangeEmbeddedToken(claims.shop, token);
    const tenant = (await sqaTenants().doc(claims.shop).get()).data() as ShopifyTenant;
    // The header falls back to the myshopify domain if the shop query fails; installation still succeeded.
    const profile = await readShop(tenant).catch(() => ({ name: claims.shop.replace(/\.myshopify\.com$/, ""), domain: claims.shop }));
    return NextResponse.json({ shop: claims.shop, installed: true, ...profile }, { headers: { "Cache-Control": "no-store" } });
  });
}

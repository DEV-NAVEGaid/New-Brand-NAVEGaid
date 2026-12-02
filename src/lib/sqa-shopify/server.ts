import "server-only";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { shopifyConfig } from "./config";
import { SqaError, verifySessionToken } from "./security";
import type { ShopifyTenant } from "./types";

export function sqaTenants() {
  return initFirebaseAdmin().collection("sqa_shopify_tenants");
}

export async function authenticatedShop(request: NextRequest) {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) throw new SqaError(401, "A Shopify session token is required.");
  const config = shopifyConfig();
  const claims = verifySessionToken(authorization.slice(7), config.apiKey, config.apiSecret);
  const ref = sqaTenants().doc(claims.shop);
  const snapshot = await ref.get();
  const tenant = snapshot.data() as ShopifyTenant | undefined;
  if (!tenant?.installed || !tenant.encryptedToken) throw new SqaError(401, "Install SQA for this shop first.");
  if (tenant.tokenExpiresAtMs && tenant.tokenExpiresAtMs <= Date.now()) throw new SqaError(401, "Shop authorization has expired. Reauthorize the app.");
  return { ref, tenant, claims };
}

export async function apiResult(action: () => Promise<Response>): Promise<Response> {
  try {
    return await action();
  } catch (error) {
    if (error instanceof SqaError) return NextResponse.json({ error: error.message }, { status: error.status, headers: { "Cache-Control": "no-store" } });
    console.error("SQA Shopify request failed", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "The request could not be completed. Please retry." }, { status: 500 });
  }
}

export async function requestJson(request: NextRequest): Promise<Record<string, unknown>> {
  if (Number(request.headers.get("content-length") ?? 0) > 16_384) throw new SqaError(413, "Request is too large.");
  const text = await request.text();
  if (Buffer.byteLength(text) > 16_384) throw new SqaError(413, "Request is too large.");
  try {
    const value = JSON.parse(text);
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Expected object");
    return value;
  } catch {
    throw new SqaError(400, "A JSON object is required.");
  }
}

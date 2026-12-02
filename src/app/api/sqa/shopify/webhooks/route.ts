import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { apiResult } from "@/lib/sqa-shopify/server";
import { processWebhook } from "@/lib/sqa-shopify/webhooks";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  return apiResult(async () => NextResponse.json(await processWebhook(request)));
}

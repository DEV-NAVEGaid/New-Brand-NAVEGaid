import { NextRequest, NextResponse } from "next/server";
import { apiResult } from "@/lib/sqa-shopify/server";
import { installUrl, OAUTH_COOKIE, OAUTH_MAX_AGE } from "@/lib/sqa-shopify/install";
export const runtime = "nodejs";
export async function GET(request: NextRequest) {
  return apiResult(async () => {
    const installation = await installUrl(request.nextUrl.searchParams);
    const response = NextResponse.redirect(installation.url);
    response.cookies.set(OAUTH_COOKIE, installation.state, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: OAUTH_MAX_AGE });
    response.headers.set("Cache-Control", "no-store");
    return response;
  });
}

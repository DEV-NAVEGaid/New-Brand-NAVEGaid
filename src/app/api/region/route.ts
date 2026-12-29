import { NextResponse, type NextRequest } from "next/server";
import { isGermanCountry } from "@/lib/utils/localePreference";

/** Whether to offer the German page. Only this answer leaves the server; the country is not stored. */
export function GET(request: NextRequest) {
  return NextResponse.json(
    { german: isGermanCountry(request.headers.get("x-vercel-ip-country")) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

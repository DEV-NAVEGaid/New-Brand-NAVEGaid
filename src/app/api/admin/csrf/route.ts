import { NextResponse } from "next/server";
import { generateCsrfToken, CSRF_COOKIE_OPTIONS, CSRF_COOKIE_NAME } from "@/lib/utils/csrf";

export const dynamic = "force-dynamic";

export async function GET() {
  const token = generateCsrfToken();

  const response = NextResponse.json({ token });

  response.cookies.set(CSRF_COOKIE_NAME, token, CSRF_COOKIE_OPTIONS);

  return response;
}

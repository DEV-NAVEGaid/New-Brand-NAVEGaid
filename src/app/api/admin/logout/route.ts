import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  ADMIN_COOKIE_OPTIONS,
  readSessionToken,
  recordAudit,
  revokeSession,
  getClientIp,
} from "@/lib/utils/adminSession";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const response = NextResponse.json({ success: true });
  response.cookies.set(ADMIN_COOKIE_NAME, "", {
    ...ADMIN_COOKIE_OPTIONS,
    maxAge: 0,
  });

  const session = readSessionToken(
    request.cookies.get(ADMIN_COOKIE_NAME)?.value ?? "",
  );
  if (session && request.headers.get("origin") === request.nextUrl.origin) {
    try {
      await revokeSession(session);
      await recordAudit("logout", {
        ip: getClientIp(request),
        sid: session.sid,
        email: session.email,
      });
    } catch (error) {
      console.error("Failed to revoke admin session:", error);
    }
  }

  return response;
}

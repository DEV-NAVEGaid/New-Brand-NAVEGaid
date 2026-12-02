import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/utils/adminSession";

export const dynamic = "force-dynamic";

// Check if session is valid (used by frontend to verify auth state)
export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ authenticated: false }, { status: auth.response.status });
  }
  return NextResponse.json({ authenticated: true, expiresAt: auth.session.exp });
}

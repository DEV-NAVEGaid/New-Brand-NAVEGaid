import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/utils/adminSession";
import {
  getLicenseToken,
  licenseErrorResponse,
  licenseFetch,
  themeListSchema,
} from "@/lib/license/client";

export const dynamic = "force-dynamic";

// Also used by the UI's "Connect" step to verify the typed license admin code.
export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    return NextResponse.json(
      await licenseFetch(
        getLicenseToken(request),
        "/api/admin/themes",
        themeListSchema,
      ),
    );
  } catch (error) {
    return licenseErrorResponse(error);
  }
}

import { NextRequest, NextResponse } from "next/server";
import { recordAudit, requireAdmin } from "@/lib/utils/adminSession";
import {
  createLicenseSchema,
  getLicenseToken,
  licenseErrorResponse,
  licenseFetch,
  licenseListSchema,
  licenseSchema,
} from "@/lib/license/client";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 120);
  try {
    const data = await licenseFetch(
      getLicenseToken(request),
      `/api/admin/licenses?q=${encodeURIComponent(q)}`,
      licenseListSchema,
    );
    return NextResponse.json(data);
  } catch (error) {
    return licenseErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;

  const parsed = createLicenseSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request data" },
      { status: 400 },
    );
  }

  try {
    const license = await licenseFetch(
      getLicenseToken(request),
      "/api/admin/licenses",
      licenseSchema,
      { method: "POST", body: parsed.data },
    );
    await recordAudit("license_create", {
      sid: auth.session.sid,
      code: license.license_code,
      order: license.order_id,
      theme: license.theme_id,
    });
    return NextResponse.json(license);
  } catch (error) {
    return licenseErrorResponse(error);
  }
}

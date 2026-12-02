import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { recordAudit, requireAdmin } from "@/lib/utils/adminSession";
import {
  LICENSE_ACTIONS,
  getLicenseToken,
  licenseErrorResponse,
  licenseFetch,
} from "@/lib/license/client";

export const dynamic = "force-dynamic";

const paramsSchema = z.object({
  code: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[A-Za-z0-9_-]+$/),
  action: z.enum(LICENSE_ACTIONS),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ code: string; action: string }> },
) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;

  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid license action" },
      { status: 400 },
    );
  }
  const { code, action } = parsed.data;

  try {
    // Upstream response body varies per action; we only need success.
    await licenseFetch(
      getLicenseToken(request),
      `/api/admin/licenses/${encodeURIComponent(code)}/${action}`,
      z.unknown(),
      {
        method: "POST",
        body: {},
      },
    );
    await recordAudit(`license_${action}`, { sid: auth.session.sid, code });
    return NextResponse.json({ success: true });
  } catch (error) {
    return licenseErrorResponse(error);
  }
}

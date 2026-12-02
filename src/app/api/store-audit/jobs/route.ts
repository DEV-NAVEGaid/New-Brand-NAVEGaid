import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auditIpHash } from "@/lib/store-audit/request";
import { admitStoreAudit } from "@/lib/store-audit/admission";
import { auditToPublic, STORE_AUDIT_COLLECTION } from "@/lib/store-audit/server";
import { runInBackground } from "@/lib/store-audit/background";

export const runtime = "nodejs";
// The first crawl slice runs after the response, within this function's budget.
export const maxDuration = 300;

const bodySchema = z.object({
  domain: z.string().trim().min(3).max(253),
  locale: z.enum(["en", "de"]).catch("en"),
});

const STATUS: Record<string, number> = { invalid: 400, unresolvable: 400, burst: 429, daily: 429, busy: 503, unavailable: 503 };

export async function POST(request: NextRequest) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a store address like yourstore.com.", code: "invalid" }, { status: 400 });
  }

  try {
    const admission = await admitStoreAudit({ ...parsed.data, ipHash: auditIpHash(request.headers) });
    if (!admission.ok) {
      const { message, code, limit, retryAt } = admission;
      return NextResponse.json({ error: message, code, limit, retryAt }, {
        status: STATUS[code] ?? 400,
        ...(retryAt && { headers: { "Retry-After": String(Math.max(1, Math.ceil((retryAt - Date.now()) / 1000))) } }),
      });
    }
    if (admission.run) runInBackground("public", `${STORE_AUDIT_COLLECTION}/${admission.id}`);
    return NextResponse.json({ token: admission.token, ...(await auditToPublic(admission.id, admission.record)) }, {
      status: admission.record.status === "complete" ? 200 : 202,
      headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex", "Referrer-Policy": "no-referrer" },
    });
  } catch (error) {
    console.error("Store audit admission failed", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json({ error: "The audit could not be started. Please try again." }, { status: 500 });
  }
}

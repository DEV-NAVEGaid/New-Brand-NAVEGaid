import { NextRequest, NextResponse } from "next/server";
import { AuditObservationError, queueAuditObservations } from "@/lib/store-audit/observations";
import { auditToPublic, readStoreAuditToken, STORE_AUDIT_COLLECTION } from "@/lib/store-audit/server";
import { runInBackground } from "@/lib/store-audit/background";

export const runtime = "nodejs";
export const maxDuration = 300;
const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const record = await queueAuditObservations(id, readStoreAuditToken(request));
    if (record.observations?.status === "queued") runInBackground("observation", `${STORE_AUDIT_COLLECTION}/${id}`);
    return NextResponse.json(await auditToPublic(id, record), { status: record.observations?.status === "complete" ? 200 : 202, headers });
  } catch (error) {
    if (error instanceof AuditObservationError) return NextResponse.json({ error: error.message }, { status: error.status, headers });
    console.error("SQA observation admission failed", { id, error: error instanceof Error ? error.name : "UnknownError" });
    return NextResponse.json({ error: "Optional review is temporarily unavailable." }, { status: 503, headers });
  }
}

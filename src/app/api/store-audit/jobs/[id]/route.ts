import { NextRequest, NextResponse } from "next/server";
import { settleFollower } from "@/lib/store-audit/processor";
import { auditToPublic, getAuthorizedAudit, readStoreAuditToken, STORE_AUDIT_COLLECTION } from "@/lib/store-audit/server";
import { runInBackground } from "@/lib/store-audit/background";

export const runtime = "nodejs";
// A poll may resume a stalled slice after responding.
export const maxDuration = 300;
const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex", "Referrer-Policy": "no-referrer" };

/** Polling reads results and resumes work whose previous invocation died (lease expired). */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const authorized = await getAuthorizedAudit(id, readStoreAuditToken(request));
    if (!authorized) return NextResponse.json({ error: "Audit not found." }, { status: 404, headers });
    const record = await settleFollower(authorized.ref, authorized.record);
    const active = record.status === "queued" || record.status === "running";
    // A follower drives its leader; the leader's lease check makes a live slice a cheap no-op.
    if (active && record.followsId) runInBackground("public", `${STORE_AUDIT_COLLECTION}/${record.followsId}`);
    else if (active && record.leaseUntilMs <= Date.now()) runInBackground("public", `${STORE_AUDIT_COLLECTION}/${id}`);
    const review = record.observations;
    if (review && (review.status === "queued" || review.status === "running") && review.leaseUntilMs <= Date.now()) {
      runInBackground("observation", `${STORE_AUDIT_COLLECTION}/${id}`);
    }
    return NextResponse.json(await auditToPublic(id, record), { headers });
  } catch (error) {
    console.error("SQA report read failed", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json({ error: "The report could not be loaded. Please try again." }, { status: 503, headers });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { STORE_AUDIT_COLLECTION, toDate } from "@/lib/store-audit/server";
import type { StoreAuditJobRecord } from "@/lib/store-audit/types";
import { requireAdmin } from "@/lib/utils/adminSession";
import type { SubmissionData } from "@/lib/utils/submissionsQuery";

export const dynamic = "force-dynamic";

const ALLOWED_DAYS = [7, 30];
const DAY_MS = 24 * 60 * 60 * 1000;

/** Public store audits (records kept 30 days, report files 3) joined with their unlock leads. */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;

    const requested = Number.parseInt(request.nextUrl.searchParams.get("days") ?? "30", 10);
    const days = ALLOWED_DAYS.includes(requested) ? requested : 30;
    const since = Date.now() - days * DAY_MS;

    const db = initFirebaseAdmin();
    const [jobSnap, leadSnap] = await Promise.all([
      db.collection(STORE_AUDIT_COLLECTION).orderBy("createdAt", "desc").limit(400).get(),
      db.collection("email_submissions").where("source", "==", "store_audit_unlock").get(),
    ]);

    const leadsByJob = new Map<string, { email: string; marketingConsent: boolean }>();
    for (const doc of leadSnap.docs) {
      const data = doc.data() as SubmissionData;
      if (typeof data.jobId === "string") {
        leadsByJob.set(data.jobId, { email: String(data.email ?? ""), marketingConsent: Boolean(data.marketingConsent) });
      }
    }

    const audits = jobSnap.docs
      .map((doc) => {
        const record = doc.data() as StoreAuditJobRecord;
        const lead = leadsByJob.get(doc.id);
        return {
          id: doc.id,
          origin: record.origin,
          status: record.status,
          score: record.digest?.score ?? null,
          eligible: record.digest?.eligible ?? false,
          critical: record.digest?.severityCounts.critical ?? 0,
          major: record.digest?.severityCounts.major ?? 0,
          pages: record.pagesInspected,
          // Followers also get cachedFromId once settled, so check followsId first.
          source: record.followsId ? "joined" : record.cachedFromId ? "cache" : "crawl",
          email: lead?.email ?? null,
          marketingConsent: lead?.marketingConsent ?? false,
          locale: record.locale,
          error: record.error ?? null,
          visitor: record.ipHash.slice(0, 6),
          createdAt: toDate(record.createdAt).toISOString(),
        };
      })
      .filter((audit) => Date.parse(audit.createdAt) >= since);

    const scored = audits.filter((audit) => audit.eligible && audit.score !== null && audit.source === "crawl");
    const complete = audits.filter((audit) => audit.status === "complete");
    const response = NextResponse.json({
      days,
      stats: {
        audits: audits.length,
        stores: new Set(audits.map((audit) => audit.origin)).size,
        crawls: audits.filter((audit) => audit.source === "crawl").length,
        failed: audits.filter((audit) => audit.status === "failed").length,
        incomplete: complete.filter((audit) => !audit.eligible).length,
        unlocked: audits.filter((audit) => audit.email).length,
        unlockRate: complete.length > 0 ? audits.filter((audit) => audit.email).length / complete.length : null,
        averageScore: scored.length > 0 ? Math.round(scored.reduce((sum, audit) => sum + (audit.score ?? 0), 0) / scored.length) : null,
        renderConfigured: Boolean(process.env.PAGESPEED_API_KEY),
      },
      audits: audits.slice(0, 200),
    });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    console.error("Admin store-audit error:", error);
    return NextResponse.json({ error: "An unexpected error occurred. Please try again." }, { status: 500 });
  }
}

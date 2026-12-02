import { NextRequest, NextResponse } from "next/server";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { EMAIL_UNLOCK_MAX_PRODUCTS, type OptimizerJobRecord } from "@/lib/product-optimizer/types";
import { requireAdmin } from "@/lib/utils/adminSession";
import { parseTimestampToDate, type SubmissionData } from "@/lib/utils/submissionsQuery";

export const dynamic = "force-dynamic";

const ALLOWED_DAYS = [7, 30, 90, 365];
const DAY_MS = 24 * 60 * 60 * 1000;
type Timestamped = { toDate?: () => Date };

/**
 * Product Optimizer for the admin console. Two sources with different
 * lifetimes, kept apart on purpose:
 *   - jobs live 24h (the cleanup cron deletes them): the live run log;
 *   - unlock leads in `email_submissions` are permanent: the sales ledger.
 * Leads are stored with `createdAt`, not `timestamp`, which is why the generic
 * submissions tabs never showed them.
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;

    const requested = Number.parseInt(request.nextUrl.searchParams.get("days") ?? "30", 10);
    const days = ALLOWED_DAYS.includes(requested) ? requested : 30;
    const since = new Date(Date.now() - days * DAY_MS);

    const db = initFirebaseAdmin();
    const [jobSnap, leadSnap] = await Promise.all([
      db.collection("product_optimizer_jobs").orderBy("createdAt", "desc").limit(200).get(),
      // Equality only: no composite index needed; sorted in memory.
      db.collection("email_submissions").where("source", "==", "product_optimizer_unlock").get(),
    ]);

    const leadsByJob = new Map<string, string>();
    const allLeads = leadSnap.docs.map((doc) => {
      const data = doc.data() as SubmissionData;
      const createdAt = parseTimestampToDate(data.createdAt as Timestamped) ?? new Date(0);
      if (typeof data.jobId === "string") leadsByJob.set(data.jobId, String(data.email ?? ""));
      const issues = (data.issueCounts ?? {}) as Record<string, number>;
      return {
        id: doc.id,
        email: String(data.email ?? ""),
        catalogSize: Number(data.catalogSize ?? 0),
        journey: data.journey === "B" ? "B" : "A",
        productsOptimized: Number(data.productsOptimized ?? 0),
        issues: Object.values(issues).reduce((sum, value) => sum + (Number(value) || 0), 0),
        marketingConsent: Boolean(data.marketingConsent),
        createdAt,
      };
    });
    const leads = allLeads.filter((lead) => lead.createdAt >= since).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const jobs = jobSnap.docs.map((doc) => {
      const record = doc.data() as OptimizerJobRecord;
      const catalogProducts = record.catalogProducts ?? record.totalProducts;
      return {
        id: doc.id,
        file: record.sourceName,
        locale: record.locale,
        status: record.status,
        totalProducts: record.totalProducts,
        catalogProducts,
        processedProducts: record.processedProducts,
        unlocked: Boolean(record.unlocked),
        email: leadsByJob.get(doc.id) ?? null,
        overCap: catalogProducts > EMAIL_UNLOCK_MAX_PRODUCTS,
        error: record.error ?? null,
        visitor: record.ipHash.slice(0, 6),
        // Typed as Date, stored as a Firestore Timestamp.
        createdAt: (parseTimestampToDate(record.createdAt as unknown as Timestamped) ?? new Date(0)).toISOString(),
      };
    });

    const sampled = jobs.filter((job) => job.status === "email_unlock_required" || job.unlocked).length;
    const response = NextResponse.json({
      days,
      runs24h: {
        total: jobs.length,
        visitors: new Set(jobs.map((job) => job.visitor)).size,
        completed: jobs.filter((job) => job.status === "complete").length,
        failed: jobs.filter((job) => job.status === "failed").length,
        unlocked: jobs.filter((job) => job.unlocked).length,
        // Share of runs that hit the free cap and then gave an email.
        unlockRate: sampled > 0 ? jobs.filter((job) => job.unlocked).length / sampled : null,
      },
      leadStats: {
        total: leads.length,
        journeyB: leads.filter((lead) => lead.journey === "B").length,
        marketingOptIns: leads.filter((lead) => lead.marketingConsent).length,
        productsOptimized: leads.reduce((sum, lead) => sum + lead.productsOptimized, 0),
      },
      jobs,
      leads: leads.slice(0, 200).map((lead) => ({ ...lead, createdAt: lead.createdAt.toISOString() })),
    });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    console.error("Admin product-optimizer error:", error);
    return NextResponse.json({ error: "An unexpected error occurred. Please try again." }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { requireAdmin } from "@/lib/utils/adminSession";
import { submissionsQuerySchema } from "@/lib/schemas/admin";
import {
  type SubmissionData,
  parseTimestamp,
  filterSubmissions,
} from "@/lib/utils/submissionsQuery";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;

    // Validate query params with Zod
    const params = Object.fromEntries(request.nextUrl.searchParams.entries());
    const {
      type,
      page,
      pageSize,
      status,
      search,
      dateFrom,
      dateTo,
      sortOrder,
      read,
    } = submissionsQuerySchema.parse(params);

    const db = initFirebaseAdmin();
    const collectionName =
      type === "contact"
        ? "contact_submissions"
        : type === "pricing"
          ? "pricing_submissions"
          : "email_submissions";

    // Build Firestore query - use timestamp ordering as base
    let query = db.collection(collectionName).orderBy("timestamp", sortOrder);

    // Server-side date range filter
    if (dateFrom) {
      query = query.where("timestamp", ">=", new Date(dateFrom));
    }
    if (dateTo) {
      // Add 1 day to dateTo to include the full end date
      const endDate = new Date(dateTo);
      endDate.setDate(endDate.getDate() + 1);
      query = query.where("timestamp", "<=", endDate);
    }

    const snapshot = await query.get();

    // Client-side filtering for status and search (Firestore can't combine
    // inequality filters on different fields with orderBy easily)
    const mapped = snapshot.docs.map((doc) => {
      const data = doc.data() as SubmissionData;
      // Pricing submissions store `company` and `projectDescription` instead of
      // `businessName` and `message`. Project them onto the shared fields so
      // the existing search/CSV/Detail UI works without per-tab branching.
      const businessName =
        type === "pricing"
          ? ((data.company as string | undefined) ?? data.businessName)
          : data.businessName;
      const message =
        type === "pricing"
          ? ((data.projectDescription as string | undefined) ?? data.message)
          : data.message;
      return {
        id: doc.id,
        email: data.email || "",
        name: data.name || "",
        phone: data.phone,
        businessName,
        industry: data.industry,
        project: data.project,
        message,
        status: data.status || "unknown",
        source: data.source,
        read: data.read === true,
        brevoMessageId: data.brevoMessageId,
        brevoAdminMessageId: data.brevoAdminMessageId,
        brevoUserMessageId: data.brevoUserMessageId,
        timestamp: parseTimestamp(data.timestamp),
        ...(type === "pricing" && {
          platform: data.platform as string | undefined,
          estimatedPrice: data.estimatedPrice as number | undefined,
          currency: data.currency as "EUR" | undefined,
          wizardSummary: data.wizardSummary as string | undefined,
          aiEstimate: data.aiEstimate as
            | {
                lowEstimate: number;
                highEstimate: number;
                timeRangeLow: number;
                timeRangeHigh: number;
                confidence: number;
                assumptions: string[];
              }
            | undefined,
          chatTranscript: data.chatTranscript as string | undefined,
        }),
      };
    });

    const filtered = filterSubmissions(mapped, status, search.toLowerCase());

    // Stats from the full (date-filtered) dataset before pagination
    const stats = {
      total: filtered.length,
      sent: filtered.filter((s) => s.status === "sent").length,
      pending: filtered.filter(
        (s) => s.status === "queued" || s.status === "queued_for_retry",
      ).length,
      failed: filtered.filter((s) => s.status === "failed").length,
      unread: filtered.filter((s) => !s.read).length,
    };

    // Read filter runs after stats so the unread count stays stable while filtering.
    const visible =
      read === "all" ? filtered : filtered.filter((s) => s.read === (read === "read"));

    // Paginate
    const totalPages = Math.max(1, Math.ceil(visible.length / pageSize));
    const start = (page - 1) * pageSize;
    const submissions = visible.slice(start, start + pageSize);

    return NextResponse.json({
      submissions,
      stats,
      page,
      pageSize,
      totalPages,
      total: visible.length,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid query parameters", issues: error.issues },
        { status: 400 },
      );
    }
    console.error("Admin submissions error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred. Please try again." },
      { status: 500 },
    );
  }
}

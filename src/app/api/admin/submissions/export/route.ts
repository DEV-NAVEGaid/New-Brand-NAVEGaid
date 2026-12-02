import { NextRequest, NextResponse } from "next/server";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { requireAdmin } from "@/lib/utils/adminSession";
import {
  type SubmissionData,
  parseTimestamp,
  filterSubmissions,
  escapeCSVField,
} from "@/lib/utils/submissionsQuery";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;

    const searchParams = request.nextUrl.searchParams;
    const rawType = searchParams.get("type");
    const type =
      rawType === "contact" || rawType === "pricing" ? rawType : "hero";
    const status = searchParams.get("status") || "all";
    const search = searchParams.get("search")?.toLowerCase() || "";
    const dateFrom = searchParams.get("dateFrom") || "";
    const dateTo = searchParams.get("dateTo") || "";
    const sortOrder = searchParams.get("sortOrder") === "asc" ? "asc" : "desc";

    const db = initFirebaseAdmin();
    const collectionName =
      type === "contact"
        ? "contact_submissions"
        : type === "pricing"
          ? "pricing_submissions"
          : "email_submissions";

    let query = db.collection(collectionName).orderBy("timestamp", sortOrder);

    if (dateFrom) {
      query = query.where("timestamp", ">=", new Date(dateFrom));
    }
    if (dateTo) {
      const endDate = new Date(dateTo);
      endDate.setDate(endDate.getDate() + 1);
      query = query.where("timestamp", "<=", endDate);
    }

    const snapshot = await query.get();

    const mapped = snapshot.docs.map((doc) => {
      const data = doc.data() as SubmissionData;
      const businessName =
        type === "pricing"
          ? ((data.company as string | undefined) ?? data.businessName ?? "")
          : data.businessName || "";
      const message =
        type === "pricing"
          ? ((data.projectDescription as string | undefined) ??
            data.message ??
            "")
          : data.message || "";
      return {
        email: data.email || "",
        name: data.name || "",
        phone: data.phone || "",
        businessName,
        industry: data.industry || "",
        project: data.project || "",
        message,
        status: data.status || "unknown",
        source: data.source || "",
        timestamp: parseTimestamp(data.timestamp) || "",
        platform: (data.platform as string | undefined) || "",
        estimatedPrice:
          typeof data.estimatedPrice === "number"
            ? String(data.estimatedPrice)
            : "",
        wizardSummary: (data.wizardSummary as string | undefined) || "",
      };
    });

    const filtered = filterSubmissions(mapped, status, search);

    const baseHeaders = [
      "Email",
      "Name",
      "Phone",
      "Business",
      "Industry",
      "Project",
      "Message",
      "Status",
      "Date",
      "Source",
    ];
    const headers =
      type === "pricing"
        ? [...baseHeaders, "Platform", "Estimated Price", "Wizard Summary"]
        : baseHeaders;

    const rows = filtered.map((s) => {
      const base = [
        s.email,
        s.name,
        s.phone,
        s.businessName,
        s.industry,
        s.project,
        s.message,
        s.status,
        s.timestamp
          ? new Date(s.timestamp).toLocaleString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })
          : "",
        s.source,
      ];
      const cols =
        type === "pricing"
          ? [...base, s.platform, s.estimatedPrice, s.wizardSummary]
          : base;
      return cols.map(escapeCSVField).join(",");
    });

    const csvContent = [headers.join(","), ...rows].join("\n");
    const filename = `${type}_submissions_${new Date().toISOString().split("T")[0]}.csv`;

    return new Response(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Export submissions error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred. Please try again." },
      { status: 500 },
    );
  }
}

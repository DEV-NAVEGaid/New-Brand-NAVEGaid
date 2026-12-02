import { NextRequest, NextResponse } from "next/server";
import { createLogger } from "@/lib/monitoring/logger";
import { renderAuditReportHtml } from "@/lib/store-audit/report-html";
import { getAuthorizedAudit, readReport, readStoreAuditToken } from "@/lib/store-audit/server";

export const runtime = "nodejs";
const headers = {
  "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};
const logger = createLogger({ module: "sqa-report-export" });

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const authorized = await getAuthorizedAudit(id, readStoreAuditToken(request));
    if (!authorized) return NextResponse.json({ error: "Audit not found." }, { status: 404, headers });
    const { record } = authorized;
    if (!record.unlocked) return NextResponse.json({ error: "Unlock this report first." }, { status: 403, headers });
    if (record.status !== "complete" || !record.reportPath) return NextResponse.json({ error: "The report is unavailable." }, { status: 409, headers });
    const report = await readReport(record.aiReportPath ?? record.reportPath);
    if (request.nextUrl.searchParams.get("format") === "html") {
      return new NextResponse(renderAuditReportHtml(report, record.locale), { headers: {
        ...headers, "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'",
      } });
    }
    return NextResponse.json(report, { headers });
  } catch {
    logger.error("Report export unavailable", undefined, { jobId: id });
    return NextResponse.json({ error: "The report is temporarily unavailable." }, { status: 503, headers });
  }
}

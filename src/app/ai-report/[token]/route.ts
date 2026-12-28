import { getReport } from "@/lib/outreach/aiReadiness";
import { refineReportCopy } from "@/lib/outreach/reportCopy";
import { withReportViews } from "@/lib/outreach/reportViews";

export const dynamic = "force-dynamic";

/**
 * An AI readiness report (Outreach > AI readiness), linked from the email to the store. The page is the engine's,
 * served with the CSP it was written for plus a sandbox: the report runs as an opaque origin, so even a script in it
 * couldn't reach this site's cookies or admin APIs. allow-modals lets its Save as PDF button print.
 */
const SANDBOX = "sandbox allow-scripts allow-modals allow-popups allow-popups-to-escape-sandbox";
const HEADERS = { "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff" };

const text = (body: string, status: number) =>
  new Response(body, { status, headers: { ...HEADERS, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const report = await getReport((await params).token);
    if (!report) return text("Not found.", 404);
    if (Date.parse(report.expiresAt) < Date.now()) return text("This report has expired.", 410);
    const page = withReportViews(refineReportCopy(report.html), report.csp, new URL(request.url).origin);
    return new Response(page.html, {
      headers: {
        ...HEADERS,
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy": `${page.csp}; ${SANDBOX}`,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (error) {
    console.error("AI readiness report error:", error);
    return text("Something went wrong. Please try again.", 500);
  }
}

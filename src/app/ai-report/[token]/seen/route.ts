import { recordReportView, REPORT_EVENTS } from "@/lib/outreach/aiReadiness";

export const dynamic = "force-dynamic";

/** What a report page says a store did with it (reportViews.ts). It always answers 204: the page has no use for more. */
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const event = REPORT_EVENTS.find((one) => one === new URL(request.url).searchParams.get("e"));
  if (event) {
    await recordReportView((await params).token, event).catch((error: unknown) => console.error("AI readiness report view not saved:", error));
  }
  return new Response(null, { status: 204 });
}

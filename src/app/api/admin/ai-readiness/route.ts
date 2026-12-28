import { NextRequest, NextResponse, after } from "next/server";
import { checkCameBack, checkReplies, listStores, listStoresChangedSince, runScan, scanNext, syncStores } from "@/lib/outreach/aiReadiness";
import { engineFeatures } from "@/lib/outreach/aiEngine";
import { config, getAiSetupStatus } from "@/lib/outreach/config";
import { recordAudit, requireAdmin } from "@/lib/utils/adminSession";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // after(): Scan next waits for the engine (up to 240 s, aiEngine.ts)

/**
 * The AI readiness panel: every store, most recently updated first, and what is set up. With `?since=<asOf of an
 * earlier answer>` only the stores changed since then plus every scan (`partial: true`), for the panel to merge.
 */
export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;
  const since = request.nextUrl.searchParams.get("since");
  const from = since === null ? null : new Date(since);
  if (from && Number.isNaN(from.getTime())) return NextResponse.json({ error: "since must be a date" }, { status: 400 });
  try {
    const asOf = new Date().toISOString();
    const [stores, engine] = await Promise.all([from ? listStoresChangedSince(from) : listStores(), engineFeatures()]);
    return NextResponse.json({ stores, setup: getAiSetupStatus(engine), dailyLimit: config.aiReadiness.dailyLimit, asOf, partial: Boolean(from) });
  } catch (error) {
    console.error("Admin AI readiness list error:", error);
    return NextResponse.json({ error: "Could not load the stores. Please try again." }, { status: 500 });
  }
}

/**
 * { action: "sync" } reads the spreadsheet; { action: "scan" } scans the next stores in sheet order; { action: "replies" }
 * reads back from Saleshandy who replied, bounced or unsubscribed.
 */
export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;
  const body: unknown = await request.json().catch(() => null);
  const action = typeof body === "object" && body !== null ? (body as { action?: unknown }).action : undefined;
  try {
    if (action === "sync") {
      const r = await syncStores();
      await recordAudit("ai_readiness_sync", { sid: auth.session.sid, added: r.added });
      const skipped = r.skipped ? ` ${r.skipped} skipped by the skip rules.` : "";
      const restored = r.restored ? ` ${r.restored} back from Skipped: no skip rule applies any more.` : "";
      return NextResponse.json({ message: `Read ${r.rows} rows from the spreadsheet: ${r.added} new stores, ${r.total} in all.${skipped}${restored}` });
    }
    if (action === "replies") {
      const r = await checkReplies();
      await recordAudit("ai_readiness_replies", { sid: auth.session.sid, checked: r.checked });
      const failed = r.failed ? ` ${r.failed} couldn't be read; Check replies again later.` : "";
      // Bookings and Search Console shares, when Google is set up; a Google error doesn't hide the Saleshandy result.
      const google = await checkCameBack().then(
        (g) => (g ? ` In Google: ${g.booked} booked a call, ${g.shared} shared Search Console.` : ""),
        (err: unknown) => ` Google couldn't be read (${err instanceof Error ? err.message : "error"}).`,
      );
      return NextResponse.json({
        message: `Checked ${r.checked} sent stores in Saleshandy: ${r.replied} replied, ${r.bounced} bounced, ${r.unsubscribed} unsubscribed.${failed}${google}`,
      });
    }
    if (action === "scan") {
      const started = await scanNext();
      after(() => Promise.all(started.map(runScan)));
      await recordAudit("ai_readiness_scan", { sid: auth.session.sid, count: started.length });
      return NextResponse.json({
        message: `Scanning ${started.length} store${started.length === 1 ? "" : "s"}. Each takes 1 to 3 minutes.`,
      });
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (error) {
    console.error(`Admin AI readiness ${String(action)} error:`, error);
    // These errors say what to fix (sheet URL, secret, engine, nothing to scan).
    return NextResponse.json({ error: error instanceof Error ? error.message : "That didn't work." }, { status: 500 });
  }
}

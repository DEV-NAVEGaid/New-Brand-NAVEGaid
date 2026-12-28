import { NextRequest, NextResponse, after } from "next/server";
import { getSetupStatus } from "@/lib/outreach/config";
import { collectSites, runGeneration, startQueued, syncLeads } from "@/lib/outreach/pipeline";
import { listChangedSince, listProspects } from "@/lib/outreach/store";
import { recordAudit, requireAdmin } from "@/lib/utils/adminSession";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // after(): a batch engine's poll may take up to 280 s (siteEngine.ts)

/**
 * The outreach panel: every prospect, most recently updated first, and what is set up. With
 * `?since=<asOf of an earlier answer>` only the prospects changed since then plus every build
 * (`partial: true`), for the panel to merge: a full list costs one Firestore read per prospect.
 */
export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;
  const since = request.nextUrl.searchParams.get("since");
  const from = since === null ? null : new Date(since);
  if (from && Number.isNaN(from.getTime())) return NextResponse.json({ error: "since must be a date" }, { status: 400 });
  try {
    const asOf = new Date().toISOString();
    const prospects = from ? await listChangedSince(from) : await listProspects();
    // A batch-building engine's finished sites come in through this, and queued prospects start in free slots.
    // A partial list holds every build, which is all collectSites needs; startQueued reads its own then.
    after(() =>
      Promise.all([
        collectSites(prospects),
        startQueued(from ? undefined : prospects).then((started) => Promise.all(started.map(runGeneration))),
      ]),
    );
    return NextResponse.json({ prospects, setup: getSetupStatus(), asOf, partial: Boolean(from) });
  } catch (error) {
    console.error("Admin outreach list error:", error);
    return NextResponse.json({ error: "Could not load the prospects. Please try again." }, { status: 500 });
  }
}

/**
 * "Sync spreadsheet": reads the sheet, then everything runs by itself up to the
 * GitHub Pages link: new prospects go to the site engine (GENERATE_BATCH_SIZE at
 * a time, the rest queue), whose sites come back on /api/outreach/sites and are
 * pushed to GitHub as they arrive.
 */
export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;
  try {
    const r = await syncLeads();
    after(() => Promise.all(r.generate.map(runGeneration)));
    await recordAudit("outreach_sync", { sid: auth.session.sid, added: r.added, sent: r.generate.length });
    return NextResponse.json({
      message: `Read ${r.rows} rows from the spreadsheet: ${r.added} new. ${
        r.engineReady
          ? `Sent ${r.generate.length} to the site engine.${r.queued ? ` ${r.queued} queued: they start as builds finish.` : ""}`
          : "The site engine isn't connected yet, so they wait as Queued."
      }`,
    });
  } catch (error) {
    console.error("Admin outreach sync error:", error);
    // The spreadsheet's own errors say what to fix (URL, secret, access).
    return NextResponse.json({ error: error instanceof Error ? error.message : "Sync failed." }, { status: 500 });
  }
}

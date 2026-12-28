import { NextRequest, NextResponse, after } from "next/server";
import { checkLive, collectSites, linkState } from "@/lib/outreach/pipeline";
import { getProspect } from "@/lib/outreach/store";
import { requireAdmin } from "@/lib/utils/adminSession";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // after(): a batch engine's poll may take up to 280 s (siteEngine.ts)

const DEPLOY_WARN_MS = 15 * 60 * 1000; // the Screenshots workflow usually takes 2-4 minutes

/**
 * One prospect, and its preview link's state (open, expired, taken down). While the photo for the email is being
 * taken, each call checks again (checkLive); deployStuck says when that has gone on too long, so the panel stops
 * asking and warns.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;
  try {
    const found = await getProspect((await params).id);
    if (!found) return NextResponse.json({ error: "Prospect not found" }, { status: 404 });
    // Asks the engine about this build only: a full list read on every refresh would cost Firestore reads.
    if (found.status === "generating") after(() => collectSites([found]));
    const prospect = await checkLive(found);
    const deployStuck = Boolean(
      prospect.publishedAt && !prospect.liveAt && Date.now() - Date.parse(prospect.publishedAt) > DEPLOY_WARN_MS,
    );
    const link = await linkState(prospect.id);
    return NextResponse.json({ prospect, deployStuck, link });
  } catch (error) {
    console.error("Admin outreach detail error:", error);
    return NextResponse.json({ error: "Could not load the prospect. Please try again." }, { status: 500 });
  }
}

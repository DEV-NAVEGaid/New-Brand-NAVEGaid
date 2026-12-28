import { NextRequest, NextResponse, after } from "next/server";
import { z } from "zod";
import {
  approveAndSend,
  archiveProspect,
  rebuildProspect,
  restoreProspect,
  renewLink,
  reviseProspect,
  runGeneration,
  runRevision,
  saveDraft,
  skipProspect,
  takeDownGithubLink,
  takeDownLink,
  unblockSend,
} from "@/lib/outreach/pipeline";
import { ConflictError } from "@/lib/outreach/store";
import { recordAudit, requireAdmin } from "@/lib/utils/adminSession";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // after(): Rebuild and Revise send their request to the site engine

const paramsSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,200}$/),
  action: z.enum(["draft", "send", "skip", "restore", "unblock", "rebuild", "revise", "delete", "take-down-link", "renew-link", "take-down-github-link"]),
});

// The draft itself is checked by the pipeline (toDraft / parseDraft): lengths, one recipient, one-line subject.
const ACTIONS: Record<z.infer<typeof paramsSchema>["action"], (id: string, body: unknown) => Promise<string>> = {
  draft: (id, body) => saveDraft(id, body).then(() => "Draft saved."),
  send: (id, body) => approveAndSend(id, body), // says whether Saleshandy queued it or SMTP sent it
  skip: (id) => skipProspect(id).then(() => "Prospect skipped."),
  restore: (id) => restoreProspect(id).then(() => "Prospect restored."),
  delete: (id) => archiveProspect(id).then(() => "Moved to the archive. Restore brings it back."),
  unblock: (id) => unblockSend(id).then(() => "Sending is allowed again."),
  "take-down-link": (id) => takeDownLink(id),
  "renew-link": (id) => renewLink(id),
  "take-down-github-link": (id) => takeDownGithubLink(id),
  rebuild: (id) =>
    rebuildProspect(id).then((started) => {
      after(() => Promise.all(started.map(runGeneration)));
      return started.some((p) => p.id === id) ? "Rebuilding the site." : "Queued: it starts when a build finishes.";
    }),
  revise: (id, body) =>
    reviseProspect(id, body).then((revision) => {
      after(() => runRevision(revision));
      return "Revising the site. The current version stays online until the new one is ready.";
    }),
};

/**
 * The buttons on a prospect: save the draft, approve & send, skip, restore, clear a stuck send, rebuild, revise, delete,
 * take the preview link down (one still on GitHub Pages too), renew it.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; action: string }> },
) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;

  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) return NextResponse.json({ error: "Invalid outreach action" }, { status: 400 });
  const { id, action } = parsed.data;

  try {
    const message = await ACTIONS[action](id, await request.json().catch(() => null));
    await recordAudit(`outreach_${action}`, { sid: auth.session.sid, id });
    return NextResponse.json({ message });
  } catch (error) {
    // The pipeline's errors are written for the person clicking (why it can't send yet, what to check).
    console.error(`Admin outreach ${action} error:`, error);
    const status = error instanceof ConflictError ? 409 : 400;
    return NextResponse.json({ error: error instanceof Error ? error.message : "Something went wrong." }, { status });
  }
}

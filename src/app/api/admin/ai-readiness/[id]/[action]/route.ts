import { NextRequest, NextResponse, after } from "next/server";
import { z } from "zod";
import {
  optOutStore,
  restoreStore,
  runScan,
  saveStoreDraft,
  scanStore,
  sendStoreEmail,
  sendTestEmail,
  skipStore,
  takeDownReport,
  unblockStoreSend,
  updatePitch,
} from "@/lib/outreach/aiReadiness";
import { ConflictError } from "@/lib/outreach/store";
import { recordAudit, requireAdmin } from "@/lib/utils/adminSession";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // after(): Scan waits for the engine (up to 240 s, aiEngine.ts)

const paramsSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,200}$/),
  action: z.enum(["scan", "draft", "send", "test", "skip", "restore", "unblock", "takedown", "optout", "pitch"]),
});

// The draft itself is checked by toDraft / parseDraft: lengths, one recipient, one-line subject.
const ACTIONS: Record<z.infer<typeof paramsSchema>["action"], (id: string, body: unknown) => Promise<string>> = {
  scan: (id) =>
    scanStore(id).then((p) => {
      after(() => runScan(p));
      return "Scanning. It takes 1 to 3 minutes.";
    }),
  draft: (id, body) => saveStoreDraft(id, body).then(() => "Draft saved."),
  send: (id, body) => sendStoreEmail(id, body), // says whether Saleshandy queued it or SMTP sent it
  test: (id, body) => sendTestEmail(id, body), // the same email to your own inbox; the store stays unsent
  skip: (id) => skipStore(id).then(() => "Store skipped."),
  restore: (id) => restoreStore(id).then(() => "Store restored."),
  unblock: (id) => unblockStoreSend(id).then(() => "Sending is allowed again."),
  takedown: (id) => takeDownReport(id).then(() => "Report taken down. Its link now answers Not found."),
  optout: (id) => optOutStore(id).then(() => "Opted out: the store's domain is on the do-not-contact list."),
  pitch: (id, body) => updatePitch(id, body).then(() => "Saved."), // checked by updatePitch's schema
};

/** The buttons on a store: scan, save the draft, approve & send, send a test, skip, restore, clear a stuck send, take the report down. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string; action: string }> }) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;

  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) return NextResponse.json({ error: "Invalid AI readiness action" }, { status: 400 });
  const { id, action } = parsed.data;

  try {
    const message = await ACTIONS[action](id, await request.json().catch(() => null));
    await recordAudit(`ai_readiness_${action}`, { sid: auth.session.sid, id });
    return NextResponse.json({ message });
  } catch (error) {
    // These errors are written for the person clicking (why it can't send yet, what to check).
    console.error(`Admin AI readiness ${action} error:`, error);
    const status = error instanceof ConflictError ? 409 : 400;
    return NextResponse.json({ error: error instanceof Error ? error.message : "Something went wrong." }, { status });
  }
}

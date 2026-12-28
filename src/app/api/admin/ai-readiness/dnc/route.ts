import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { claimForSqa } from "@/lib/outreach/aiReadiness";
import { addDnc, DNC_REASONS, listDnc, removeDnc } from "@/lib/outreach/doNotContact";
import { recordAudit, requireAdmin } from "@/lib/utils/adminSession";

export const dynamic = "force-dynamic";

/** The AI readiness do-not-contact list (doNotContact.ts): who is on it, and why. */
export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;
  try {
    return NextResponse.json({ entries: await listDnc() });
  } catch (error) {
    console.error("Admin AI readiness do-not-contact list error:", error);
    return NextResponse.json({ error: "Could not load the list. Please try again." }, { status: 500 });
  }
}

const bodySchema = z.discriminatedUnion("action", [
  // Addresses or domains, one per line or comma: a list of clients can be pasted in at once.
  z.object({ action: z.literal("add"), values: z.string().max(20_000), reason: z.enum(DNC_REASONS), note: z.string().max(300).default("") }),
  z.object({ action: z.literal("remove"), value: z.string().max(300) }),
]);

/** { action: "add", values, reason, note } or { action: "remove", value }. */
export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid do-not-contact request" }, { status: 400 });
  const body = parsed.data;
  try {
    if (body.action === "remove") {
      await removeDnc(body.value);
      await recordAudit("ai_readiness_dnc_remove", { sid: auth.session.sid });
      return NextResponse.json({ message: "Removed. A store it skipped stays skipped until you Restore it." });
    }
    // Lines, commas, spaces or tabs: two columns copied from a sheet ("Acme<tab>acme.de") split into two values.
    const values = body.values.split(/[\s,;]+/).filter(Boolean);
    if (body.reason === "sqa") {
      // An SQA outbound batch (MAS-548): what SQA may email goes on the list; what it may not is named and, as an
      // error, stays on screen until the next action instead of passing in a toast.
      const { added, kept, blocked, invalid } = await claimForSqa(values, body.note);
      await recordAudit("ai_readiness_dnc_add", { sid: auth.session.sid, count: added.length, reason: body.reason });
      const message = [
        added.length ? `Marked for SQA: ${added.join(", ")}. AI readiness won't email ${added.length === 1 ? "it" : "them"}.` : "",
        kept.length ? `Already marked for SQA: ${kept.join(", ")}.` : "",
        invalid.length ? `Not an address or a domain: ${invalid.join(", ")}.` : "",
      ]
        .filter(Boolean)
        .join(" ");
      if (blocked.length) {
        const these = blocked.length === 1 ? "this store" : `these ${blocked.length}`;
        return NextResponse.json({ error: `Don't email ${these} with SQA: ${blocked.join("; ")}. ${message}`.trim() }, { status: 409 });
      }
      if (!added.length && !kept.length && invalid.length) return NextResponse.json({ error: message }, { status: 400 });
      return NextResponse.json({ message: message || "Nothing to add." });
    }
    const { added, invalid } = await addDnc(values, body.reason, body.note);
    if (!added.length && invalid.length) {
      return NextResponse.json({ error: `Not an email address or a domain: ${invalid.join(", ")}` }, { status: 400 });
    }
    await recordAudit("ai_readiness_dnc_add", { sid: auth.session.sid, count: added.length, reason: body.reason });
    const already = values.length - added.length - invalid.length;
    return NextResponse.json({
      message: [
        `Added ${added.length}.`,
        already ? `${already} ${already === 1 ? "was" : "were"} on the list already.` : "",
        invalid.length ? `Not an address or a domain: ${invalid.join(", ")}.` : "",
        "Their stores are skipped at the next Sync or Scan, and never emailed.",
      ]
        .filter(Boolean)
        .join(" "),
    });
  } catch (error) {
    console.error(`Admin AI readiness do-not-contact ${body.action} error:`, error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "That didn't work." }, { status: 400 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { createLogger } from "@/lib/monitoring/logger";
import { consume } from "@/lib/rate-limit/limiter";
import { notifySalesOfUnlock } from "@/lib/store-audit/delivery";
import { getAuthorizedAudit, readStoreAuditToken } from "@/lib/store-audit/server";

export const runtime = "nodejs";
const logger = createLogger({ module: "sqa-quote-request" });
const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };
const reply = (status: number, error?: string) => NextResponse.json(error ? { error } : { ok: true }, { status, headers });

/**
 * "Request a quote by email" on an unlocked report. No form: the team gets an alert with the unlock
 * email as Reply-To and sends the quote by hand. One alert per audit; a repeat click just succeeds.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const audit = await getAuthorizedAudit(id, readStoreAuditToken(request));
    if (!audit) return reply(404, "Audit not found.");
    if (!audit.record.unlocked) return reply(409, "Unlock the report first.");
    // ponytail: read-then-write, so two requests at once can send two alerts; the button disables while sending.
    if (audit.record.quoteRequestedAt) return reply(200);
    const lead = (await initFirebaseAdmin().collection("email_submissions").doc(`store_audit_${id}`).get()).data();
    if (typeof lead?.email !== "string") return reply(409, "Unlock the report first.");
    // Shares the Brevo daily quota with the forms and report emails.
    if (!(await consume("store-audit:quote", 60, 86400))) return reply(429, "Too many quote requests today. Please ask us in the chat.");
    const sent = await notifySalesOfUnlock({
      email: lead.email, id, record: audit.record, marketingConsent: audit.record.marketingConsent ?? false, quote: true,
    });
    if (!sent) return reply(503, "Quote requests are temporarily unavailable. Please retry.");
    const now = new Date();
    await audit.ref.update({ quoteRequestedAt: now, updatedAt: now });
    return reply(200);
  } catch {
    logger.error("Quote request unavailable", undefined, { jobId: id });
    return reply(503, "Quote requests are temporarily unavailable. Please retry.");
  }
}

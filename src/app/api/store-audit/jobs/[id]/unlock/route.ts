import { NextRequest, NextResponse, after } from "next/server";
import { addContactToBrevo } from "@/lib/actions/addContact";
import { BREVO_CONFIG } from "@/lib/brevo/config";
import { createLogger } from "@/lib/monitoring/logger";
import { consume } from "@/lib/rate-limit/limiter";
import { notifySalesOfUnlock, sendAuditReport } from "@/lib/store-audit/delivery";
import { auditToPublic, readStoreAuditToken } from "@/lib/store-audit/server";
import { AuditUnlockError, finishAuditDelivery, unlockAudit, unlockBodySchema } from "@/lib/store-audit/unlock";

export const runtime = "nodejs";
export const maxDuration = 60;
const logger = createLogger({ module: "sqa-report-unlock" });
const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new AuditUnlockError("Audit not found.", 404);
    const parsed = unlockBodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new AuditUnlockError("Enter a valid email and confirm the report delivery.", 400);
    const token = readStoreAuditToken(request);
    const result = await unlockAudit(id, token, parsed.data);
    if (result.send) {
      after(async () => {
        try {
          // Global cap on the Brevo quota the contact forms share. Over it, the
          // report stays unlocked in the browser and delivery records as failed.
          const sent =
            (await consume("store-audit:email", 60, 86400)) &&
            (await sendAuditReport({ email: parsed.data.email, id, token, record: result.record }));
          await finishAuditDelivery(id, result.record.delivery!.attempts, sent);
        } catch {
          logger.error("Report delivery completion failed", undefined, { jobId: id });
        }
        // The lead is in email_submissions either way; over its own cap the alert is skipped.
        if (result.firstUnlock && (await consume("store-audit:sales", 60, 86400))) {
          await notifySalesOfUnlock({ email: parsed.data.email, id, record: result.record, marketingConsent: parsed.data.marketingConsent });
        }
        // Only an explicit opt-in joins the marketing list; delivery-only stays out (plan §8).
        if (parsed.data.marketingConsent && BREVO_CONFIG.lists.leads > 0) {
          const added = await addContactToBrevo({
            email: parsed.data.email,
            listIds: [BREVO_CONFIG.lists.leads],
            attributes: { SOURCE: "store_audit_unlock", SIGNUP_DATE: new Date().toISOString() },
            updateEnabled: true,
          }).catch(() => null);
          if (!added?.success) logger.error("Marketing opt-in could not be added to Brevo", undefined, { jobId: id });
        }
      });
    }
    return NextResponse.json(await auditToPublic(id, result.record), { headers });
  } catch (error) {
    if (error instanceof AuditUnlockError) return NextResponse.json({ error: error.message }, { status: error.status, headers });
    logger.error("Report unlock unavailable", undefined, { jobId: id });
    return NextResponse.json({ error: "Report delivery is temporarily unavailable. Please retry." }, { status: 503, headers });
  }
}

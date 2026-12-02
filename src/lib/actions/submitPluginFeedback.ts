"use server";

import crypto from "crypto";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import type { Brevo } from "@getbrevo/brevo";
import { getTransactionalEmailsAPI } from "@/lib/brevo/client";
import { EMAIL_CONFIG } from "@/lib/config/email";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { createLogger } from "@/lib/monitoring/logger";
import { consume } from "@/lib/rate-limit/limiter";
import { verifiedMerchant } from "@/lib/utils/pluginFeedbackLink";
import { escapeHtml, sanitizeMessage } from "@/lib/utils/sanitize";
import { PLUGINS, pluginFeedbackSchema, type PluginFeedbackInput } from "@/lib/schemas/pluginFeedback";

const logger = createLogger({ module: "submitPluginFeedback" });

export type PluginFeedbackResult =
  | { ok: true }
  | { ok: false; error: "invalid" | "rate_limited" | "unavailable" };

/**
 * Stores why a merchant uninstalled one of our Shopify apps. One document per
 * plugin + store, and the latest answer wins. Listed in the admin console under
 * Plugins > Uninstall feedback.
 */
export async function submitPluginFeedback(
  input: PluginFeedbackInput,
  honeypot = "",
): Promise<PluginFeedbackResult> {
  const parsed = pluginFeedbackSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  if (honeypot.trim() !== "") return { ok: true }; // bots get a quiet success, nothing stored

  const { plugin, reason } = parsed.data;
  // A store the link didn't sign for is kept as an unknown store, never under its name.
  const merchant = verifiedMerchant(plugin, parsed.data.merchant, parsed.data.sig);
  const details = sanitizeMessage(parsed.data.details);

  const headersList = await headers();
  // No cf-connecting-ip: the site isn't behind Cloudflare, so on Vercel that
  // header is whatever the client sends. Vercel overwrites these two.
  const ip =
    headersList.get("x-real-ip") ||
    headersList.get("x-forwarded-for")?.split(",")[0] ||
    "unknown";
  const ipHash = crypto.createHash("sha256").update(ip.trim()).digest("hex");
  if (!(await consume(`plugin-feedback:${ipHash}`, 10, 3600))) {
    return { ok: false, error: "rate_limited" };
  }
  // Unknown-store answers each add a new document, so many IPs together must not
  // be able to spend the day's Firestore writes; real uninstalls are a handful a day.
  if (!merchant && !(await consume("plugin-feedback:unknown", 200, 86400))) {
    return { ok: false, error: "rate_limited" };
  }

  try {
    const collection = initFirebaseAdmin().collection("plugin_feedback");
    const ref = merchant ? collection.doc(`${plugin}_${merchant}`) : collection.doc();
    // An unknown store has no earlier answer to compare with.
    const previous = merchant ? (await ref.get()).data() : undefined;

    // Sending the same answer again adds nothing new.
    if (previous?.reason === reason && (!details || previous?.details === details)) {
      return { ok: true };
    }

    const now = new Date();
    await ref.set(
      {
        plugin,
        merchant,
        reason,
        // The page sends no details any more; keep ones stored by the old form.
        ...(details ? { details } : {}),
        ipHash,
        userAgent: headersList.get("user-agent") || "unknown",
        updatedAt: now,
        createdAt: previous?.createdAt ?? now,
      },
      { merge: true },
    );
  } catch (error) {
    logger.error("Failed to store plugin feedback", error, { plugin, merchant, reason });
    return { ok: false, error: "unavailable" };
  }

  // Forged links must not use up the Brevo quota the contact forms share; the
  // feedback is stored either way.
  if (!(await consume("plugin-feedback:email", 50, 86400))) return { ok: true };

  try {
    const t = await getTranslations({ locale: "en", namespace: "PluginFeedbackPage.reasons" });
    const store = merchant ?? "Unknown store";
    const message: Brevo.SendTransacEmailRequest = {};
    message.sender = { name: `${EMAIL_CONFIG.sender.name} Plugin Feedback`, email: EMAIL_CONFIG.sender.email };
    message.to = [{ email: EMAIL_CONFIG.sender.email }];
    message.subject = `${PLUGINS[plugin].name} uninstall: ${t(reason)} (${store})`;
    message.htmlContent = `<!DOCTYPE html>
<html>
  <body style="margin: 0; padding: 32px 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f3f4f6;">
    <div style="max-width: 560px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e5e7eb; border-radius: 8px; padding: 32px;">
      <p style="margin: 0 0 4px; color: #6b7280; font-size: 13px;">${PLUGINS[plugin].name} uninstall feedback</p>
      <h1 style="margin: 0 0 24px; color: #111827; font-size: 22px;">${escapeHtml(store)}</h1>
      <p style="margin: 0 0 4px; color: #374151; font-size: 13px; font-weight: 600;">Reason</p>
      <p style="margin: 0 0 20px; color: #111827; font-size: 15px;">${escapeHtml(t(reason))}</p>
      <p style="margin: 0 0 4px; color: #374151; font-size: 13px; font-weight: 600;">In their words</p>
      <p style="margin: 0; color: #111827; font-size: 15px; line-height: 1.6; white-space: pre-wrap;">${details ? escapeHtml(details) : '<span style="color: #9ca3af;">None. They only picked a reason.</span>'}</p>
    </div>
  </body>
</html>`;
    await getTransactionalEmailsAPI().sendTransacEmail(message);
  } catch (error) {
    // Stored already; the email is only a heads-up for the team.
    logger.warn("Plugin feedback notification email failed", {
      error: error instanceof Error ? error.message : String(error),
    });
  }

  return { ok: true };
}

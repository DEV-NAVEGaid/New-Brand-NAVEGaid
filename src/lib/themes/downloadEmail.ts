import "server-only";
import type { Brevo } from "@getbrevo/brevo";
import { getTransactionalEmailsAPI } from "@/lib/brevo/client";
import { EMAIL_CONFIG } from "@/lib/config/email";
import { themeDownloadEmail, type ThemeDownloadEmailInput } from "@/lib/email-templates/themeDownloadTemplate";
import { createLogger } from "@/lib/monitoring/logger";

/**
 * The free theme download link goes straight through Brevo transactional mail, not the shared
 * email queue: the queue adds every recipient to the leads list, and only an explicit opt-in
 * may join it.
 */

const logger = createLogger({ module: "theme-download-email" });

export async function sendThemeDownloadEmail(args: { readonly email: string } & ThemeDownloadEmailInput): Promise<boolean> {
  const { email, ...input } = args;
  const { subject, html, text } = themeDownloadEmail(input);

  const message: Brevo.SendTransacEmailRequest = {};
  message.sender = EMAIL_CONFIG.sender;
  message.to = [{ email }];
  message.replyTo = { email: EMAIL_CONFIG.replyTo };
  message.subject = subject;
  message.htmlContent = html;
  message.textContent = text;
  message.tags = ["theme-download"];

  try {
    await getTransactionalEmailsAPI().sendTransacEmail(message);
    return true;
  } catch {
    logger.error("Theme download email failed");
    return false;
  }
}

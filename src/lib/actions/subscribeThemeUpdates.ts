"use server";

import { z } from "zod";
import { addContactToBrevo } from "@/lib/actions/addContact";
import { BREVO_CONFIG } from "@/lib/brevo/config";
import { createLogger } from "@/lib/monitoring/logger";

const logger = createLogger({ module: "subscribeThemeUpdates" });

const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
  consent: z.literal(true),
  locale: z.enum(["en", "de"]),
});

export type SubscribeThemeUpdatesResult =
  | { success: true }
  | { success: false; error: "invalid" | "service" };

/**
 * Adds an opted-in visitor to the Brevo newsletter list so they hear about new themes.
 */
export async function subscribeThemeUpdates(
  data: { email: string; consent: boolean; locale: string },
  honeypot?: string,
): Promise<SubscribeThemeUpdatesResult> {
  // Bots fill the hidden field; pretend it worked so they don't retry.
  if (honeypot && honeypot.trim() !== "") {
    logger.warn("Bot detected - honeypot filled");
    return { success: true };
  }

  const parsed = schema.safeParse(data);
  if (!parsed.success) return { success: false, error: "invalid" };

  if (!BREVO_CONFIG.lists.contacts) {
    logger.error("BREVO_LIST_CONTACTS is not configured");
    return { success: false, error: "service" };
  }

  const result = await addContactToBrevo({
    email: parsed.data.email,
    listIds: [BREVO_CONFIG.lists.contacts],
    attributes: {
      SOURCE: `theme_updates_${parsed.data.locale}`,
      SIGNUP_DATE: new Date().toISOString(),
    },
  });

  return result.success ? { success: true } : { success: false, error: "service" };
}

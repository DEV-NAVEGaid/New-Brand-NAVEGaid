import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { SHOP_DOMAIN, type PluginKey } from "@/lib/schemas/pluginFeedback";

/**
 * The store an uninstall-email link names, or null when its `sig` doesn't
 * prove our email sender wrote it, so nobody can answer (or overwrite an
 * answer) as another store. sig = hex HMAC-SHA256 of "<plugin>:<merchant>",
 * keyed with PLUGIN_FEEDBACK_SECRET.
 */
export function verifiedMerchant(plugin: PluginKey, merchant: string | null, sig: string): string | null {
  if (!merchant || !SHOP_DOMAIN.test(merchant)) return null;
  const secret = process.env.PLUGIN_FEEDBACK_SECRET;
  // ponytail: unset = unsigned links still trusted, so the email sender can
  // start signing before the site enforces it. Set it in Vercel once it does.
  if (!secret) return merchant;
  if (!/^[a-f0-9]{64}$/.test(sig)) return null;
  const expected = createHmac("sha256", secret).update(`${plugin}:${merchant}`).digest();
  return timingSafeEqual(Buffer.from(sig, "hex"), expected) ? merchant : null;
}

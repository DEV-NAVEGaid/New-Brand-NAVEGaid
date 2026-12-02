import { z } from "zod";

// Shopify apps whose uninstall email links to /plugin-feedback?plugin=<key>.
export const PLUGINS = {
  prodspin: { name: "ProductSpin AI", listingUrl: "https://apps.shopify.com/prodspin" },
} as const;

export type PluginKey = keyof typeof PLUGINS;

// The `reason` values the uninstall email's pills link with. Labels live in
// messages under PluginFeedbackPage.reasons.
export const REASONS = [
  "too-complicated",
  "missing-feature",
  "found-another-app",
  "just-testing",
  "other",
] as const;

export type Reason = (typeof REASONS)[number];

export const SHOP_DOMAIN = /^[a-z0-9][a-z0-9-]{0,62}\.myshopify\.com$/;

export const pluginFeedbackSchema = z.object({
  plugin: z.enum(Object.keys(PLUGINS) as [PluginKey, ...PluginKey[]]),
  merchant: z.string().regex(SHOP_DOMAIN).nullable(),
  // The email link's signature for merchant; checked server-side.
  sig: z.string().max(64),
  reason: z.enum(REASONS),
  details: z.string().trim().max(1000),
});

export type PluginFeedbackInput = z.infer<typeof pluginFeedbackSchema>;

export const isPluginKey = (value: string): value is PluginKey => Object.hasOwn(PLUGINS, value);
export const isReason = (value: string): value is Reason => (REASONS as readonly string[]).includes(value);

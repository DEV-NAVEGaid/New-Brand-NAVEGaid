import { z } from "zod";

/**
 * Accepts what people actually type ("example.com", " Example.com/ ") and hands
 * the action a real URL. Shared by the client's step-1 gate and the server
 * action so the two can never disagree about what counts as valid.
 */
export function normalizeWebsiteUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

/**
 * `new URL()` happily accepts "https://notaurl", so the hostname has to be
 * checked separately — a real site has at least one dot and a letters-only TLD.
 */
function hasRealHostname(value: string): boolean {
  try {
    return /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(
      new URL(value).hostname,
    );
  } catch {
    return false;
  }
}

export const websiteUrlSchema = z
  .string()
  .trim()
  .min(1, "Website URL is required")
  .transform(normalizeWebsiteUrl)
  .pipe(z.string().url("Enter a valid website URL"))
  .refine(hasRealHostname, "Enter a valid website URL");

const optionalText = (max: number) =>
  z.string().max(max, "This answer is too long").optional().or(z.literal(""));

export const seoAuditFormSchema = z.object({
  websiteUrl: websiteUrlSchema,

  // Name/email rules match src/lib/schemas/pricingForm.ts so both funnels
  // reject the same inputs.
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name is too long")
    .regex(/^[\p{L}\s'-]+$/u, "Name contains invalid characters"),

  email: z.string().email("Invalid email address").toLowerCase().trim(),

  phone: z
    .string()
    .max(40, "Phone number is too long")
    .optional()
    .or(z.literal("")),

  sells: optionalText(200),
  revenueBand: optionalText(60),
  markets: optionalText(1000),
  seoProvider: optionalText(60),
  mainGoal: optionalText(1000),
  platform: optionalText(60),
  platformOther: optionalText(120),

  /** Which pricing card opened the modal — context for the sales follow-up. */
  plan: optionalText(40),
});

export type SeoAuditFormData = z.infer<typeof seoAuditFormSchema>;

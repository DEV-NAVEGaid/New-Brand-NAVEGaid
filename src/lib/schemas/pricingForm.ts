import { z } from "zod";

export const pricingFormSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name is too long")
    .regex(/^[\p{L}\s'-]+$/u, "Name contains invalid characters"),

  email: z.string().email("Invalid email address").toLowerCase().trim(),

  company: z
    .string()
    .max(200, "Company name is too long")
    .optional()
    .or(z.literal("")),

  projectDescription: z
    .string()
    .max(2000, "Description is too long")
    .optional()
    .or(z.literal("")),
});

export type PricingFormData = z.infer<typeof pricingFormSchema>;

// Mirrors EstimateData from src/lib/actions/estimatorChat.ts (the AI's output).
const aiEstimateSchema = z.object({
  lowEstimate: z.number().nonnegative(),
  highEstimate: z.number().nonnegative(),
  timeRangeLow: z.number().nonnegative(),
  timeRangeHigh: z.number().nonnegative(),
  confidence: z.number().int().min(1).max(5),
  assumptions: z.array(z.string().max(500)).max(20),
});

/**
 * Server-side payload of submitPricingLead: the form fields above plus what
 * PricingWizard computes. Separate from pricingFormSchema, which the client
 * form's resolver uses and which has none of these fields.
 */
export const pricingLeadSchema = pricingFormSchema.extend({
  platform: z.enum(["shopify", "wordpress", "wix", "custom"]),
  estimatedPrice: z.number().nonnegative(),
  wizardSummary: z.string().max(5000),
  // AI-derived extras: a malformed one is dropped or cut, never the lead.
  aiEstimate: aiEstimateSchema.optional().catch(undefined),
  chatTranscript: z
    .string()
    .transform((s) => s.slice(0, 50_000))
    .optional(),
});

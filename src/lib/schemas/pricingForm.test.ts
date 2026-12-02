import { describe, expect, it } from "vitest";
import { pricingLeadSchema } from "./pricingForm";

// Shape LeadForm sends for a custom-flow lead (see PricingWizard).
const lead = {
  name: "José O'Neil",
  email: "Jose@Example.com",
  company: "",
  projectDescription: "What I want to build:\nA booking app",
  platform: "custom",
  estimatedPrice: 0,
  wizardSummary: "Platform: custom",
  aiEstimate: {
    lowEstimate: 8000,
    highEstimate: 14000,
    timeRangeLow: 6,
    timeRangeHigh: 10,
    confidence: 3,
    assumptions: ["Stripe for payments", "Single language site"],
  },
  chatTranscript: "Visitor: I need a booking app\n\nAssistant: Who books?",
};

describe("pricingLeadSchema", () => {
  it("accepts what the wizard sends", () => {
    const parsed = pricingLeadSchema.parse(lead);
    expect(parsed).toMatchObject({ ...lead, email: "jose@example.com" });
    const shopify = { name: "Ann", email: "a@b.co", platform: "shopify", estimatedPrice: 1499, wizardSummary: "Platform: shopify\nBase Package: $1499" };
    expect(pricingLeadSchema.parse(shopify)).toMatchObject(shopify);
  });

  it("drops a malformed AI estimate instead of the lead", () => {
    const parsed = pricingLeadSchema.parse({
      ...lead,
      aiEstimate: { ...lead.aiEstimate, lowEstimate: "<img src=x onerror=alert(1)>" },
    });
    expect(parsed.aiEstimate).toBeUndefined();
    expect(parsed.email).toBe("jose@example.com");
  });

  it("rejects an unknown platform and caps the transcript", () => {
    expect(pricingLeadSchema.safeParse({ ...lead, platform: "<b>x</b>" }).success).toBe(false);
    expect(pricingLeadSchema.safeParse({ ...lead, estimatedPrice: "1" }).success).toBe(false);
    expect(pricingLeadSchema.parse({ ...lead, chatTranscript: "a".repeat(60_000) }).chatTranscript).toHaveLength(50_000);
  });
});

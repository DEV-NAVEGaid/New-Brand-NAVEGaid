export interface AiEstimate {
  lowEstimate: number;
  highEstimate: number;
  timeRangeLow: number;
  timeRangeHigh: number;
  confidence: number;
  assumptions: string[];
}

export interface Submission {
  id: string;
  email: string;
  name?: string;
  phone?: string;
  businessName?: string;
  industry?: string;
  project?: string;
  message?: string;
  timestamp: string;
  status: string;
  source?: string;
  /** Shared across admins; missing in Firestore means unread. */
  read: boolean;
  brevoMessageId?: string;
  brevoAdminMessageId?: string;
  brevoUserMessageId?: string;
  // Pricing-form specific fields (only present when source === "pricing_wizard")
  platform?: string;
  estimatedPrice?: number;
  /** Missing on leads from before prices moved to euros: those are in dollars. */
  currency?: "EUR";
  wizardSummary?: string;
  aiEstimate?: AiEstimate;
  chatTranscript?: string;
}

export interface Stats {
  total: number;
  sent: number;
  pending: number;
  failed: number;
}

/** Stats returned by the submissions list endpoint. */
export interface ListStats extends Stats {
  unread: number;
}

export type AdminTab =
  | "dashboard"
  | "hero"
  | "contact"
  | "pricing"
  | "licenses"
  | "themes"
  | "theme-categories"
  | "theme-cursor"
  | "optimizer"
  | "audits"
  | "feedback"
  | "outreach"
  | "ai-readiness";

export const TAB_META: Record<AdminTab, { title: string; description: string }> = {
  dashboard: { title: "Overview", description: "Lead volume and recent activity" },
  hero: { title: "CTA form", description: "Leads from the homepage call-to-action" },
  contact: { title: "Contact form", description: "Messages from the contact page" },
  pricing: { title: "Pricing form", description: "Estimates from the pricing wizard" },
  themes: { title: "Shopify themes", description: "Catalog and detail pages on /our-shopify-themes" },
  "theme-categories": { title: "Theme categories", description: "Filter chips on the theme catalog" },
  "theme-cursor": { title: "Premium cursor", description: "Custom cursor over the premium sections of the theme demo stores" },
  licenses: { title: "Licenses", description: "Issue and manage activation codes for Etsy theme orders" },
  optimizer: { title: "Product Optimizer", description: "Unlock leads and the last 24 hours of runs" },
  audits: { title: "Store Audit", description: "Public store audits, scores and the leads they produced" },
  feedback: { title: "Uninstall feedback", description: "Why merchants uninstalled our Shopify apps" },
  outreach: { title: "Site builder", description: "Sites built for businesses without a website, reviewed and emailed from here" },
  "ai-readiness": { title: "AI readiness", description: "Online stores checked the way AI shopping assistants read them, with the report on navegaid.com, reviewed and emailed from here" },
};

export type { License } from "@/lib/license/client";

/** Status as shown in badges; matches the wording in the status filter. */
export function formatStatus(status: string): string {
  const label = status === "queued_for_retry" ? "retrying" : status;
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function formatDate(timestamp: string): string {
  return new Date(timestamp).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

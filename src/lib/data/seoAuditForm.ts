/**
 * SEO Free Audit & Strategy Call form — structure only.
 *
 * Every user-facing string lives in messages/{en,de}.json under `SeoAuditModal`
 * and is looked up by the ids below, same contract as `seoPackages.ts`. The step
 * order here drives the header counter and chevron progress bar, so it is the
 * single place a question gets added.
 */

export const SEO_AUDIT_STEP_IDS = [
  "websiteUrl",
  "sells",
  "revenueBand",
  "markets",
  "seoProvider",
  "mainGoal",
  "platform",
  "contact",
] as const;

export type SeoAuditStepId = (typeof SEO_AUDIT_STEP_IDS)[number];

export type SeoAuditStepKind = "text" | "textarea" | "radio" | "contact";

export interface SeoAuditStep {
  id: SeoAuditStepId;
  kind: SeoAuditStepKind;
  /** Only the website URL blocks progression; the remaining fields are optional. */
  required?: boolean;
  /** Option ids for `kind: "radio"`, resolved against `SeoAuditModal.options`. */
  options?: readonly string[];
}

export const REVENUE_BANDS = [
  "under10k",
  "10kTo50k",
  "50kTo250k",
  "over250k",
] as const;

export const SEO_PROVIDER_OPTIONS = ["yes", "no", "recentlyEnded"] as const;

/**
 * `other` reveals a free-text field — the Figma renders it as a sixth radio
 * reading "OR Type your answer ...".
 */
export const SEO_PLATFORMS = [
  "shopify",
  "wordpress",
  "wix",
  "webflow",
  "custom",
  "other",
] as const;

export const SEO_AUDIT_STEPS: readonly SeoAuditStep[] = [
  { id: "websiteUrl", kind: "text", required: true },
  { id: "sells", kind: "text" },
  { id: "revenueBand", kind: "radio", options: REVENUE_BANDS },
  { id: "markets", kind: "textarea" },
  { id: "seoProvider", kind: "radio", options: SEO_PROVIDER_OPTIONS },
  { id: "mainGoal", kind: "text" },
  { id: "platform", kind: "radio", options: SEO_PLATFORMS },
  { id: "contact", kind: "contact", required: true },
];

export const SEO_AUDIT_TOTAL_STEPS = SEO_AUDIT_STEPS.length;

export interface SeoAuditAnswers {
  websiteUrl: string;
  sells: string;
  revenueBand: string;
  markets: string;
  seoProvider: string;
  mainGoal: string;
  platform: string;
  /** Free text captured when `platform === "other"`. */
  platformOther: string;
  name: string;
  email: string;
  phone: string;
}

export const EMPTY_SEO_AUDIT_ANSWERS: SeoAuditAnswers = {
  websiteUrl: "",
  sells: "",
  revenueBand: "",
  markets: "",
  seoProvider: "",
  mainGoal: "",
  platform: "",
  platformOther: "",
  name: "",
  email: "",
  phone: "",
};

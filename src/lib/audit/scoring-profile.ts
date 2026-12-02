import type { Category } from "./types";

/**
 * Versioned scoring profile. Weights and the required-check list are data, not
 * code, so a scoring change is a visible profile bump rather than a silent drift.
 *
 * Profile `public-v1` decides whether a numeric score may be printed at all: the
 * required checks must complete for that to happen. Optional, unavailable field
 * metrics (CrUX) are deliberately absent from the required list.
 */
export const SCORING_PROFILE_NAME = "public-v12";

export const CATEGORY_WEIGHTS: Record<Category, number> = {
  links: 3,
  performance: 2,
  seo: 2,
  "structured-data": 2,
  "storefront-js": 2,
  multilingual: 1,
  mobile: 1,
  "trust-conversion": 2,
};

/** Checks that must complete before the score is complete (`eligible`) rather than partial. */
export const REQUIRED_CHECK_IDS: readonly string[] = [
  "link.internal.404",
  "asset.image.broken",
  "seo.title.missing",
  "seo.canonical.missing",
  "sd.syntax.invalid",
  "js.console.error",
  "audit.template.coverage",
  "trust.policy.missing",
];

/**
 * SEO package data — structure only.
 *
 * Every user-facing string lives in messages/{en,de}.json under `SeoPackagePage`
 * and is looked up by the ids below. Keeping the matrix here (rather than in the
 * message files) means the desktop table and the mobile tab/accordion view render
 * from one source and cannot drift apart.
 */

export const SEO_TIERS = ["essential", "professional", "enterprise"] as const;
export type SeoTier = (typeof SEO_TIERS)[number];

/**
 * `true`  → included (check icon)
 * `false` → not included (cross icon)
 * string  → i18n key under `SeoPackagePage.compare.values`
 */
export type ComparisonCell = boolean | string;

export interface ComparisonRow {
  /** i18n key under `SeoPackagePage.compare.rows` */
  id: string;
  essential: ComparisonCell;
  professional: ComparisonCell;
  enterprise: ComparisonCell;
}

export interface ComparisonGroup {
  /** i18n key under `SeoPackagePage.compare.groups` */
  id: string;
  /** Hidden on mobile — the contract terms are summarised above the table instead. */
  desktopOnly?: boolean;
  rows: ComparisonRow[];
}

export const SEO_COMPARISON: ComparisonGroup[] = [
  {
    id: "technical",
    rows: [
      { id: "technicalAudit", essential: true, professional: true, enterprise: true },
      { id: "coreWebVitals", essential: true, professional: true, enterprise: true },
      { id: "searchConsole", essential: true, professional: true, enterprise: true },
      { id: "redirectManagement", essential: false, professional: true, enterprise: true },
      { id: "structuredData", essential: false, professional: true, enterprise: true },
    ],
  },
  {
    id: "onPage",
    rows: [
      {
        id: "metaTitles",
        essential: "fivePages",
        professional: "fifteenPages",
        enterprise: "unlimited",
      },
      { id: "headingStructure", essential: true, professional: true, enterprise: true },
      { id: "internalLinking", essential: false, professional: true, enterprise: true },
      { id: "altText", essential: true, professional: true, enterprise: true },
    ],
  },
  {
    id: "contentBacklinks",
    rows: [
      {
        id: "blogArticles",
        essential: false,
        professional: "threePerMonth",
        enterprise: "fivePlusPerMonth",
      },
      { id: "socialSignals", essential: false, professional: true, enterprise: true },
      { id: "directoryListings", essential: false, professional: true, enterprise: true },
      { id: "pressReleases", essential: false, professional: true, enterprise: true },
      { id: "backlinkOutreach", essential: false, professional: false, enterprise: true },
    ],
  },
  {
    id: "geoAeo",
    rows: [
      { id: "aiVisibility", essential: false, professional: true, enterprise: true },
      { id: "aiReadability", essential: false, professional: true, enterprise: true },
      { id: "featuredSnippet", essential: false, professional: false, enterprise: true },
      { id: "aiCitation", essential: false, professional: false, enterprise: true },
    ],
  },
  {
    id: "reporting",
    rows: [
      { id: "performanceReport", essential: true, professional: true, enterprise: true },
      { id: "businessProfile", essential: false, professional: true, enterprise: true },
      {
        id: "competitorAnalysis",
        essential: false,
        professional: "quarterly",
        enterprise: "monthly",
      },
      { id: "dedicatedManager", essential: false, professional: true, enterprise: true },
    ],
  },
  {
    id: "contract",
    desktopOnly: true,
    rows: [
      {
        id: "minimumContract",
        essential: "threeMonths",
        professional: "threeMonths",
        enterprise: "sixMonths",
      },
      {
        id: "cancellationNotice",
        essential: "thirtyDays",
        professional: "thirtyDays",
        enterprise: "thirtyDays",
      },
    ],
  },
];

export interface SeoPlan {
  /** i18n key under `SeoPackagePage.plans` */
  id: SeoTier;
  price: string;
  /** Monthly hours shown under the price in the comparison header. */
  hours: string;
  featured: boolean;
}

export const SEO_PLANS: SeoPlan[] = [
  { id: "essential", price: "€350", hours: "~20", featured: false },
  { id: "professional", price: "€600", hours: "~40", featured: true },
  { id: "enterprise", price: "€900", hours: "~60+", featured: false },
];

/** German puts the amount first with a non-breaking space: "350 €". */
export const formatSeoPrice = (price: string, locale: string): string =>
  locale === "de" ? `${price.replace("€", "")} €` : price;

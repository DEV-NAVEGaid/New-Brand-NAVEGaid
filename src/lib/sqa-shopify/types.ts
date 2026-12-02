import type { Finding } from "@/lib/audit/types";

export type SqaPlan = "free" | "starter" | "professional";
export type ScanTier = "deterministic" | "visual";

export interface ShopifyTenant {
  shop: string;
  installed: boolean;
  installationId: string;
  installedAtMs: number;
  encryptedToken: string;
  /** Start of the token exchange that stored encryptedToken; an uninstall triggered before it belongs to an earlier installation. */
  authorizedAtMs?: number;
  scopes: string[];
  tokenExpiresAtMs: number | null;
  plan: SqaPlan;
  subscriptionId: string | null;
  subscriptionStatus: string | null;
  billingPeriodEndMs: number | null;
  usageMonth: string;
  scansUsed: number;
  visualUsed: number;
  activeScanId: string | null;
  updatedAtMs: number;
}

/** Rolled-up counts stored when a scan completes; powers "Compared with last scan" without reading reports. */
export interface ScanDigest {
  score: number | null;
  open: number;
  fresh: number;
  resolved: number;
  pages: number;
}

export interface ShopifyScan {
  shop: string;
  installationId: string;
  status: "queued" | "running" | "complete" | "failed";
  tier: ScanTier;
  themeId: string | null;
  /** The theme actually audited (the live theme when themeId is null); keys finding documents. */
  resolvedThemeId?: string | null;
  encryptedPreviewPassword: string | null;
  stage: "catalogue" | "crawl" | "probe" | "render" | "score" | "history" | null;
  origin: string | null;
  pagesInspected: number;
  pageBudget: number;
  leaseOwner: string | null;
  leaseUntilMs: number;
  attempts: number;
  cataloguePath: string | null;
  themePath: string | null;
  checkpointPath: string | null;
  reportPath: string | null;
  historyPath: string | null;
  rulesSignature: string;
  /** Merchant-chosen crawl ceiling (PRD G-3); null crawls the whole catalogue up to the plan limit. */
  pageLimit?: number | null;
  digest?: ScanDigest | null;
  firstStartedAtMs: number | null;
  quotaPeriod: string;
  quotaRefunded: boolean;
  visualQuotaRefunded: boolean;
  error: string | null;
  createdAtMs: number;
  updatedAtMs: number;
  finishedAtMs: number | null;
}

export interface FindingHistory {
  key: string;
  finding: Finding;
  state: "new" | "recurring" | "resolved";
  firstSeenAt: string;
  lastSeenAt: string;
  lastSeenScanId: string;
  resolvedAt: string | null;
  dismissed: boolean;
  dismissedAt: string | null;
  dismissalReason: string | null;
  ruleVersion?: number;
  rulesSignature?: string;
}

export interface CatalogueState {
  origin: string;
  productsCursor: string | null;
  collectionsCursor: string | null;
  productsDone: boolean;
  collectionsDone: boolean;
  seeds: string[];
  unpublishedProducts: number;
  enumeratedProducts: number;
  enumeratedCollections: number;
  complete: boolean;
  truncated: boolean;
}

import type { ShopifyCatalogDiagnostics } from "@/lib/csv/shopifyCsv";

/** Free anonymous run: optimize the first N products, no email required. */
export const ANONYMOUS_SAMPLE_PRODUCTS = 100;
/** After email unlock, optimization continues up to this many products; bigger catalogs route to the agency. */
export const EMAIL_UNLOCK_MAX_PRODUCTS = 300;
// ponytail: Vercel caps function request bodies at 4.5 MB (plain-text 413 above
// that); 4 MB leaves room for multipart overhead. Raise only with direct-to-Storage uploads.
export const CSV_SIZE_LIMIT_MB = 4;
export const CSV_SIZE_LIMIT = CSV_SIZE_LIMIT_MB * 1024 * 1024;
export const DPO_BATCH_SIZE = 25;

export type OptimizerJobStatus =
  | "ready"
  | "processing"
  | "complete"
  | "email_unlock_required"
  | "failed";

export interface OptimizedFields {
  title: string;
  descriptionHtml: string;
  seoTitle: string;
  seoDescription: string;
}

/** Per-product notes are stored as codes; the page shows them in the visitor's language. */
export const OPTIMIZER_NOTES = [
  "prices_rounded",
  "ships_from_removed",
  "category_cleared",
  "duplicates_removed",
  "gift_card_skipped",
  "ai_failed",
] as const;
export type OptimizerNote = (typeof OPTIMIZER_NOTES)[number];

export interface OptimizerProductResult {
  index: number;
  handle: string;
  before: OptimizedFields;
  after: OptimizedFields;
  // ponytail: string, not OptimizerNote: runs saved before the codes hold English text until they expire (24 h).
  notes: string[];
  fixCount: number;
  error?: string;
}

export interface OptimizerJobPublic {
  id: string;
  status: OptimizerJobStatus;
  /** Products in the uploaded (possibly trimmed) CSV; the processing target. */
  totalProducts: number;
  /**
   * Products in the visitor's full catalog. Exceeds `totalProducts` when the
   * browser trimmed a 300+ catalog to the unlock cap (PRD Journey B).
   */
  catalogProducts: number;
  processedProducts: number;
  diagnostics: ShopifyCatalogDiagnostics;
  results?: OptimizerProductResult[];
  error?: string;
  unlocked?: boolean;
  /** Visitor opted in to .99 prices. Missing on jobs from before the option, which means off. */
  roundPrices?: boolean;
}

/** The `roundPrices` upload field. It rewrites prices, so anything but an explicit "true" is off. */
export function parseRoundPrices(value: unknown): boolean {
  return value === "true";
}

export interface OptimizerJobRecord extends Omit<OptimizerJobPublic, "id" | "results"> {
  tokenHash: string;
  locale: string;
  sourceName: string;
  sourcePath?: string;
  cleanedPath?: string;
  ipHash: string;
  createdAt: Date;
  expiresAt: Date;
  updatedAt: Date;
  leaseUntilMs?: number;
  /** Rows processed in the previous tick; used to size the next batch. */
  lastBatchRows?: number;
  /** Wall-clock duration of the previous DPO batch in milliseconds. */
  lastBatchMs?: number;
  /** Set once the cleaned CSV has been emailed after cron-side completion. */
  csvDelivered?: boolean;
}

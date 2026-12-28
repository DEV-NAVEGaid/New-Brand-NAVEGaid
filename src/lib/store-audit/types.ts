import type { CheckRow, DetailedCheck } from "@/lib/audit/details";
import type { AuditStage } from "@/lib/audit/runner";
import type { Finding, PublicAuditSummary, SeverityCounts } from "@/lib/audit/types";

/** Shared between the API and the browser: no server imports here. */

export type StoreAuditStatus = "queued" | "running" | "complete" | "failed";

export const STORE_AUDIT_TOKEN_HEADER = "x-store-audit-token";
/** Finished public reports are reused for this long before a store is re-crawled. */
export const STORE_AUDIT_CACHE_MS = 24 * 60 * 60 * 1000;
/** Retention for reports, screenshots and the access link sent by email; a store's older scans go sooner, once a newer one is complete. */
export const STORE_AUDIT_RETENTION_MS = 3 * 24 * 60 * 60 * 1000;
/** The small job record (score, counts) and its unlock lead stay this long for the admin list, after the files are gone. */
export const STORE_AUDIT_RECORD_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

/** What the admin list and the cache need without opening the report blob. */
export interface StoreAuditDigest {
  readonly score: number | null;
  readonly eligible: boolean;
  readonly severityCounts: SeverityCounts;
  readonly pagesInspected: number;
  readonly checksFailed: number;
}

export interface StoreAuditDelivery {
  readonly status: "pending" | "sending" | "sent" | "failed";
  readonly attempts: number;
  readonly leaseUntilMs: number;
  readonly lastAttemptAt?: Date;
  readonly sentAt?: Date;
  readonly error?: string;
}

export interface StoreAuditObservations {
  readonly status: "queued" | "running" | "complete" | "failed";
  readonly attempts: number;
  readonly leaseUntilMs: number;
  readonly leaseId?: string;
  readonly error?: string;
}

export interface StoreAuditJobRecord {
  readonly tokenHash: string;
  readonly locale: "en" | "de";
  readonly origin: string;
  readonly ipHash: string;
  readonly status: StoreAuditStatus;
  readonly stage: AuditStage | null;
  readonly pagesInspected: number;
  readonly pageBudget: number;
  readonly attempts: number;
  readonly leaseUntilMs: number;
  /** Fences late writes from a worker whose lease was reclaimed. */
  readonly leaseId?: string;
  readonly checkpointPath?: string;
  readonly firstStartedAtMs?: number;
  readonly cacheKey?: string;
  readonly delivery?: StoreAuditDelivery;
  readonly consentVersion?: string;
  readonly consentedAt?: Date;
  readonly marketingConsent?: boolean;
  /** Report blob; shared by every job served from the same crawl. */
  readonly reportPath?: string;
  /** This visitor's optional review; never shared through the deterministic cache. */
  readonly aiReportPath?: string;
  readonly observations?: StoreAuditObservations;
  readonly digest?: StoreAuditDigest;
  /** Set when this job reuses a finished crawl instead of running its own. */
  readonly cachedFromId?: string;
  /** Set while this job waits for an identical crawl already in progress. */
  readonly followsId?: string;
  readonly error?: string;
  readonly unlocked: boolean;
  readonly emailDigest?: string;
  /** The visitor asked for a fix quote; the team alert goes out once per audit. */
  readonly quoteRequestedAt?: Date;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly finishedAt?: Date;
  /** Set when retention deleted the report files; the record stays for the admin list. */
  readonly filesDeletedAt?: Date;
  readonly expiresAt: Date;
}

export interface StoreAuditJobPublic {
  readonly id: string;
  readonly status: StoreAuditStatus;
  readonly stage: AuditStage | null;
  readonly origin: string;
  readonly pagesInspected: number;
  readonly pageBudget: number;
  readonly unlocked: boolean;
  readonly deliveryStatus?: StoreAuditDelivery["status"];
  readonly observationsStatus?: StoreAuditObservations["status"];
  readonly observationsError?: string;
  readonly aiFindings?: readonly Finding[];
  readonly error?: string;
  readonly finishedAt?: string;
  /** Seconds since the crawl behind this report finished, when reused. */
  readonly cacheAgeSeconds?: number;
  readonly summary?: PublicAuditSummary;
  readonly checks?: readonly CheckRow[];
  readonly details?: readonly DetailedCheck[];
}

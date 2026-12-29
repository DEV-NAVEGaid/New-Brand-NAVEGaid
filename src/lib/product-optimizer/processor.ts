import "server-only";
import { deliverCleanedCsv } from "./delivery";
import { optimizeDpoBatch, type DpoInputRow } from "./dpo";
import {
  beforeFields,
  countFixes,
  finishJob,
  productInput,
  readCsv,
  saveJobResults,
} from "./server";
import {
  DPO_BATCH_SIZE,
  ANONYMOUS_SAMPLE_PRODUCTS,
  EMAIL_UNLOCK_MAX_PRODUCTS,
  type OptimizerJobRecord,
  type OptimizerJobStatus,
  type OptimizerNote,
  type OptimizerProductResult,
} from "./types";
import {
  buildDeterministicEdits,
  duplicateVariantRows,
  isGiftCardProduct,
  parseShopifyCsv,
} from "@/lib/csv/shopifyCsv";
import { getShopifyCategoryLeaves } from "@/lib/csv/shopifyTaxonomy";
import { FieldValue, type DocumentReference } from "firebase-admin/firestore";
import { createLogger } from "@/lib/monitoring/logger";

const logger = createLogger({ module: "product-optimizer" });

// Target wall-clock per batch, leaving margin for parse/serialize overhead
// inside the 300s route/cron budget.
const DPO_TIME_BUDGET_MS = 220_000;
const INITIAL_BATCH_ROWS = 4;
// Covers a full 220s DPO batch plus overhead inside the 300s route budget.
const LEASE_MS = 290_000;
const LEASE_HELD = "This batch is already processing.";
// Stored on the job and returned to the browser; the raw error is only logged.
const BATCH_FAILED = "The optimizer could not finish this batch.";

export type AdvanceOutcome =
  | { ok: true; status: OptimizerJobStatus; processedProducts: number }
  | {
      ok: false;
      reason: "not_found" | "missing_source" | "already_processing" | "failed";
      message?: string;
    };

/**
 * Status once processing reaches `limit`. Uploads never exceed the unlock cap
 * (300+ catalogs arrive trimmed), so any stop short of the end is the free
 * sample waiting for an email.
 */
function boundaryStatus(record: OptimizerJobRecord, limit: number): OptimizerJobStatus {
  return limit >= record.totalProducts ? "complete" : "email_unlock_required";
}

/**
 * Rows for the next DPO call: measured per-row latency from the previous
 * batch, clamped to the API contract (25) and the time budget. The first
 * batch starts small because DPO latency varies from ~1s to ~17s per row.
 */
function nextBatchRows(record: OptimizerJobRecord, remaining: number): number {
  if (remaining <= 0) return 0;
  const { lastBatchRows = 0, lastBatchMs = 0 } = record;
  if (lastBatchRows <= 0 || lastBatchMs <= 0) {
    return Math.min(INITIAL_BATCH_ROWS, remaining);
  }
  const msPerRow = lastBatchMs / lastBatchRows;
  return Math.max(1, Math.min(DPO_BATCH_SIZE, Math.floor(DPO_TIME_BUDGET_MS / msPerRow), remaining));
}

/**
 * Advance one batch of the job at `ref` and persist the result. Shared by the
 * browser-driven tick route and the orphan-resume cron so processing has a
 * single implementation. The caller is responsible for authorization.
 */
export async function advanceOptimizerJob(
  id: string,
  ref: DocumentReference,
): Promise<AdvanceOutcome> {
  let record = (await ref.get()).data() as OptimizerJobRecord | undefined;
  if (!record) return { ok: false, reason: "not_found" };
  if (record.status === "complete") {
    return { ok: true, status: "complete", processedProducts: record.totalProducts };
  }
  if (!record.sourcePath) return { ok: false, reason: "missing_source" };

  // Processing stops at the free sample unless the catalog was email-unlocked.
  const limit = record.unlocked
    ? Math.min(record.totalProducts, EMAIL_UNLOCK_MAX_PRODUCTS)
    : Math.min(record.totalProducts, ANONYMOUS_SAMPLE_PRODUCTS);
  if (record.processedProducts >= limit) {
    const boundary = boundaryStatus(record, limit);
    return { ok: true, status: boundary, processedProducts: record.processedProducts };
  }

  try {
    record = await ref.firestore.runTransaction(async (transaction) => {
      const current = await transaction.get(ref);
      const value = current.data() as OptimizerJobRecord | undefined;
      if (!value) throw new Error("Job not found.");
      if ((value.leaseUntilMs ?? 0) > Date.now()) {
        throw new Error(LEASE_HELD);
      }
      transaction.update(ref, {
        status: "processing",
        leaseUntilMs: Date.now() + LEASE_MS,
        updatedAt: new Date(),
      });
      return value;
    });
  } catch (error) {
    // Only a held lease is transient; anything else (quota, network) must
    // surface, or the browser would poll the busy path forever.
    const message = error instanceof Error ? error.message : "The optimizer could not start this batch.";
    if (message === LEASE_HELD) return { ok: false, reason: "already_processing" };
    logger.error("Optimizer lease failed", error, { jobId: id });
    return { ok: false, reason: "failed", message: "The optimizer could not start this batch." };
  }

  try {
    const sourcePath = record.sourcePath;
    if (!sourcePath) return { ok: false, reason: "missing_source" };
    const catalog = parseShopifyCsv(await readCsv(sourcePath));
    const validCategories = await getShopifyCategoryLeaves();
    const deterministicUpdates =
      buildDeterministicEdits(catalog, {
        validCategories: validCategories ?? undefined,
        roundPrices: record.roundPrices,
      }).cellUpdates ?? [];
    const start = record.processedProducts;
    const end = Math.min(start + nextBatchRows(record, limit - start), limit);

    // Gift cards never go to the AI; they pass through unchanged.
    const dpoIndexes: number[] = [];
    const inputs: DpoInputRow[] = [];
    for (let index = start; index < end; index += 1) {
      if (isGiftCardProduct(catalog, index)) continue;
      dpoIndexes.push(index);
      inputs.push(productInput(catalog, index));
    }
    const batchStartedAt = Date.now();
    const optimized = inputs.length > 0 ? await optimizeDpoBatch(inputs) : [];
    const optimizedByIndex = new Map(
      dpoIndexes.map((index, position) => [index, optimized[position]]),
    );

    const results: OptimizerProductResult[] = [];
    for (let index = start; index < end; index += 1) {
      const before = beforeFields(catalog, index);
      // Duplicate rows are removed or emptied whole, so their cell edits are
      // not option or price fixes.
      const duplicates = new Set(duplicateVariantRows(catalog, catalog.products[index]));
      const productRows = new Set(
        catalog.products[index].rowIndexes.filter((rowIndex) => !duplicates.has(rowIndex)),
      );
      const deterministicKinds = new Set<string>(
        deterministicUpdates
          .filter((update) => productRows.has(update.rowIndex))
          .map((update) =>
            update.column === "Variant Price"
              ? "price"
              : update.column === "Product Category"
                ? "category"
                : "options",
          ),
      );
      if (duplicates.size > 0) deterministicKinds.add("duplicates");
      const deterministicNotes: OptimizerNote[] = [
        ...(deterministicKinds.has("price") ? (["prices_rounded"] as const) : []),
        ...(deterministicKinds.has("options") ? (["ships_from_removed"] as const) : []),
        ...(deterministicKinds.has("category") ? (["category_cleared"] as const) : []),
        ...(deterministicKinds.has("duplicates") ? (["duplicates_removed"] as const) : []),
      ];
      const dpoResult = optimizedByIndex.get(index);
      if (!dpoResult) {
        results.push({
          index,
          handle: catalog.products[index].handle,
          before,
          after: before,
          notes: [...deterministicNotes, "gift_card_skipped"],
          fixCount: deterministicKinds.size,
        });
        continue;
      }
      results.push({
        index,
        handle: catalog.products[index].handle,
        before,
        after: dpoResult.after,
        notes: [...(dpoResult.aiFailed ? (["ai_failed"] as const) : []), ...deterministicNotes],
        fixCount: countFixes(before, dpoResult.after) + deterministicKinds.size,
        error: dpoResult.error,
      });
    }

    await saveJobResults(id, results);
    record = { ...record, processedProducts: end };
    const batchRows = end - start;
    const batchMs = Date.now() - batchStartedAt;
    const atLimit = end >= limit;
    // `record.status` is the pre-lease snapshot (possibly "failed" from an
    // earlier attempt), so a mid-run batch always reports "processing".
    const boundary: OptimizerJobStatus = atLimit ? boundaryStatus(record, limit) : "processing";
    const cleanedPath = atLimit
      ? await finishJob(id, record, boundary === "complete" ? undefined : end)
      : undefined;
    await ref.update({
      processedProducts: end,
      status: boundary,
      lastBatchRows: batchRows,
      lastBatchMs: batchMs,
      ...(cleanedPath ? { cleanedPath } : {}),
      error: FieldValue.delete(),
      updatedAt: new Date(),
      leaseUntilMs: 0,
    });
    // PRD WFR-33: an unlocked run always ends with the CSV in the visitor's
    // inbox, whether the browser tick or the cron finished it.
    if (boundary === "complete" && record.unlocked) await deliverCleanedCsv(id);
    return { ok: true, status: boundary, processedProducts: end };
  } catch (error) {
    logger.error("Optimizer batch failed", error, { jobId: id });
    await ref.update({ status: "failed", error: BATCH_FAILED, leaseUntilMs: 0, updatedAt: new Date() });
    return { ok: false, reason: "failed", message: BATCH_FAILED };
  }
}

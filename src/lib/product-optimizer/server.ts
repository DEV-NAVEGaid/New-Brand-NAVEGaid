import "server-only";
import crypto from "crypto";
import { getPrivate, putPrivate } from "@/lib/firebase/storage";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import {
  buildAiEdits,
  buildDeterministicEdits,
  mergeShopifyEdits,
  parseShopifyCsv,
  serializeShopifyCsv,
  sliceShopifyCsv,
  stripProductMetafieldColumns,
  type ProductOptimization,
  type ShopifyCsvCatalog,
} from "@/lib/csv/shopifyCsv";
import { getShopifyCategoryLeaves } from "@/lib/csv/shopifyTaxonomy";
import type {
  OptimizedFields,
  OptimizerJobPublic,
  OptimizerJobRecord,
  OptimizerProductResult,
} from "./types";
import { tokenMatches } from "./auth";

const COLLECTION = "product_optimizer_jobs";
const RESULTS = "results";

export function optimizerPath(jobId: string, name: "source" | "cleaned") {
  return `product-optimizer/${jobId}/${name}.csv`;
}

export async function saveCsv(path: string, source: string) {
  await putPrivate(path, source, "text/csv");
}

export async function readCsv(path: string): Promise<string> {
  const bytes = await getPrivate(path);
  if (!bytes) throw new Error("CSV not found.");
  return bytes.toString("utf8");
}

export async function createJobRecord(id: string, record: OptimizerJobRecord) {
  await initFirebaseAdmin().collection(COLLECTION).doc(id).set(record);
}

export async function getAuthorizedJob(id: string, token: string) {
  const ref = initFirebaseAdmin().collection(COLLECTION).doc(id);
  const snapshot = await ref.get();
  if (!snapshot.exists) return null;
  const record = snapshot.data() as OptimizerJobRecord;
  if (!tokenMatches(token, record.tokenHash)) return null;
  return { ref, record };
}

export async function listJobResults(id: string): Promise<OptimizerProductResult[]> {
  const snapshot = await initFirebaseAdmin()
    .collection(COLLECTION)
    .doc(id)
    .collection(RESULTS)
    .orderBy("index", "asc")
    .get();
  return snapshot.docs.map((doc) => doc.data() as OptimizerProductResult);
}

export async function saveJobResults(id: string, results: OptimizerProductResult[]) {
  const db = initFirebaseAdmin();
  const batch = db.batch();
  const parent = db.collection(COLLECTION).doc(id).collection(RESULTS);
  for (const result of results) batch.set(parent.doc(String(result.index)), result);
  await batch.commit();
}

export function jobToPublic(
  id: string,
  record: OptimizerJobRecord,
  results?: OptimizerProductResult[],
): OptimizerJobPublic {
  return {
    id,
    status: record.status,
    totalProducts: record.totalProducts,
    // Jobs created before catalogProducts existed were never trimmed.
    catalogProducts: record.catalogProducts ?? record.totalProducts,
    processedProducts: record.processedProducts,
    diagnostics: record.diagnostics,
    results,
    error: record.error,
    unlocked: record.unlocked,
    roundPrices: record.roundPrices ?? false,
  };
}

export function productInput(catalog: ShopifyCsvCatalog, productIndex: number) {
  const product = catalog.products[productIndex];
  const row = catalog.rows[product.rowIndexes[0]] ?? [];
  const value = (name: string) => row[catalog.headers.indexOf(name)]?.trim() ?? "";
  return {
    title: value("Title") || product.handle,
    descriptionHtml: value("Body (HTML)"),
    vendor: value("Vendor"),
    productType: value("Type"),
    tags: value("Tags").split(",").map((tag) => tag.trim()).filter(Boolean).slice(0, 50),
  };
}

export function beforeFields(catalog: ShopifyCsvCatalog, productIndex: number): OptimizedFields {
  const input = productInput(catalog, productIndex);
  const row = catalog.rows[catalog.products[productIndex].rowIndexes[0]] ?? [];
  const value = (name: string) => row[catalog.headers.indexOf(name)]?.trim() ?? "";
  return {
    title: input.title,
    descriptionHtml: input.descriptionHtml,
    seoTitle: value("SEO Title"),
    seoDescription: value("SEO Description"),
  };
}

export function countFixes(before: OptimizedFields, after: OptimizedFields) {
  return (Object.keys(before) as Array<keyof OptimizedFields>).filter(
    (key) => before[key] !== after[key],
  ).length;
}

/**
 * Rebuild the cleaned CSV from the stored source plus collected results.
 * `limit` trims the output to the first `limit` products (sample runs), so a
 * sample download only contains — and only changes — those products.
 */
export async function finishJob(id: string, record: OptimizerJobRecord, limit?: number) {
  if (!record.sourcePath) throw new Error("Source catalog is missing.");
  const source = await readCsv(record.sourcePath);
  const fullCatalog = parseShopifyCsv(source);
  const catalog =
    limit !== undefined && limit < fullCatalog.products.length
      ? parseShopifyCsv(sliceShopifyCsv(fullCatalog, limit))
      : fullCatalog;
  const results = await listJobResults(id);
  const optimizations: ProductOptimization[] = results
    .filter((result) => !result.error)
    .filter((result) => result.index < catalog.products.length)
    .map((result) => ({ productIndex: result.index, after: result.after }));
  const validCategories = await getShopifyCategoryLeaves();
  const cleanedPath = optimizerPath(id, "cleaned");
  const cleaned = stripProductMetafieldColumns(
    serializeShopifyCsv(
      catalog,
      mergeShopifyEdits(
        buildDeterministicEdits(catalog, {
          validCategories: validCategories ?? undefined,
          roundPrices: record.roundPrices,
        }),
        buildAiEdits(catalog, optimizations),
      ),
    ),
  );
  await saveCsv(cleanedPath, cleaned);
  return cleanedPath;
}

export function hashEmail(email: string) {
  return crypto.createHash("sha256").update(email.toLowerCase()).digest("hex").slice(0, 24);
}

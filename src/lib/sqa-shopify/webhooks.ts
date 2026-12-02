import "server-only";
import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { deleteShopArtifacts } from "./artifacts";
import { refreshBilling } from "./billing";
import { shopifyConfig } from "./config";
import { shopDomain, SqaError, verifyWebhookHmac } from "./security";
import { sqaTenants } from "./server";
import type { ShopifyTenant } from "./types";

const TOPICS = new Set(["app/uninstalled", "app_subscriptions/update", "customers/data_request", "customers/redact", "shop/redact"]);

export async function processWebhook(request: NextRequest) {
  if (Number(request.headers.get("content-length") ?? 0) > 1_048_576) throw new SqaError(413, "Webhook exceeds payload limit.");
  const bytes = Buffer.from(await request.arrayBuffer());
  if (bytes.length > 1_048_576) throw new SqaError(413, "Webhook exceeds payload limit.");
  if (!verifyWebhookHmac(bytes, request.headers.get("x-shopify-hmac-sha256") ?? "", shopifyConfig().apiSecret)) throw new SqaError(401, "Invalid webhook signature.");
  const topic = request.headers.get("x-shopify-topic") ?? "";
  if (!TOPICS.has(topic)) throw new SqaError(400, "Unsupported webhook topic.");
  const shop = shopDomain(request.headers.get("x-shopify-shop-domain"));
  let payload: Record<string, unknown>;
  try { payload = JSON.parse(bytes.toString("utf8")); } catch { throw new SqaError(400, "Webhook JSON is invalid."); }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new SqaError(400, "Webhook JSON must be an object.");
  const payloadShop = payload.shop_domain ?? payload.myshopify_domain;
  if (payloadShop !== undefined && shopDomain(payloadShop) !== shop) throw new SqaError(401, "Webhook shop does not match its payload.");
  const db = initFirebaseAdmin();
  // A signed payload replay is idempotent even if its unsigned delivery ID is changed.
  const digest = createHash("sha256").update(shop).update(topic).update(bytes).digest("hex");
  const eventRef = db.collection("sqa_webhook_events").doc(digest);
  const tenantRef = sqaTenants().doc(shop);
  // Shopify's event time; absent or unparsable (NaN) keeps the uninstall in force.
  const triggeredAtMs = Date.parse(request.headers.get("x-shopify-triggered-at") ?? "");
  const tenant = await db.runTransaction(async (transaction) => {
    const [event, snapshot] = await Promise.all([transaction.get(eventRef), transaction.get(tenantRef)]);
    if (event.data()?.complete) return null;
    const current = snapshot.data() as ShopifyTenant | undefined;
    // A late or retried uninstall from before the current token exchange belongs to an earlier installation: keep the reinstall.
    const staleUninstall = current?.installed && current.authorizedAtMs !== undefined && triggeredAtMs < current.authorizedAtMs;
    if ((topic === "app/uninstalled" && !staleUninstall) || (topic === "shop/redact" && current && !current.installed)) {
      if (current) {
        transaction.update(tenantRef, { installed: false, encryptedToken: "", activeScanId: null, subscriptionId: null,
          subscriptionStatus: null, billingPeriodEndMs: null, updatedAtMs: Date.now() });
        transaction.set(db.collection("sqa_purge_jobs").doc(createHash("sha256").update(`${shop}:${current.installationId}`).digest("hex")), {
          shop, installationId: current.installationId, notBeforeMs: Date.now() + 10 * 60_000, complete: false, createdAtMs: Date.now(),
        });
      }
    }
    transaction.set(eventRef, { shop, topic, complete: topic !== "app_subscriptions/update", expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60_000) });
    return current ?? null;
  });
  if (topic === "app_subscriptions/update" && tenant?.installed) {
    await refreshBilling(tenantRef, tenant);
    await eventRef.update({ complete: true });
  } else if (topic === "app_subscriptions/update") await eventRef.set({ complete: true }, { merge: true });
  // No customer, order, checkout or buyer PII is requested or stored; customer requests have no retained data.
  return { ok: true };
}

/** Durable erasure: failed Storage/Firestore deletion leaves the job retryable. */
export async function recoverShopifyPurges(limit = 1) {
  const db = initFirebaseAdmin();
  const jobs = await db.collection("sqa_purge_jobs").where("complete", "==", false).where("notBeforeMs", "<=", Date.now()).limit(Math.max(1, Math.min(limit, 10))).get();
  for (const job of jobs.docs) {
    const { shop, installationId } = job.data() as { shop: string; installationId: string };
    // One failing job stays incomplete for the next run; it must not block the rest of the batch.
    try {
      await deleteShopArtifacts(shop, installationId);
      const tenantRef = sqaTenants().doc(shop);
      for (const collection of ["scans", "findings", "billing_requests"]) {
        let remaining = true;
        while (remaining) {
          const docs = await tenantRef.collection(collection).where("installationId", "==", installationId).limit(200).get();
          if (docs.empty) break;
          const batch = db.batch();
          for (const doc of docs.docs) batch.delete(doc.ref);
          await batch.commit();
          remaining = docs.size === 200;
        }
      }
      await db.runTransaction(async (transaction) => {
        const tenant = (await transaction.get(tenantRef)).data() as ShopifyTenant | undefined;
        if (tenant && !tenant.installed && tenant.installationId === installationId) transaction.delete(tenantRef);
        transaction.update(job.ref, { complete: true, finishedAtMs: Date.now() });
      });
    } catch (error) {
      console.error("SQA Shopify purge job failed", job.id, error instanceof Error ? error.name : "Unknown error");
    }
  }
  return jobs.size;
}

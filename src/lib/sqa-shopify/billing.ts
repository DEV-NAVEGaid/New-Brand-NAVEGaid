import "server-only";
import type { DocumentReference } from "firebase-admin/firestore";
import { adminQuery } from "./admin";
import { shopifyConfig } from "./config";
import { SqaError } from "./security";
import type { ShopifyTenant, SqaPlan } from "./types";

interface Subscription { id: string; status: string; currentPeriodEnd: string | null }

export async function refreshBilling(ref: DocumentReference, tenant: ShopifyTenant): Promise<ShopifyTenant> {
  const data = await adminQuery<{ currentAppInstallation: { activeSubscriptions: Subscription[] } }>(tenant,
    "query SqaBilling { currentAppInstallation { activeSubscriptions { id status currentPeriodEnd } } }");
  const requests = await ref.collection("billing_requests").get();
  const known = new Map(requests.docs.filter((doc) => doc.data().installationId === tenant.installationId).map((doc) => [doc.id, doc.data().plan as SqaPlan]));
  const subscription = data.currentAppInstallation.activeSubscriptions.find((item) => item.status === "ACTIVE" && known.has(item.id.split("/").pop()!));
  const update = subscription ? { plan: known.get(subscription.id.split("/").pop()!)!, subscriptionId: subscription.id,
    subscriptionStatus: subscription.status, billingPeriodEndMs: subscription.currentPeriodEnd ? Date.parse(subscription.currentPeriodEnd) : null } :
    { plan: "free" as const, subscriptionId: null, subscriptionStatus: null, billingPeriodEndMs: null };
  // The embedded UI polls this during scans; an unchanged entitlement must not spend a daily Firestore write.
  if ((["plan", "subscriptionId", "subscriptionStatus", "billingPeriodEndMs"] as const).every((key) => tenant[key] === update[key])) return tenant;
  await ref.firestore.runTransaction(async (transaction) => {
    const current = (await transaction.get(ref)).data() as ShopifyTenant | undefined;
    if (!current?.installed || current.installationId !== tenant.installationId) throw new SqaError(401, "Shop installation has changed.");
    transaction.update(ref, { ...update, updatedAtMs: Date.now() });
  });
  return { ...tenant, ...update };
}

export async function createSubscription(ref: DocumentReference, tenant: ShopifyTenant, plan: unknown) {
  if (plan !== "starter" && plan !== "professional") throw new SqaError(400, "Select Starter or Professional.");
  const visualLimit = Number(process.env[plan === "starter" ? "SQA_STARTER_VISUAL_LIMIT" : "SQA_PROFESSIONAL_VISUAL_LIMIT"]);
  if (!Number.isSafeInteger(visualLimit) || visualLimit < 1) throw new SqaError(503, "Paid visual quotas have not been configured. No subscription was created.");
  const amountText = process.env[plan === "starter" ? "SQA_STARTER_PRICE_USD" : "SQA_PROFESSIONAL_PRICE_USD"];
  if (!amountText || !/^\d+(\.\d{1,2})?$/.test(amountText) || Number(amountText) <= 0) {
    throw new SqaError(503, "Paid plan pricing has not been configured. No subscription was created.");
  }
  const config = shopifyConfig();
  const data = await adminQuery<{ appSubscriptionCreate: { appSubscription: { id: string } | null; confirmationUrl: string | null;
    userErrors: { message: string; field: string[] | null }[] } }>(tenant,
    "mutation SqaSubscribe($name: String!, $returnUrl: URL!, $lineItems: [AppSubscriptionLineItemInput!]!, $test: Boolean!) { appSubscriptionCreate(name: $name, returnUrl: $returnUrl, lineItems: $lineItems, test: $test) { appSubscription { id } confirmationUrl userErrors { field message } } }", {
      name: `SQA / Shopify QA Scanner — ${plan === "starter" ? "Starter" : "Professional"}`,
      // Shopify sends the merchant back into the embedded app inside their admin.
      returnUrl: `https://${tenant.shop}/admin/apps/${config.apiKey}`,
      lineItems: [{ plan: { appRecurringPricingDetails: { price: { amount: Number(amountText), currencyCode: "USD" }, interval: "EVERY_30_DAYS" } } }],
      test: process.env.SQA_SHOPIFY_BILLING_TEST === "true",
    });
  const result = data.appSubscriptionCreate;
  if (result.userErrors.length || !result.appSubscription || !result.confirmationUrl) throw new SqaError(422, "Shopify could not create this subscription.");
  await ref.collection("billing_requests").doc(result.appSubscription.id.split("/").pop()!).set({ plan, subscriptionId: result.appSubscription.id, createdAtMs: Date.now(), installationId: tenant.installationId });
  return { confirmationUrl: result.confirmationUrl, subscriptionId: result.appSubscription.id };
}

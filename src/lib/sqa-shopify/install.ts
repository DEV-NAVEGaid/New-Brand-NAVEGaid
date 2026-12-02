import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { shopifyConfig } from "./config";
import { decryptToken, encryptToken, shopDomain, SqaError, verifiedQueryShop } from "./security";
import { sqaTenants } from "./server";
import type { ShopifyTenant } from "./types";

export const OAUTH_COOKIE = "sqa_oauth_state";
export const OAUTH_MAX_AGE = 600;

/** Shopify-signed install launch only: an unsigned request must not cost a Firestore write. */
export async function installUrl(params: URLSearchParams) {
  const config = shopifyConfig();
  const shop = verifiedQueryShop(params, config.apiSecret);
  const state = randomBytes(32).toString("hex");
  const digest = createHash("sha256").update(state).digest("hex");
  await initFirebaseAdmin().collection("sqa_oauth_states").doc(digest).create({ shop, expiresAt: new Date(Date.now() + OAUTH_MAX_AGE * 1000) });
  const url = new URL(`https://${shop}/admin/oauth/authorize`);
  url.search = new URLSearchParams({ client_id: config.apiKey, scope: config.scopes.join(","),
    redirect_uri: config.appUrl + "/api/sqa/shopify/callback", state }).toString();
  return { url: url.toString(), state };
}

export async function consumeOAuthState(state: string, cookie: string, shop: string) {
  if (!/^[a-f0-9]{64}$/.test(state) || state !== cookie) throw new SqaError(401, "OAuth state verification failed. Restart installation.");
  const ref = initFirebaseAdmin().collection("sqa_oauth_states").doc(createHash("sha256").update(state).digest("hex"));
  await ref.firestore.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    const record = snapshot.data();
    if (!record || record.shop !== shop || record.expiresAt.toMillis() <= Date.now()) throw new SqaError(401, "OAuth state has expired or was already used.");
    transaction.delete(ref);
  });
}

export async function exchangeAuthorizationCode(shop: string, code: string) {
  const config = shopifyConfig();
  if (!code || code.length > 1024) throw new SqaError(400, "An authorization code is required.");
  return exchangeToken(shop, new URLSearchParams({ client_id: config.apiKey, client_secret: config.apiSecret, code, expiring: "0" }));
}

export async function exchangeEmbeddedToken(shop: string, idToken: string) {
  const config = shopifyConfig();
  return exchangeToken(shop, new URLSearchParams({ client_id: config.apiKey, client_secret: config.apiSecret,
    grant_type: "urn:ietf:params:oauth:grant-type:token-exchange", subject_token: idToken,
    subject_token_type: "urn:ietf:params:oauth:token-type:id_token", requested_token_type: "urn:shopify:params:oauth:token-type:offline-access-token", expiring: "0" }));
}

/** Unreadable stored tokens compare unequal so the fresh token is written. */
function storedToken(tenant: ShopifyTenant, key: string): string | null {
  try { return decryptToken(tenant.encryptedToken, tenant.shop, key); } catch { return null; }
}

async function exchangeToken(shop: string, body: URLSearchParams): Promise<string> {
  const config = shopifyConfig();
  // Taken before Shopify issues the token, so any uninstall triggered after it is never mistaken for a stale one.
  const authorizedAtMs = Date.now();
  const response = await fetch(`https://${shopDomain(shop)}/admin/oauth/access_token`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body, signal: AbortSignal.timeout(25_000), redirect: "error", cache: "no-store",
  });
  if (!response.ok) throw new SqaError(response.status === 429 ? 429 : 401, "Shopify authorization failed. Restart installation.");
  const result = await response.json() as { access_token?: string; scope?: string; expires_in?: number };
  if (!result.access_token || typeof result.scope !== "string") throw new SqaError(502, "Shopify returned an incomplete authorization response.");
  const scopes = result.scope.split(",");
  if (config.scopes.some((scope) => !scopes.includes(scope) && !scopes.includes(scope.replace(/^read_/, "write_")))) {
    throw new SqaError(403, "Required read-only catalogue and theme permissions were not granted.");
  }
  const ref = sqaTenants().doc(shop);
  await ref.firestore.runTransaction(async (transaction) => {
    const previous = (await transaction.get(ref)).data() as ShopifyTenant | undefined;
    // Every app load re-exchanges; an unchanged installation must not spend a daily Firestore write.
    if (previous?.installed && previous.scopes.join() === scopes.join() && storedToken(previous, config.encryptionKey) === result.access_token) return;
    const now = Date.now();
    // Repeat embedded token exchange does not reset quotas or disconnect an active scan.
    const tenant: ShopifyTenant = {
      shop, installed: true, installationId: previous?.installed ? previous.installationId : randomUUID(),
      installedAtMs: previous?.installed ? previous.installedAtMs : now,
      encryptedToken: encryptToken(result.access_token!, shop, config.encryptionKey), scopes, authorizedAtMs,
      tokenExpiresAtMs: result.expires_in ? now + result.expires_in * 1000 : null,
      plan: previous?.installed ? previous.plan : "free", subscriptionId: previous?.installed ? previous.subscriptionId : null,
      subscriptionStatus: previous?.installed ? previous.subscriptionStatus : null,
      billingPeriodEndMs: previous?.installed ? previous.billingPeriodEndMs : null,
      usageMonth: previous?.usageMonth ?? new Date(now).toISOString().slice(0, 7), scansUsed: previous?.scansUsed ?? 0,
      visualUsed: previous?.visualUsed ?? 0, activeScanId: previous?.installed ? previous.activeScanId : null, updatedAtMs: now,
    };
    transaction.set(ref, tenant);
  });
  return shop;
}

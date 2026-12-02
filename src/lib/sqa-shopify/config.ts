import { SqaError } from "./security";

export function shopifyConfig() {
  const apiKey = process.env.SQA_SHOPIFY_API_KEY;
  const apiSecret = process.env.SQA_SHOPIFY_API_SECRET;
  const encryptionKey = process.env.SQA_ENCRYPTION_KEY;
  const appUrl = process.env.SQA_SHOPIFY_APP_URL;
  if (!apiKey || !apiSecret || !encryptionKey || !appUrl || !/^[a-f0-9]{64}$/i.test(encryptionKey)) {
    throw new SqaError(503, "Shopify Quality Assurance is not configured.");
  }
  const url = new URL(appUrl);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || url.pathname !== "/") {
    throw new SqaError(503, "SQA_SHOPIFY_APP_URL must be an HTTPS origin.");
  }
  return { apiKey, apiSecret, encryptionKey, appUrl: url.origin, apiVersion: "2026-10", scopes: ["read_products", "read_themes"] };
}

import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export class SqaError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "SqaError";
  }
}

export function shopDomain(value: unknown): string {
  if (typeof value !== "string" || !/^[a-z0-9][a-z0-9-]{0,62}\.myshopify\.com$/i.test(value)) {
    throw new SqaError(400, "A valid myshopify.com shop domain is required.");
  }
  return value.toLowerCase();
}

function equalBytes(actual: Buffer, expected: Buffer): boolean {
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function verifyOAuthHmac(params: URLSearchParams, secret: string): boolean {
  const signature = params.get("hmac");
  if (!signature || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const entries = [...params.entries()].filter(([key]) => key !== "hmac");
  if (new Set([...params.keys()]).size !== [...params.keys()].length) return false;
  entries.sort(([left], [right]) => left.localeCompare(right, "en"));
  const message = entries.map(([key, value]) => `${key}=${value}`).join("&");
  return equalBytes(Buffer.from(signature, "hex"), createHmac("sha256", secret).update(message).digest());
}

/** Shopify-signed query (install launch or OAuth callback) with a ten-minute timestamp; returns its shop. */
export function verifiedQueryShop(params: URLSearchParams, secret: string, nowMs = Date.now()): string {
  if (!verifyOAuthHmac(params, secret)) throw new SqaError(401, "Shopify signature verification failed.");
  const timestamp = Number(params.get("timestamp"));
  if (!Number.isSafeInteger(timestamp) || Math.abs(nowMs / 1000 - timestamp) > 600) throw new SqaError(401, "Shopify request has expired.");
  return shopDomain(params.get("shop"));
}

export function verifyWebhookHmac(body: Buffer, signature: string, secret: string): boolean {
  if (!/^[A-Za-z0-9+/]{43}=$/.test(signature)) return false;
  return equalBytes(Buffer.from(signature, "base64"), createHmac("sha256", secret).update(body).digest());
}

function encryptionKey(value: string): Buffer {
  if (!/^[a-f0-9]{64}$/i.test(value)) throw new SqaError(503, "SQA token encryption is not configured.");
  return Buffer.from(value, "hex");
}

export function encryptToken(token: string, shop: string, key: string): string {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(key), nonce);
  cipher.setAAD(Buffer.from(shopDomain(shop)));
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return ["v1", nonce.toString("base64url"), cipher.getAuthTag().toString("base64url"), ciphertext.toString("base64url")].join(".");
}

export function decryptToken(value: string, shop: string, key: string): string {
  const [version, nonce, tag, ciphertext, extra] = value.split(".");
  if (version !== "v1" || !nonce || !tag || !ciphertext || extra) throw new SqaError(401, "Shop authorization must be renewed.");
  try {
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(key), Buffer.from(nonce, "base64url"));
    decipher.setAAD(Buffer.from(shopDomain(shop)));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64url")), decipher.final()]).toString("utf8");
  } catch (error) {
    if (error instanceof SqaError) throw error;
    throw new SqaError(401, "Shop authorization must be renewed.");
  }
}

export interface ShopifyClaims {
  shop: string;
  subject: string;
  expiresAt: number;
}

export function verifySessionToken(token: string, apiKey: string, secret: string, nowMs = Date.now()): ShopifyClaims {
  try {
    if (token.length > 8192) throw new Error("Too long");
    const segments = token.split(".");
    if (segments.length !== 3 || segments.some((segment) => !/^[A-Za-z0-9_-]+$/.test(segment))) throw new Error("Invalid JWT");
    const [header, payload, signature] = segments;
    const metadata = JSON.parse(Buffer.from(header, "base64url").toString("utf8"));
    if (metadata.alg !== "HS256" || (metadata.typ && metadata.typ !== "JWT")) throw new Error("Invalid algorithm");
    const expected = createHmac("sha256", secret).update(`${header}.${payload}`).digest();
    if (!equalBytes(Buffer.from(signature, "base64url"), expected)) throw new Error("Invalid signature");
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    const now = Math.floor(nowMs / 1000);
    if (claims.aud !== apiKey || !Number.isInteger(claims.exp) || claims.exp <= now ||
        !Number.isInteger(claims.nbf) || claims.nbf > now || !Number.isInteger(claims.iat) ||
        claims.iat > now || claims.iat > claims.exp || typeof claims.sub !== "string" || !claims.sub) throw new Error("Invalid claims");
    const destination = new URL(claims.dest);
    const issuer = new URL(claims.iss);
    const shop = shopDomain(destination.hostname);
    if (destination.origin !== `https://${shop}` || destination.username || destination.password || !["", "/"].includes(destination.pathname) ||
        destination.search || destination.hash || issuer.origin !== destination.origin ||
        issuer.pathname !== "/admin" || issuer.search || issuer.hash || issuer.username || issuer.password) throw new Error("Invalid shop");
    return { shop, subject: claims.sub, expiresAt: claims.exp };
  } catch {
    throw new SqaError(401, "A valid Shopify session token is required.");
  }
}

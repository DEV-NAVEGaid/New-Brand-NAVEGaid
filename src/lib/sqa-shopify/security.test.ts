import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { decryptToken, encryptToken, shopDomain, verifiedQueryShop, verifyOAuthHmac, verifySessionToken, verifyWebhookHmac } from "./security";

const secret = "app-secret";
const key = "a".repeat(64);
const shop = "merchant.myshopify.com";
const now = 1_800_000_000;
function jwt(overrides: Record<string, unknown> = {}, algorithm = "HS256") {
  const header = Buffer.from(JSON.stringify({ alg: algorithm, typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ aud: "app-key", dest: `https://${shop}`, iss: `https://${shop}/admin`, sub: "123", iat: now - 1, nbf: now - 1, exp: now + 60, ...overrides })).toString("base64url");
  return `${header}.${payload}.${createHmac("sha256", secret).update(`${header}.${payload}`).digest("base64url")}`;
}
describe("Shopify authorization boundaries", () => {
  it("binds encrypted offline tokens to their tenant and rejects tampering", () => {
    const encrypted = encryptToken("offline-token", shop, key);
    expect(encrypted).not.toContain("offline-token");
    expect(decryptToken(encrypted, shop, key)).toBe("offline-token");
    expect(() => decryptToken(encrypted, "other.myshopify.com", key)).toThrow("renewed");
    const parts = encrypted.split(".");
    parts[3] = Buffer.from("tampered").toString("base64url");
    expect(() => decryptToken(parts.join("."), shop, key)).toThrow("renewed");
    expect(encryptToken("offline-token", shop, key)).not.toBe(encrypted);
  });
  it("accepts signed Shopify JWTs and rejects expiration, tenant mismatch and algorithms", () => {
    expect(verifySessionToken(jwt(), "app-key", secret, now * 1000)).toMatchObject({ shop, subject: "123" });
    for (const claims of [{ exp: now }, { nbf: now + 5 }, { aud: "other" }, { iss: "https://other.myshopify.com/admin" }, { dest: `https://user:pass@${shop}` }]) {
      expect(() => verifySessionToken(jwt(claims), "app-key", secret, now * 1000)).toThrow("valid Shopify session");
    }
    expect(() => verifySessionToken(jwt({}, "none"), "app-key", secret, now * 1000)).toThrow();
    expect(() => verifySessionToken(jwt(), "app-key", "wrong", now * 1000)).toThrow();
  });
  it("verifies raw webhook bytes rather than parsed/re-serialized JSON", () => {
    const body = Buffer.from('{ "shop_domain": "merchant.myshopify.com" }');
    const signature = createHmac("sha256", secret).update(body).digest("base64");
    expect(verifyWebhookHmac(body, signature, secret)).toBe(true);
    expect(verifyWebhookHmac(Buffer.from(JSON.stringify(JSON.parse(body.toString()))), signature, secret)).toBe(false);
    expect(verifyWebhookHmac(body, "", secret)).toBe(false);
  });
  it("rejects ambiguous OAuth parameters and arbitrary shop destinations", () => {
    const params = new URLSearchParams({ code: "abc", shop, state: "state", timestamp: "123" });
    params.set("hmac", createHmac("sha256", secret).update(`code=abc&shop=${shop}&state=state&timestamp=123`).digest("hex"));
    expect(verifyOAuthHmac(params, secret)).toBe(true);
    params.append("shop", "other.myshopify.com");
    expect(verifyOAuthHmac(params, secret)).toBe(false);
    for (const input of ["https://merchant.myshopify.com", "merchant.myshopify.com.evil.test", "127.0.0.1", "merchant.myshopify.com/path"]) expect(() => shopDomain(input)).toThrow();
  });
  it("admits only fresh Shopify-signed install launches", () => {
    const params = new URLSearchParams({ host: "aG9zdA", shop, timestamp: String(now) });
    expect(() => verifiedQueryShop(params, secret, now * 1000)).toThrow("signature");
    params.set("hmac", createHmac("sha256", secret).update(`host=aG9zdA&shop=${shop}&timestamp=${now}`).digest("hex"));
    expect(verifiedQueryShop(params, secret, now * 1000)).toBe(shop);
    expect(() => verifiedQueryShop(params, secret, (now + 601) * 1000)).toThrow("expired");
  });
});

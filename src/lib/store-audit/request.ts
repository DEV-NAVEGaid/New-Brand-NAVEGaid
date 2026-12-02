import { createHash } from "node:crypto";
import { isIP } from "node:net";

/** Only deployment-controlled proxy headers may distinguish admission buckets. */
export function auditIpHash(headers: Headers): string {
  const configured = process.env.STORE_AUDIT_TRUSTED_IP_HEADER?.trim().toLowerCase();
  const header = process.env.VERCEL === "1" ? "x-vercel-forwarded-for" : configured;
  const candidate = header && /^[a-z0-9-]+$/.test(header) ? headers.get(header)?.split(",")[0].trim() : undefined;
  const ip = candidate && isIP(candidate) ? candidate.toLowerCase() : "unknown-proxy";
  return createHash("sha256").update(ip).digest("hex");
}

/**
 * Target validation. Pure: it takes a URL string and a resolved address list and
 * decides whether the audit may touch it. Keeping this in the core means the CLI
 * and the web path enforce identical rules, and it is testable without any IO.
 */

export interface TargetRejection {
  readonly ok: false;
  readonly reason: string;
}

export interface TargetAcceptance {
  readonly ok: true;
  readonly url: URL;
  readonly origin: string;
}

export type TargetValidation = TargetAcceptance | TargetRejection;

const ALLOWED_PORTS: Record<string, true> = { "80": true, "443": true, "": true };

function isIpLiteral(hostname: string): boolean {
  const bare = hostname.startsWith("[") && hostname.endsWith("]") ? hostname.slice(1, -1) : hostname;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(bare)) return true;
  return /^[0-9a-f:]+$/i.test(bare) && bare.includes(":");
}

function isBlockedIpv4(address: string): string | null {
  const parts = address.split(".").map((part) => Number.parseInt(part, 10));
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return "not an IPv4 address";
  }
  const [a, b, c] = parts;

  if (a === 0) return "unspecified address (0.0.0.0/8)";
  if (a === 10) return "private network (10.0.0.0/8)";
  if (a === 127) return "loopback (127.0.0.0/8)";
  if (a === 169 && b === 254) return "link-local / cloud metadata (169.254.0.0/16)";
  if (a === 172 && b >= 16 && b <= 31) return "private network (172.16.0.0/12)";
  if (a === 192 && b === 168) return "private network (192.168.0.0/16)";
  if (a === 192 && b === 0 && c === 0) return "IETF protocol assignments (192.0.0.0/24)";
  if (a === 100 && b >= 64 && b <= 127) return "carrier-grade NAT (100.64.0.0/10)";
  if (a === 198 && (b === 18 || b === 19)) return "benchmarking range (198.18.0.0/15)";
  if (a >= 224) return "multicast or reserved (224.0.0.0/4 and above)";
  if (a === 192 && b === 88 && c === 99) return "6to4 relay anycast (192.88.99.0/24)";
  return null;
}

function isBlockedIpv6(address: string): string | null {
  const normalized = address.toLowerCase().split("%")[0];

  if (normalized === "::" || normalized === "::1") return "unspecified or loopback IPv6";
  if (/^f[cd][0-9a-f]{2}:/.test(normalized)) return "unique local address (fc00::/7)";
  if (/^fe[89ab][0-9a-f]:/.test(normalized)) return "link-local (fe80::/10)";
  if (/^ff[0-9a-f]{2}:/.test(normalized)) return "multicast (ff00::/8)";

  // Only global unicast is accepted. This also rejects mapped/compatible IPv4,
  // NAT64, transition tunnels, documentation and site-local ranges.
  if (!/^[23][0-9a-f]{3}:/.test(normalized)) return "non-global IPv6 address";
  if (/^(2001:(?:0*:|0*2:|0*db8:)|2002:)/.test(normalized)) return "reserved or transition IPv6 address";
  return null;
}

/** Returns a human-readable reason when the literal address must not be crawled. */
export function blockedAddressReason(address: string): string | null {
  if (address.includes(":") && !/^\d{1,3}(\.\d{1,3}){3}$/.test(address)) return isBlockedIpv6(address);
  return isBlockedIpv4(address);
}

/**
 * Structural validation only — no name resolution happens here. A caller that
 * has resolved addresses must additionally reject every one of them, because a
 * single public A record does not make a multi-record host safe (DNS rebinding).
 */
export function validateTarget(input: string): TargetValidation {
  const trimmed = input.trim();
  if (trimmed.length === 0) return { ok: false, reason: "empty target" };

  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return { ok: false, reason: "not a valid URL" };
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { ok: false, reason: `unsupported scheme: ${url.protocol}` };
  }
  if (url.username.length > 0 || url.password.length > 0) {
    return { ok: false, reason: "credentials in the URL are not accepted" };
  }
  if (ALLOWED_PORTS[url.port] !== true) {
    return { ok: false, reason: `unsupported port: ${url.port}` };
  }
  if (url.hostname.length === 0) return { ok: false, reason: "missing hostname" };
  if (url.hostname === "localhost" || url.hostname.endsWith(".localhost")) {
    return { ok: false, reason: "localhost targets are not crawlable" };
  }
  if (url.hostname.endsWith(".local") || url.hostname.endsWith(".internal")) {
    return { ok: false, reason: "internal hostnames are not crawlable" };
  }
  if (url.hostname.includes("_")) return { ok: false, reason: "invalid hostname" };

  if (isIpLiteral(url.hostname)) {
    const bare = url.hostname.startsWith("[") ? url.hostname.slice(1, -1) : url.hostname;
    const blocked = blockedAddressReason(bare);
    if (blocked) return { ok: false, reason: `blocked address: ${blocked}` };
  }

  url.hash = "";
  return { ok: true, url, origin: url.origin };
}

/**
 * Whether a discovered link stays inside the audited site. Redirect aliases are
 * not merged just because a page declares a canonical pointing elsewhere.
 */
export function isSameSite(origin: string, link: string): boolean {
  try {
    return new URL(link, origin).origin === origin;
  } catch {
    return false;
  }
}

/** Exclude known state-changing GET routes, including Shopify's .js variants. */
export function isReadOnlyAuditUrl(url: string): boolean {
  try {
    return !/\/(?:cart\/(?:add|change|clear|update)|account\/logout|logout)(?:[/.]|$)/i.test(new URL(url).pathname);
  } catch { return false; }
}

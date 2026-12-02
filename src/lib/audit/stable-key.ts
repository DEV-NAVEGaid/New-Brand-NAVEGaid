import { createHash } from "node:crypto";

/**
 * Stable finding identity.
 *
 * A finding key must survive a re-run so a later comparison can tell "still
 * broken" from "fixed" from "not retested". It therefore includes only things
 * that describe *what* is broken — never a run id, a timestamp, a batch index or
 * a generated class name.
 */

/** Query parameters that carry campaign state, not page identity. */
const VOLATILE_QUERY_PARAMS: Record<string, true> = {
  utm_source: true,
  utm_medium: true,
  utm_campaign: true,
  utm_term: true,
  utm_content: true,
  fbclid: true,
  gclid: true,
  gbraid: true,
  wbraid: true,
  msclkid: true,
  mc_cid: true,
  mc_eid: true,
  _ga: true,
  _gl: true,
  ref: true,
  referrer: true,
  aff: true,
  srsltid: true,
};

/**
 * Generated class-name shapes: CSS-module `_abc123`, styled-components `css-1a2b3c`,
 * Tailwind-emotion `css-1a2b3c`, and bare 6+ char hex/base32 tokens.
 */
const GENERATED_CLASS_PATTERN = /^(?:_[a-z0-9]{5,}|css-[a-z0-9]{5,}|sc-[a-zA-Z0-9]{5,}|[a-f0-9]{8,})$/;

/** Canonical page identity: origin + path, minus tracking params and fragments. */
export function canonicalPageIdentity(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return rawUrl.trim().toLowerCase();
  }

  parsed.hash = "";
  parsed.hostname = parsed.hostname.toLowerCase();
  parsed.protocol = parsed.protocol.toLowerCase();

  const kept: Array<[string, string]> = [];
  for (const [key, value] of parsed.searchParams) {
    if (VOLATILE_QUERY_PARAMS[key.toLowerCase()] !== true) kept.push([key, value]);
  }
  kept.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

  const path = parsed.pathname === "/" ? "" : parsed.pathname.replace(/\/+$/, "");
  const query = kept.length > 0 ? `?${kept.map(([k, v]) => `${k}=${v}`).join("&")}` : "";
  return `${parsed.protocol}//${parsed.host}${path}${query}`;
}

/**
 * Removes generated class tokens from a selector so the same element keeps the
 * same identity across deploys that rehash its CSS module.
 */
export function normalizeSelector(selector: string): string {
  return selector
    .trim()
    .split(/\s+/)
    .map((part) =>
      part
        .split(/(?=[.#\[])/)
        .map((token) => {
          if (token.startsWith(".") && GENERATED_CLASS_PATTERN.test(token.slice(1))) return "";
          return token;
        })
        .join(""),
    )
    .filter((part) => part.length > 0)
    .join(" ")
    .toLowerCase();
}

/**
 * Collapses a message into a signature so repeats group together: whitespace,
 * absolute timings, ids, hex addresses and quoted strings are all volatile.
 */
export function normalizeSignature(message: string): string {
  return message
    .replace(/\s+/g, " ")
    .replace(/https?:\/\/[^\s"']+/g, "<url>")
    .replace(/0x[0-9a-f]+/gi, "<hex>")
    .replace(/\b[0-9a-f]{16,}\b/gi, "<hash>")
    .replace(/\b\d+(\.\d+)?(ms|s|px|em|rem|%)?\b/gi, "<n>")
    .replace(/["'`][^"'`]{0,80}["'`]/g, "<str>")
    .trim()
    .toLowerCase();
}

export interface StableKeyParts {
  readonly checkId: string;
  /** Canonical page identity, or the resource URL for a link/asset finding. */
  readonly page: string;
  /** The inspected unit: a selector, a URL, a text signature. */
  readonly unit: string;
  readonly viewport?: string;
  readonly locale?: string;
  readonly variant?: string;
}

/** A short, collision-resistant key. Never contains the run id or a timestamp. */
export function stableKey(parts: StableKeyParts): string {
  const looksLikeSelector = /[>#.]/.test(parts.unit);
  const unit = looksLikeSelector
    ? normalizeSelector(parts.unit).replace(/:nth-child\(\d+\)/g, ":nth-child(n)")
    : parts.unit.trim().toLowerCase();

  const material = [
    parts.checkId,
    canonicalPageIdentity(parts.page),
    unit,
    parts.viewport ?? "",
    parts.locale ?? "",
    parts.variant ?? "",
  ].join("\u0000");

  return createHash("sha256").update(material).digest("hex").slice(0, 16);
}
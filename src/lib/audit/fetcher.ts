import { lookup } from "node:dns/promises";
import { request as requestHttp, type IncomingMessage } from "node:http";
import { request as requestHttps } from "node:https";
import { isIP } from "node:net";
import { createBrotliDecompress, createGunzip, createInflate } from "node:zlib";
import type { Readable } from "node:stream";
import type { FetchResponse, HttpFetcher } from "./types";
import { blockedAddressReason, validateTarget } from "./targets";

/** Production requests pin a validated public DNS answer to the connection. */
export interface NodeFetcherOptions {
  readonly userAgent: string;
  readonly timeoutMs?: number;
  readonly maxRedirects?: number;
  readonly minRequestIntervalMs?: number;
  readonly maxDurationMs?: number;
  readonly maxTotalBytes?: number;
  readonly headers?: Readonly<Record<string, string>>;
  /** Credentials are sent only to this explicit origin, never redirect hosts. */
  readonly authOrigin?: string;
  /** Test seams. Production uses DNS and native http/https with pinned lookup. */
  readonly resolve?: (hostname: string) => Promise<readonly string[]>;
  readonly fetchImpl?: typeof fetch;
}

export class BlockedTargetError extends Error {}

/**
 * Thrown (as a plain message, so it survives the runner's probe cache) when a
 * probe declines to queue behind a host's Retry-After.
 */
export const HOST_BACKOFF_MESSAGE = "host asked the scanner to back off";
/** A redirect hop robots.txt or the read-only scope excludes: the destination is skipped, not inconclusive. */
export const POLICY_BLOCKED_MESSAGE = "robots or scope policy blocked request";
/** 430 is Shopify's bot-protection answer; like 429 it means "slow down", not "broken". */
const BACKOFF_STATUSES: Record<number, true> = { 429: true, 430: true, 503: true };

const defaultResolve = async (hostname: string) =>
  (await lookup(hostname, { all: true, verbatim: true })).map((entry) => entry.address);

export function createNodeFetcher(options: NodeFetcherOptions): HttpFetcher {
  const timeoutMs = options.timeoutMs ?? 15_000;
  const maxRedirects = options.maxRedirects ?? 5;
  const resolve = options.resolve ?? defaultResolve;
  const deadline = Date.now() + (options.maxDurationMs ?? 240_000);
  const byteLimit = options.maxTotalBytes ?? 32 * 1024 * 1024;
  const nextRequests = new Map<string, number>();
  const backoffUntil = new Map<string, number>();
  let totalBytes = 0;

  const remainingTime = () => {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Error("audit request deadline reached");
    return Math.min(timeoutMs, remaining);
  };

  const waitForHost = async (hostname: string, waitForBackoff: boolean) => {
    remainingTime();
    if (!waitForBackoff && (backoffUntil.get(hostname) ?? 0) > Date.now()) throw new Error(HOST_BACKOFF_MESSAGE);
    const slot = Math.max(Date.now(), nextRequests.get(hostname) ?? 0, backoffUntil.get(hostname) ?? 0);
    nextRequests.set(hostname, slot + (options.minRequestIntervalMs ?? 200));
    if (slot >= deadline) throw new Error("domain backoff exceeds audit deadline");
    const delay = slot - Date.now();
    if (delay > 0) await new Promise<void>((done) => setTimeout(done, delay));
    const backoff = (backoffUntil.get(hostname) ?? 0) - Date.now();
    if (backoff > 0) {
      if (!waitForBackoff) throw new Error(HOST_BACKOFF_MESSAGE);
      if (Date.now() + backoff >= deadline) throw new Error("domain backoff exceeds audit deadline");
      await new Promise<void>((done) => setTimeout(done, backoff));
    }
  };

  const publicAddress = async (url: URL): Promise<string> => {
    const hostname = url.hostname.replace(/^\[|\]$/g, "");
    let timer: ReturnType<typeof setTimeout> | undefined;
    let addresses: readonly string[];
    try {
      addresses = isIP(hostname) ? [hostname] : await Promise.race([
        resolve(hostname),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("DNS lookup timed out")), remainingTime());
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
    if (addresses.length === 0) throw new BlockedTargetError(`${hostname} did not resolve`);
    for (const address of addresses) {
      const blocked = blockedAddressReason(address);
      if (blocked) throw new BlockedTargetError(`${hostname} resolves to a blocked address: ${blocked}`);
    }
    return addresses[0];
  };

  const requestHeaders = (url: URL) => ({
    ...(options.authOrigin === url.origin ? options.headers : {}),
    "user-agent": options.userAgent,
    accept: "text/html,application/xhtml+xml,*/*;q=0.8",
    "accept-encoding": "identity",
  });
  const nativeRequest = (url: URL, method: "GET" | "HEAD", address: string): Promise<IncomingMessage> =>
    new Promise((done, reject) => {
      const request = (url.protocol === "https:" ? requestHttps : requestHttp)(url, {
        method,
        agent: false,
        signal: AbortSignal.timeout(remainingTime()),
        headers: requestHeaders(url),
        // Node 20+ connects with autoSelectFamily and calls lookup with { all: true }, which needs an array.
        lookup: (_hostname, lookupOptions, callback) => {
          const family = isIP(address);
          if (lookupOptions.all) callback(null, [{ address, family }]);
          else callback(null, address, family);
        },
      }, done);
      request.on("error", reject);
      request.end();
    });

  async function request(url: string, method: "GET" | "HEAD", isAllowed?: (url: string) => boolean | Promise<boolean>, waitForBackoff = true) {
    const chain: string[] = [];
    let current = url;
    for (let hop = 0; hop <= maxRedirects; hop += 1) {
      const validation = validateTarget(current);
      if (!validation.ok) throw new BlockedTargetError(validation.reason);
      const parsed = validation.url;
      if (isAllowed && !(await isAllowed(parsed.toString()))) throw new BlockedTargetError(POLICY_BLOCKED_MESSAGE);
      await waitForHost(parsed.hostname, waitForBackoff);
      const address = await publicAddress(parsed);
      let status: number;
      let headers: Record<string, string>;
      let body: Readable | ReadableStream<Uint8Array> | null;
      let cancel: () => Promise<void>;
      if (options.fetchImpl) {
        const response = await options.fetchImpl(parsed.toString(), {
          method, redirect: "manual", headers: requestHeaders(parsed), signal: AbortSignal.timeout(remainingTime()),
        });
        status = response.status;
        headers = Object.fromEntries(response.headers.entries());
        body = response.body;
        cancel = async () => { await response.body?.cancel(); };
      } else {
        const response = await nativeRequest(parsed, method, address);
        status = response.statusCode ?? 0;
        headers = Object.fromEntries(Object.entries(response.headers).map(([key, value]) => [key, Array.isArray(value) ? value.join(", ") : value ?? ""]));
        body = response;
        cancel = async () => { response.destroy(); };
      }
      if (BACKOFF_STATUSES[status] === true) {
        const value = headers["retry-after"];
        const retryMs = value && /^\d+$/.test(value) ? Number(value) * 1000 : value ? Date.parse(value) - Date.now() : 1000;
        backoffUntil.set(parsed.hostname, Date.now() + Math.max(0, retryMs || 1000));
      }
      const location = headers.location;
      if (status >= 300 && status < 400 && location) {
        await cancel();
        chain.push(parsed.toString());
        current = new URL(location, parsed).toString();
        continue;
      }
      return { status, headers, body, cancel, finalUrl: parsed.toString(), chain };
    }
    throw new Error(`more than ${maxRedirects} redirects`);
  }

  return {
    async fetchText(url, fetchOptions): Promise<FetchResponse> {
      const result = await request(url, "GET", fetchOptions?.isAllowed);
      const maxBytes = Math.min(fetchOptions?.maxBytes ?? 512 * 1024, byteLimit - totalBytes);
      if (maxBytes <= 0) { await result.cancel(); throw new Error("total download budget reached"); }
      const chunks: Buffer[] = [];
      let bytes = 0;
      let stream = result.body;
      let closeDecoder: (() => void) | undefined;
      // Native HTTP does not decompress implicitly. Count and bound both wire
      // bytes and decoded bytes, including gzip sitemap decompression bombs.
      if (stream && !options.fetchImpl) {
        const source = stream as Readable;
        const encoding = result.headers["content-encoding"]?.toLowerCase();
        const decoder = encoding === "gzip" || (!encoding && new URL(result.finalUrl).pathname.endsWith(".gz"))
          ? createGunzip() : encoding === "br" ? createBrotliDecompress() : encoding === "deflate" ? createInflate() : null;
        if (decoder) {
          let wireBytes = 0;
          const countWireBytes = (chunk: Buffer) => {
            wireBytes += chunk.length;
            if (wireBytes > maxBytes) { source.destroy(new Error("compressed response exceeded byte budget")); }
          };
          const forwardError = (error: Error) => decoder.destroy(error);
          source.on("data", countWireBytes);
          source.on("error", forwardError);
          stream = source.pipe(decoder);
          closeDecoder = () => {
            source.unpipe(decoder);
            source.removeListener("data", countWireBytes);
            source.removeListener("error", forwardError);
            decoder.destroy();
          };
        }
      }
      try {
        if (stream) {
          for await (const chunk of stream as AsyncIterable<Uint8Array>) {
            bytes += chunk.byteLength;
            totalBytes += chunk.byteLength;
            if (bytes > maxBytes || totalBytes > byteLimit) throw new Error("response exceeded byte budget; incomplete HTML was not evaluated");
            chunks.push(Buffer.from(chunk));
          }
        }
      } finally {
        closeDecoder?.();
        await result.cancel();
      }
      return { url: result.finalUrl, status: result.status, headers: result.headers, body: Buffer.concat(chunks).toString("utf8"), bytes, redirectChain: result.chain };
    },
    async probe(url, method, probeOptions) {
      const waitForBackoff = probeOptions?.waitForBackoff ?? true;
      let result = await request(url, method, probeOptions?.isAllowed, waitForBackoff);
      if (method === "HEAD" && (result.status === 405 || result.status === 501)) {
        await result.cancel();
        result = await request(url, "GET", probeOptions?.isAllowed, waitForBackoff);
      }
      await result.cancel();
      return { status: result.status, redirectChain: result.chain, contentType: result.headers["content-type"], finalUrl: result.finalUrl };
    },
  };
}

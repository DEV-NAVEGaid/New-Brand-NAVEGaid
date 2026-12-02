import { lookup } from "node:dns/promises";
import { createServer, request, type OutgoingHttpHeaders, type Server } from "node:http";
import { connect, isIP, type Socket } from "node:net";
import { blockedAddressReason, validateTarget } from "../audit/targets";

export async function resolvePublicAddress(hostname: string, resolve = async (host: string): Promise<readonly string[]> =>
  (await lookup(host, { all: true, verbatim: true })).map((entry) => entry.address)): Promise<string> {
  const host = hostname.replace(/^\[|\]$/g, "");
  let timer: ReturnType<typeof setTimeout> | undefined;
  let addresses: readonly string[];
  try {
    addresses = isIP(host) ? [host] : await Promise.race([
      resolve(host),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("Browser DNS lookup timed out")), 5_000); }),
    ]);
  } finally { if (timer) clearTimeout(timer); }
  if (!addresses.length || addresses.some((address) => !isIP(address) || blockedAddressReason(address))) {
    throw new Error("Browser destination does not resolve exclusively to public addresses");
  }
  return addresses[0];
}

/** Every browser TCP connection terminates here; DNS is validated and pinned. */
export async function createBrowserProxy(options: { maxBytes?: number; timeoutMs?: number; maxConnections?: number } = {}): Promise<{ url: string; readonly blockedRequests: number; close(): Promise<void> }> {
  const sockets = new Set<Socket>();
  const timeoutMs = options.timeoutMs ?? 20_000;
  const maxBytes = options.maxBytes ?? 64 * 1024 * 1024;
  let bytes = 0;
  let closed = false;
  let blockedRequests = 0;
  const track = (socket: Socket) => {
    if (closed || sockets.size >= (options.maxConnections ?? 48)) { blockedRequests++; socket.destroy(); return; }
    sockets.add(socket);
    socket.setTimeout(timeoutMs, () => socket.destroy());
    socket.on("error", () => socket.destroy());
    socket.on("close", () => sockets.delete(socket));
    socket.on("data", (chunk: Buffer) => {
      bytes += chunk.length;
      if (bytes > maxBytes) { blockedRequests++; for (const active of sockets) active.destroy(); }
    });
  };
  const server: Server = createServer(async (incoming, outgoing) => {
    try {
      if (closed || bytes >= maxBytes || !["GET", "HEAD"].includes(incoming.method ?? "")) throw new Error("Blocked proxy request");
      const target = validateTarget(incoming.url ?? "");
      if (!target.ok || target.url.protocol !== "http:") throw new Error("Invalid proxy destination");
      const address = await resolvePublicAddress(target.url.hostname);
      if (closed) throw new Error("Proxy closed");
      const headers: OutgoingHttpHeaders = { ...incoming.headers, host: target.url.host };
      delete headers["proxy-authorization"];
      delete headers["proxy-connection"];
      const upstream = request(target.url, {
        method: incoming.method, headers, agent: false, timeout: timeoutMs,
        lookup: (_host, _lookupOptions, callback) => callback(null, address, isIP(address)),
      }, (response) => {
        outgoing.writeHead(response.statusCode ?? 502, response.headers);
        response.pipe(outgoing);
      });
      upstream.on("socket", track);
      upstream.on("timeout", () => upstream.destroy());
      upstream.on("error", () => { if (!outgoing.headersSent) outgoing.writeHead(502); outgoing.end(); });
      outgoing.on("close", () => upstream.destroy());
      upstream.end();
    } catch { blockedRequests++; if (!outgoing.destroyed) { outgoing.writeHead(403); outgoing.end(); } }
  });
  server.on("connection", track);
  server.on("connect", async (incoming, client, head) => {
    try {
      if (closed || bytes >= maxBytes) throw new Error("Proxy budget exceeded");
      const target = validateTarget(`https://${incoming.url ?? ""}/`);
      if (!target.ok || target.url.port) throw new Error("Invalid tunnel destination");
      const address = await resolvePublicAddress(target.url.hostname);
      if (closed) throw new Error("Proxy closed");
      const upstream = connect({ host: address, port: 443 });
      track(upstream);
      upstream.once("connect", () => {
        if (client.destroyed) { upstream.destroy(); return; }
        client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
        if (head.length) upstream.write(head);
        client.pipe(upstream).pipe(client);
      });
      client.on("close", () => upstream.destroy());
      upstream.on("close", () => client.destroy());
    } catch { blockedRequests++; client.end("HTTP/1.1 403 Forbidden\r\n\r\n"); }
  });
  await new Promise<void>((done, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => { server.removeListener("error", reject); done(); });
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Proxy did not bind a TCP port");
  return {
    url: `http://127.0.0.1:${address.port}`,
    get blockedRequests() { return blockedRequests; },
    async close() {
      closed = true;
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((done, reject) => server.close((error) => error ? reject(error) : done()));
    },
  };
}

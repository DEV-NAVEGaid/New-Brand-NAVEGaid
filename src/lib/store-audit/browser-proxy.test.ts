import { request } from "node:http";
import { connect } from "node:net";
import { describe, expect, it } from "vitest";
import { createBrowserProxy, resolvePublicAddress } from "./browser-proxy";

describe("browser outbound proxy", () => {
  it("rejects rebinding answers, mapped IPv6, metadata and internal hosts", async () => {
    for (const addresses of [["93.184.216.34", "127.0.0.1"], ["169.254.169.254"], ["10.1.1.1"], ["::ffff:127.0.0.1"], []]) {
      await expect(resolvePublicAddress("shop.example", async () => addresses)).rejects.toThrow("public addresses");
    }
    await expect(resolvePublicAddress("shop.example", async () => ["93.184.216.34"])).resolves.toBe("93.184.216.34");
  });

  it("rejects private HTTP and non-read-only requests without contacting an upstream", async () => {
    const proxy = await createBrowserProxy();
    try {
      for (const [method, destination] of [["GET", "http://127.0.0.1/"], ["POST", "http://shop.example/cart/add"], ["GET", "http://metadata.internal/"]]) {
        const status = await new Promise<number>((done, reject) => {
          const outgoing = request(proxy.url, { method, path: destination }, (incoming) => { incoming.resume(); done(incoming.statusCode!); });
          outgoing.on("error", reject);
          outgoing.end();
        });
        expect(status).toBe(403);
      }
      expect(proxy.blockedRequests).toBe(3);
    } finally { await proxy.close(); }
  });

  it("rejects CONNECT to private addresses and unsupported ports", async () => {
    const proxy = await createBrowserProxy();
    const endpoint = new URL(proxy.url);
    try {
      for (const destination of ["127.0.0.1:443", "shop.example:22"]) {
        const response = await new Promise<string>((done, reject) => {
          const socket = connect({ host: endpoint.hostname, port: Number(endpoint.port) }, () => socket.write(`CONNECT ${destination} HTTP/1.1\r\nHost: ${destination}\r\n\r\n`));
          socket.once("data", (data) => { done(data.toString()); socket.destroy(); });
          socket.once("error", reject);
        });
        expect(response).toContain("403 Forbidden");
      }
    } finally { await proxy.close(); }
  });
});

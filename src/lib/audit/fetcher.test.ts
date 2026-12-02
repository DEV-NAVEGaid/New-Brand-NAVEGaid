import { EventEmitter } from "node:events";
import { Readable } from "node:stream";
import { describe, expect, it, vi } from "vitest";

const transport = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("node:https", () => ({ request: transport.request }));

import { createNodeFetcher, HOST_BACKOFF_MESSAGE } from "./fetcher";

describe("native audit transport", () => {
  it("pins the validated DNS answer into the connection lookup", async () => {
    let connectAddress: string | undefined;
    let connectFamily: number | undefined;
    transport.request.mockImplementation((_url, options, onResponse) => {
      options.lookup("shop.test", {}, (_error: Error | null, address: string, family: number) => {
        connectAddress = address;
        connectFamily = family;
      });
      const request = new EventEmitter() as EventEmitter & { end(): void };
      request.end = () => {
        const response = Object.assign(Readable.from([Buffer.from("<html>fixture</html>")]), {
          statusCode: 200, headers: { "content-type": "text/html" },
        });
        onResponse(response);
      };
      return request;
    });
    let resolutions = 0;
    const fetcher = createNodeFetcher({ userAgent: "fixture", minRequestIntervalMs: 0, resolve: async () => {
      resolutions += 1;
      return resolutions === 1 ? ["93.184.216.34"] : ["127.0.0.1"];
    } });
    expect((await fetcher.fetchText("https://shop.test/")).body).toBe("<html>fixture</html>");
    expect(connectAddress).toBe("93.184.216.34");
    expect(connectFamily).toBe(4);
    expect(resolutions).toBe(1);
    await expect(fetcher.fetchText("https://shop.test/again")).rejects.toThrow("blocked address");
    expect(transport.request).toHaveBeenCalledTimes(1);
  });

  it("lets a probe give up on a host that answered 429 instead of waiting out Retry-After", async () => {
    transport.request.mockReset();
    transport.request.mockImplementation((_url, _options, onResponse) => {
      const request = new EventEmitter() as EventEmitter & { end(): void };
      request.end = () => onResponse(Object.assign(Readable.from([]), { statusCode: 429, headers: { "retry-after": "60" } }));
      return request;
    });
    const fetcher = createNodeFetcher({ userAgent: "fixture", minRequestIntervalMs: 0, resolve: async () => ["93.184.216.34"] });
    expect((await fetcher.probe("https://shop.test/products/a", "HEAD")).status).toBe(429);
    // Would hang for 60 s if it queued behind the backoff.
    await expect(fetcher.probe("https://shop.test/products/b", "HEAD", { waitForBackoff: false })).rejects.toThrow(HOST_BACKOFF_MESSAGE);
    expect(transport.request).toHaveBeenCalledTimes(1);
  });
});

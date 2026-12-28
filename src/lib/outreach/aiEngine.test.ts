import { afterEach, describe, expect, it, vi } from "vitest";

// config.ts reads the env vars when it loads, so each case imports a fresh copy.
describe("engineFeatures", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("reads which of the engine's keys are set from /health, once for 10 minutes", async () => {
    vi.stubEnv("AI_ENGINE_URL", "https://engine.test");
    const fetch = vi.fn().mockResolvedValue(Response.json({ ok: true, answers: true, visibility: false }));
    vi.stubGlobal("fetch", fetch);
    const { engineFeatures } = await import("./aiEngine");
    expect(await engineFeatures()).toEqual({ answers: true, visibility: false });
    expect(await engineFeatures()).toEqual({ answers: true, visibility: false });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(String(fetch.mock.calls[0]?.[0])).toBe("https://engine.test/health");
  });

  it("is null for an engine that is older, down, or not set", async () => {
    vi.stubEnv("AI_ENGINE_URL", "https://engine.test/");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ ok: true })));
    expect(await (await import("./aiEngine")).engineFeatures()).toBeNull();

    vi.resetModules();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("timeout")));
    expect(await (await import("./aiEngine")).engineFeatures()).toBeNull();

    vi.resetModules();
    vi.stubEnv("AI_ENGINE_URL", "");
    expect(await (await import("./aiEngine")).engineFeatures()).toBeNull();
  });
});

import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { verifyRecaptcha } from "./recaptcha";

describe("verifyRecaptcha", () => {
  beforeEach(() => {
    process.env.RECAPTCHA_SECRET_KEY = "test-secret";
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fails a missing or non-string token without calling Google", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    for (const token of [undefined, null, "", 42, { a: 1 }]) {
      const result = await verifyRecaptcha(token, "general_chat");
      expect(result).toMatchObject({ passed: false, reason: "missing_token" });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails a token whose action is missing or different", async () => {
    for (const action of [undefined, "contact_form"]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        json: async () => ({ success: true, score: 0.9, action, hostname: "www.navegaid.com" }),
      }));
      const result = await verifyRecaptcha("tok", "hero_form");
      expect(result).toMatchObject({ passed: false, reason: "action_mismatch" });
    }
  });

  it("form-encodes the token so it cannot add siteverify params", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      json: async () => ({ success: true, score: 0.9, action: "general_chat", hostname: "www.navegaid.com" }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const result = await verifyRecaptcha("tok&secret=evil", "general_chat");
    expect(result.passed).toBe(true);
    const body = new URLSearchParams(String(fetchMock.mock.calls[0][1].body));
    expect(body.getAll("secret")).toEqual(["test-secret"]);
    expect(body.get("response")).toBe("tok&secret=evil");
  });
});

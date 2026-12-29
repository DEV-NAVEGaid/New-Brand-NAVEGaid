import { describe, expect, it } from "vitest";
import {
  ANONYMOUS_SAMPLE_PRODUCTS,
  CSV_SIZE_LIMIT,
  DPO_BATCH_SIZE,
  EMAIL_UNLOCK_MAX_PRODUCTS,
  parseRoundPrices,
} from "./types";

describe("price rounding opt-in", () => {
  it("is on only for an explicit true", () => {
    expect(parseRoundPrices("true")).toBe(true);
    for (const value of [null, undefined, "", "false", "1", "on", "TRUE"]) {
      expect(parseRoundPrices(value)).toBe(false);
    }
  });
});

describe("product optimizer lead-gen caps", () => {
  it("free anonymous sample covers at most 100 products", () => {
    expect(ANONYMOUS_SAMPLE_PRODUCTS).toBe(100);
  });

  it("email unlock covers up to 300 products; bigger catalogs route to the agency", () => {
    expect(EMAIL_UNLOCK_MAX_PRODUCTS).toBe(300);
  });

  it("upload limit stays under Vercel's 4.5 MB function body cap", () => {
    expect(CSV_SIZE_LIMIT).toBeLessThan(4.5 * 1024 * 1024);
  });

  it("DPO batch size matches the public API contract", () => {
    expect(DPO_BATCH_SIZE).toBe(25);
  });
});

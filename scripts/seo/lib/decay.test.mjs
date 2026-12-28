import { describe, expect, it } from "vitest";
import { decayRows } from "./decay.mjs";

const row = (page, clicks, impressions, position) => ({ keys: [page], clicks, impressions, position });

describe("decayRows", () => {
  it("flags slipping pages first and keeps pages that vanished", () => {
    const rows = decayRows(
      [row("/a", 10, 100, 5), row("/b", 1, 30, 12)],
      [row("/a", 9, 90, 5), row("/b", 6, 60, 8), row("/gone", 0, 25, 20)],
    );
    // Flagged pages first, biggest earlier traffic first within each group.
    expect(rows.map((r) => r[0])).toEqual(["/b", "/gone", "/a"]);
    expect(rows[0][8]).toBe("impressions down; position down; clicks halved");
    expect(rows[1][8]).toBe("impressions down");
    expect(rows[2][8]).toBe("");
  });

  it("ignores drops on pages with too little data", () => {
    const [only] = decayRows([row("/x", 0, 2, 30)], [row("/x", 1, 10, 25)]);
    expect(only[8]).toBe("");
  });
});

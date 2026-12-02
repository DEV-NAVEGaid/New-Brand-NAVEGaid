import { describe, expect, it } from "vitest";
import { cursorCss, type PremiumCursor } from "./premiumCursor";

const cursor: PremiumCursor = {
  width: 48,
  height: 40,
  hotspotX: 4,
  hotspotY: 2,
  version: "a1b2c3d4",
  updatedAt: "2026-10-22T10:00:00.000Z",
  updatedBy: "admin",
};

describe("cursorCss", () => {
  it("puts the cursor on premium sections and everything inside them", () => {
    const css = cursorCss(cursor, "https://www.navegaid.com/api/premium-cursor");
    expect(css).toContain("[data-navegaid-premium],\n[data-navegaid-premium] * {");
    expect(css).toContain('cursor: url("https://www.navegaid.com/api/premium-cursor?v=a1b2c3d4") 4 2, auto !important;');
  });

  it("keeps the click point inside the image", () => {
    expect(cursorCss({ ...cursor, hotspotX: 63, hotspotY: 63 }, "/c")).toContain(") 47 39, auto");
  });

  it("leaves stores alone when no cursor is set", () => {
    expect(cursorCss(null, "/c")).not.toContain("cursor:");
  });
});

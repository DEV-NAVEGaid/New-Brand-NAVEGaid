import { describe, expect, it } from "vitest";
import { parseLuminance } from "./luminance";

describe("parseLuminance", () => {
  it.each([
    ["rgb(13, 31, 31)"],
    ["lab(10.2432 -7.89181 -2.23528)"],
    ["oklch(0.22 0.03 190)"],
    ["oklab(22% -0.02 -0.01 / 1)"],
    ["color(srgb 0.05 0.12 0.12)"],
    ["linear-gradient(to bottom in oklab, lab(10.2 -7.8 -2.2) 0%, rgb(255, 255, 255) 100%)"],
  ])("reads %s as dark", (css) => expect(parseLuminance(css)).toBeLessThan(0.05));

  it.each([["rgb(255, 255, 255)"], ["lab(98.18 -0.98 0.26)"], ["oklch(0.98 0 0)"], ["color(srgb 1 1 1)"]])(
    "reads %s as light",
    (css) => expect(parseLuminance(css)).toBeGreaterThan(0.9),
  );

  it("skips see-through colours", () => {
    expect(parseLuminance("rgba(0, 0, 0, 0)")).toBeNull();
    expect(parseLuminance("lab(10 0 0 / 0.2)")).toBeNull();
    expect(parseLuminance("none")).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { activeMarker } from "./markerTimeline";

const MARKS = [0.26, 0.6, 0.9];

describe("activeMarker", () => {
  it("switches exactly when the pulse reaches a marker", () => {
    expect(activeMarker(0.259, MARKS)).toBe(2);
    expect(activeMarker(0.26, MARKS)).toBe(0);
    expect(activeMarker(0.599, MARKS)).toBe(0);
    expect(activeMarker(0.6, MARKS)).toBe(1);
    expect(activeMarker(0.9, MARKS)).toBe(2);
  });

  it("keeps the last marker through the wrap to a new lap", () => {
    expect(activeMarker(0.999, MARKS)).toBe(2);
    expect(activeMarker(0, MARKS)).toBe(2);
  });

  it("goes by position, not by order in the list", () => {
    expect(activeMarker(0.5, [0.8, 0.1, 0.4])).toBe(2);
    expect(activeMarker(0.05, [0.8, 0.1, 0.4])).toBe(0);
  });
});

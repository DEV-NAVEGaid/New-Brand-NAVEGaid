import { describe, expect, it } from "vitest";
import { LAYOUT_GUARD, LAYOUT_PRESETS, presetInstruction, toggleLayoutPreset } from "./layoutPresets";

const [split, minimal] = [LAYOUT_PRESETS[0].presets[0].instruction, LAYOUT_PRESETS[0].presets[2].instruction];

describe("layout presets", () => {
  it("adds presets after the reviewer's own words, with the guard once and last", () => {
    const one = toggleLayoutPreset("Put the phone number in the header.", split);
    expect(one.split("\n")).toEqual(["Put the phone number in the header.", split, LAYOUT_GUARD]);
    const two = toggleLayoutPreset(one, minimal);
    expect(two.split("\n")).toEqual(["Put the phone number in the header.", split, minimal, LAYOUT_GUARD]);
  });

  it("a second click takes a preset out, and the guard goes with the last one", () => {
    const on = toggleLayoutPreset("", split);
    expect(toggleLayoutPreset(on, split)).toBe("");
    expect(toggleLayoutPreset(toggleLayoutPreset("Shorter headline.", split), split)).toBe("Shorter headline.");
  });

  it("each preset with the guard fits a revision", () => {
    for (const { presets } of LAYOUT_PRESETS) for (const p of presets) expect(toggleLayoutPreset("", p.instruction).length).toBeLessThan(1_000);
  });
});

describe("presetInstruction (theme editor cards)", () => {
  const ids = LAYOUT_PRESETS.flatMap((g) => g.presets.map((p) => p.id));

  it("every preset has its own id", () => {
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("the picked presets in order, the guard last; nothing picked is empty", () => {
    expect(presetInstruction([])).toBe("");
    const [split, minimal] = [LAYOUT_PRESETS[0].presets[0], LAYOUT_PRESETS.at(-1)!.presets[0]];
    expect(presetInstruction([minimal.id, split.id]).split("\n")).toEqual([split.instruction, minimal.instruction, LAYOUT_GUARD]);
  });

  it("the longest pick, the longest preset of every row, still fits a revision (1,000 characters)", () => {
    const longest = LAYOUT_PRESETS.map((g) => [...g.presets].sort((a, b) => b.instruction.length - a.instruction.length)[0].id);
    expect(presetInstruction(longest).length).toBeLessThanOrEqual(1_000);
  });
});

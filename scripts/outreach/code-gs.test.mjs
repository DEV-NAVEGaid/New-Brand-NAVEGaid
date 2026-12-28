import { readFileSync } from "node:fs";
import vm from "node:vm";
import { expect, it } from "vitest";

// Code.gs runs in Apps Script; here it runs in a vm against a sheet held as a grid of text.
const source = readFileSync(new URL("./Code.gs", import.meta.url), "utf8");

function load(grid) {
  const sheet = {
    getDataRange: () => ({ getDisplayValues: () => grid.map((r) => [...r]) }),
    getRange: (r, c) => {
      const cell = {
        setNumberFormat: () => cell,
        setValue: (v) => {
          while (grid.length < r) grid.push([]);
          grid[r - 1][c - 1] = String(v);
          return cell;
        },
      };
      return cell;
    },
  };
  const context = {};
  vm.runInNewContext(source, context);
  return (updates) => context.applyUpdates(sheet, updates);
}

it("writes by row while expect matches, then by Lead ID, adding missing columns", () => {
  const grid = [
    ["Lead ID", "Business Name"],
    ["", "Rosen Atelier"],
    [" L-7 ", "Bäckerei Huber"],
  ];
  const update = load(grid);
  expect(
    update([
      { row: 2, expect: { lead_id: "", business_name: "Rosen Atelier" }, set: { "Lead ID": "rosen" } },
      { id: "rosen", set: { Status: "Building" } }, // found by the id written just before
      { id: "L-7", set: { Status: "=1+1" } },
      { row: 3, expect: { business_name: "Moved Away" }, set: { "Lead ID": "x" } }, // row changed: skipped
      { id: "nobody", set: { Status: "x" } },
    ]),
  ).toEqual([true, true, true, false, false]);
  expect(grid).toEqual([
    ["Lead ID", "Business Name", "Status"],
    ["rosen", "Rosen Atelier", "Building"],
    [" L-7 ", "Bäckerei Huber", "'=1+1"], // the "'" keeps it text in Sheets
  ]);
});

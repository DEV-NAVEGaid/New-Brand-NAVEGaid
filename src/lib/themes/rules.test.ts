import { describe, expect, it } from "vitest";
import { copySlug, imageSrcs, localDate, MAX_SLUG_LENGTH, nextPreviousSlugs, sameText, unusedImages } from "./rules";

describe("sameText", () => {
  it("ignores case, accents and extra spaces", () => {
    expect(sameText("Luxury  Beauty ", "luxury beauty")).toBe(true);
    expect(sameText("Café", "cafe")).toBe(true);
    expect(sameText("Beauty", "Beauty Pro")).toBe(false);
  });
});

describe("nextPreviousSlugs", () => {
  it("keeps the replaced slug so old links redirect", () => {
    expect(nextPreviousSlugs(["first"], "second", "third")).toEqual(["first", "second"]);
  });

  it("changes nothing when the slug stays", () => {
    expect(nextPreviousSlugs(["first"], "second", "second")).toEqual(["first"]);
  });

  it("drops an old slug that becomes live again", () => {
    expect(nextPreviousSlugs(["first"], "second", "first")).toEqual(["second"]);
  });

  it("never lists a slug twice", () => {
    expect(nextPreviousSlugs(["first", "second"], "second", "third")).toEqual(["first", "second"]);
  });
});

describe("imageSrcs", () => {
  it("collects every screenshot, skipping empty and missing ones", () => {
    expect(
      imageSrcs({
        homeImage: { src: "/a.webp" },
        productImage: { src: "" },
        mobileImage: null,
        gallery: [{ src: "/b.webp" }, null, { src: 3 }],
      }),
    ).toEqual(["/a.webp", "/b.webp"]);
  });

  it("includes highlight images, so they're never cleaned up while in use", () => {
    expect(imageSrcs({ highlights: [{ image: { src: "/h.webp" } }, null, { title: "no image" }] })).toEqual(["/h.webp"]);
  });

  it("copes with missing data", () => {
    expect(imageSrcs(undefined)).toEqual([]);
    expect(imageSrcs({ gallery: "nope" })).toEqual([]);
  });
});

describe("unusedImages", () => {
  it("only returns files nothing keeps or uses", () => {
    expect(unusedImages(["/a", "/b", "/c", "/a"], ["/b"], new Set(["/c"]))).toEqual(["/a"]);
  });
});

describe("copySlug", () => {
  it("adds -copy, then a number when taken", () => {
    expect(copySlug("fluid", new Set())).toBe("fluid-copy");
    expect(copySlug("fluid", new Set(["fluid-copy", "fluid-copy-2"]))).toBe("fluid-copy-3");
  });

  it("stays within the slug limit", () => {
    const long = "a".repeat(MAX_SLUG_LENGTH);
    const taken = new Set([copySlug(long, new Set())]);
    for (const slug of [copySlug(long, new Set()), copySlug(long, taken)]) {
      expect(slug.length).toBeLessThanOrEqual(MAX_SLUG_LENGTH);
    }
    expect(copySlug(long, taken)).toMatch(/-copy-2$/);
  });
});

describe("localDate", () => {
  it("uses the local calendar day, not UTC", () => {
    // Just after midnight on the 1st, local time.
    expect(localDate(new Date(2026, 9, 1, 0, 30))).toBe("2026-10-01");
  });
});

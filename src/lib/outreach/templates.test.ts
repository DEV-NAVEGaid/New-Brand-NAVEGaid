import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fitsTemplate, templateById, templateOfHtml, TEMPLATES, thumbnailOf } from "./templates";
import { nicheById } from "./theme";

describe("site templates", () => {
  it("lists the engine's 7 templates, each swatch a known niche", () => {
    expect(TEMPLATES.map((t) => t.id).sort()).toEqual(
      ["COM OUTREACH", "FASHIONSTORE", "FRESHFOOD", "FURNITURE", "NEW OUTCHRECH", "SPORTCLUB", "SPORTSTORE"].sort(),
    );
    for (const t of TEMPLATES) if (t.niche) expect(nicheById(t.niche), t.id).toBeTruthy();
  });

  it("a site only moves to a template of its kind (as the engine's convert_content.fits)", () => {
    const fits = (type: string) => TEMPLATES.filter((t) => fitsTemplate(t, type)).map((t) => t.id).sort();
    expect(fits("online_store")).toEqual(["FASHIONSTORE", "NEW OUTCHRECH", "SPORTSTORE"]);
    expect(fits("company_profile")).toEqual(["COM OUTREACH", "FASHIONSTORE", "FRESHFOOD", "FURNITURE", "SPORTCLUB"]);
    expect(fitsTemplate(templateById("FURNITURE")!, null)).toBe(false);
    expect(templateById("nope")).toBeNull();
  });

  it("each template has a thumbnail in public/", () => {
    for (const t of TEMPLATES) expect(existsSync(join(process.cwd(), "public", thumbnailOf(t))), t.id).toBe(true);
  });

  it("reads the template of a published page from its <body>", () => {
    expect(templateOfHtml('<body class="x" data-site="company_profile" data-template="furniture">')).toEqual({
      current: "FURNITURE",
      siteType: "company_profile",
    });
    expect(templateOfHtml('<body data-site="online_store">')).toEqual({ current: "NEW OUTCHRECH", siteType: "online_store" });
    expect(templateOfHtml('<body data-site="company_profile">')).toEqual({ current: "COM OUTREACH", siteType: "company_profile" });
    expect(templateOfHtml("<body>")).toBeNull();
  });
});

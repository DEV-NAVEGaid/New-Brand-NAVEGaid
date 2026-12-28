import { describe, expect, it } from "vitest";
import { applyTheme, fontImports, NICHES, onColor, readTheme, SiteTheme, stripTheme, themeTokens } from "./theme";

const OWN = { fonts: { heading: "Lora", body: "Inter" }, radius: { button: 999, card: 12 } } satisfies SiteTheme;

const CSS = `@import url('https://fonts.googleapis.com/css2?family=Inter&display=swap');
[data-style="freshfood"] {
  --role-color-accent: var(--color-mustard);
}
.btn { border-radius: var(--role-radius-button); }
`;

describe("site theme", () => {
  it("round-trips through styles.css and replaces an earlier theme", () => {
    const first = applyTheme(CSS, OWN);
    expect(readTheme(first)).toEqual(OWN);
    expect(first.startsWith("/* navegaid-theme:fonts */@import url('https://fonts.googleapis.com/css2?family=Lora:wght@")).toBe(true);
    expect(first).toContain("body[data-style] {");

    const second = applyTheme(first, { colors: { accent: "#ff0000" } });
    expect(readTheme(second)).toEqual({ colors: { accent: "#ff0000" } });
    expect(second.match(/navegaid-theme:start/g)).toHaveLength(1);
    expect(second).not.toContain("navegaid-theme:fonts"); // no font chosen: no import
    expect(stripTheme(second)).toBe(CSS);
  });

  it("an empty theme gives the template back unchanged", () => {
    expect(applyTheme(applyTheme(CSS, { niche: "freshfood" }), {})).toBe(CSS);
    expect(readTheme(CSS)).toBeNull();
  });

  it("sets only the tokens a theme names", () => {
    const tokens = Object.fromEntries(themeTokens({ radius: { button: 999 }, fonts: { heading: "Lora" } }));
    expect(tokens).toEqual({
      "--role-radius-button": "999px",
      "--role-radius-input": "999px",
      "--role-radius-badge": "999px",
      "--role-font-heading": `'Lora', ui-serif, Georgia, "Times New Roman", serif`,
    });
  });

  it("picks readable text on a colour", () => {
    expect(onColor("#ffffff")).toBe("#111111");
    expect(onColor("#111111")).toBe("#ffffff");
    expect(onColor("#d4af37")).toBe("#111111");
  });

  it("rejects values that could break out of the CSS", () => {
    expect(SiteTheme.safeParse({ colors: { accent: "red; } body { x" } }).success).toBe(false);
    expect(SiteTheme.safeParse({ fonts: { heading: "Comic */ Sans" } }).success).toBe(false);
    expect(SiteTheme.safeParse({ radius: { card: -1 } }).success).toBe(false);
    expect(SiteTheme.safeParse({ extra: 1 }).success).toBe(false);
  });

  it("has every niche of global.style.md, each a full set of resolved role tokens", () => {
    expect(NICHES.map((n) => n.id)).toEqual(
      expect.arrayContaining(["fashion", "food", "homegoods", "freshfood", "fashionstore", "sportstore", "sportclub", "furniture"]),
    );
    for (const n of NICHES) {
      expect(SiteTheme.safeParse({ niche: n.id }).success).toBe(true);
      expect(Object.keys(n.tokens).length).toBeGreaterThanOrEqual(40);
      for (const [k, v] of Object.entries(n.tokens)) {
        expect(k).toMatch(/^--role-[a-z0-9-]+$/);
        expect(v).not.toMatch(/var\(|[;{}]|\*\//); // resolved, and can't break out of the declaration
      }
      for (const url of n.imports) expect(url).toMatch(/^https:\/\/(fonts\.googleapis\.com|api\.fontshare\.com)\//);
    }
  });

  it("reorders and hides sections per page with CSS, keeping the router's hidden pages hidden", () => {
    const theme: SiteTheme = { layout: { home: { order: ["about", "hero"], hidden: ["faq"] }, "service/x": { hidden: ["cta"] } } };
    const css = applyTheme(CSS, theme);
    const home = 'body[data-style] .page[data-page="home"]';
    expect(css).toContain(`${home}:not([hidden]) { display: flex; flex-direction: column; }`);
    expect(css).toContain(`${home} > * { order: 2; }`);
    expect(css).toContain(`${home} > [data-section="about"] { order: 0; }`);
    expect(css).toContain(`${home} > [data-section="faq"] { display: none; }`);
    expect(css).toContain('body[data-style] .page[data-page="service/x"] > [data-section="cta"] { display: none; }');
    expect(css).not.toContain("navegaid-theme:fonts");
    expect(readTheme(css)).toEqual(theme);
    expect(stripTheme(css)).toBe(CSS);
    expect(SiteTheme.safeParse({ layout: { home: { hidden: ['x"] { color: red'] } } }).success).toBe(false);
    expect(SiteTheme.safeParse({ layout: { 'home"]': {} } }).success).toBe(false);
  });

  it("a niche is the base and hand changes go on top", () => {
    const tokens = Object.fromEntries(themeTokens({ niche: "freshfood", colors: { accent: "#123456" }, radius: { card: 3 } }));
    expect(tokens["--role-color-canvas"]).toBe("#f5ecdc"); // the niche's
    expect(tokens["--role-color-accent"]).toBe("#123456"); // the reviewer's
    expect(tokens["--role-radius-card"]).toBe("3px");
    expect(tokens["--role-font-heading"]).toMatch(/^'Geist'/);
    expect(fontImports({ niche: "fashionstore", fonts: { heading: "Lora" } })).toEqual([
      ...NICHES.find((n) => n.id === "fashionstore")!.imports,
      expect.stringContaining("family=Lora:wght@"),
    ]);
    const css = applyTheme(CSS, { niche: "fashion" });
    expect(css).toContain("'PP Editorial Old', 'Cormorant Garamond'");
    expect(readTheme(css)).toEqual({ niche: "fashion" });
    expect(SiteTheme.safeParse({ niche: "nope" }).success).toBe(false);
  });
});

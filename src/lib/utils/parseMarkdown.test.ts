import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseMarkdownContent, slugify } from "./parseMarkdown";

describe("slugify", () => {
  it("spells out German characters and drops other accents", () => {
    expect(slugify("Häufige Gründe für Maßarbeit")).toBe("haeufige-gruende-fuer-massarbeit");
    expect(slugify("Café Übersicht")).toBe("cafe-uebersicht");
    expect(slugify("What is GEO?")).toBe("what-is-geo");
  });
});

const render = (md: string): string =>
  renderToStaticMarkup(createElement(Fragment, null, ...parseMarkdownContent(md)));

describe("parseMarkdownContent", () => {
  it("renders a GFM table with column and row headers", () => {
    const html = render("| Plan | Price |\n| --- | --- |\n| Basic | **$250** |");
    expect(html).toContain('<th scope="col"');
    expect(html).toContain('<th scope="row"');
    expect(html).toContain("<strong");
    expect(html).not.toContain("<p");
  });

  it("renders a standalone image as a captioned figure", () => {
    const html = render('![Cost tiers](/article/cost.webp "Typical Shopify budgets")');
    expect(html).toContain("<figure");
    expect(html).toContain('alt="Cost tiers"');
    expect(html).toContain("<figcaption");
  });

  it("puts the scanner where a post asks for it, and nothing when no scanner is given", () => {
    const scanner = createElement("form", { id: "scanner" });
    const md = "Before\n\n[[sqa-scanner]]\n\nAfter";
    const html = renderToStaticMarkup(
      createElement(Fragment, null, ...parseMarkdownContent(md, { scanner }))
    );
    expect(html).toMatch(/Before<\/p><form id="scanner"><\/form><p[^>]*>After/);
    expect(render(md)).not.toContain("sqa-scanner");
  });

  it("keeps internal links in the tab and opens external ones in a new tab", () => {
    const html = render("[a](/en/blog/x) [b](https://www.navegaid.com/en) [c](https://shopify.com)");
    const anchors = html.match(/<a [^>]+>/g) ?? [];
    expect(anchors).toHaveLength(3);
    expect(anchors[0]).not.toContain("target");
    expect(anchors[1]).not.toContain("target");
    expect(anchors[2]).toContain('target="_blank"');
  });
});

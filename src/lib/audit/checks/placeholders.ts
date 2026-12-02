import { load } from "cheerio";
import type { CheckDefinition, Finding, FindingEvidence } from "../types";
import { unknown } from "../registry";
import { stableKey } from "../stable-key";
import { DEFAULT_PLACEHOLDER_STRINGS } from "./theme";

interface ContentSample {
  readonly url: string;
  readonly html: string;
  readonly text: string;
  readonly source: "fetch" | "browser";
  readonly observedAt: string;
  readonly viewport?: string;
}

function samples(context: Parameters<CheckDefinition["evaluate"]>[0]): ContentSample[] {
  const fetched = context.pages.map((page): ContentSample => {
    const $ = load(page.snapshot.html);
    $("script, style, noscript, template").remove();
    return { url: page.snapshot.url, html: page.snapshot.html, text: [page.title, page.metaDescription, $("body").text()].filter(Boolean).join(" ").replace(/\s+/g, " "), source: "fetch", observedAt: page.snapshot.fetchedAt };
  });
  return [...fetched, ...context.renderEvidence.filter((run) => run.browser).map((run): ContentSample => ({
    url: run.url, html: run.browser!.html, text: run.browser!.text, source: "browser", observedAt: run.fetchedAt, viewport: run.browser!.viewport.strategy,
  }))];
}

function observedFinding(id: string, sample: ContentSample, unit: string, title: string, detail: string, snippet: string, selector?: string): Finding {
  const evidence: FindingEvidence = { source: sample.source, url: sample.url, unit, snippet: snippet.slice(0, 300), selector, viewport: sample.viewport, observedAt: sample.observedAt };
  return { key: stableKey({ checkId: id, page: sample.url, unit, viewport: sample.viewport }), checkId: id, class: "verified", category: "trust-conversion", severity: "minor", title, detail, fixTemplateId: id, evidence: [evidence] };
}

export const contentPlaceholderText: CheckDefinition = {
  id: "content.placeholder.text", category: "trust-conversion", class: "verified", severity: "minor", weight: 0,
  tags: ["public", "internal", "shopify"], requiredEvidence: ["fetch"], countUnit: "page text sample", ruleVersion: 1, fixTemplateId: "content.placeholder.text", applicability: () => true,
  evaluate: (context) => {
    const collected = samples(context);
    if (!collected.length) return unknown("page text sample", "No fetched or rendered text was collected");
    const allowed = new Set(context.contentRules?.allowedWords ?? []);
    const tokens = [...new Set([...DEFAULT_PLACEHOLDER_STRINGS, ...(context.contentRules?.placeholderStrings ?? [])])].filter((token) => token.trim() && !allowed.has(token));
    const findings: Finding[] = [];
    let failed = 0;
    for (const sample of collected) {
      let matched = false;
      for (const token of tokens) {
        const position = sample.text.indexOf(token);
        if (position < 0) continue;
        matched = true;
        findings.push(observedFinding("content.placeholder.text", sample, token, "Exact placeholder review string found in page text",
          `The exact string ${JSON.stringify(token)} occurs in ${sample.source === "browser" ? "rendered text" : "fetched text or metadata"}. Context may make it intentional; this is an exact match, not a copy-quality judgment.`, sample.text.slice(Math.max(0, position - 60), position + token.length + 60)));
      }
      if (matched) failed += 1;
    }
    return { status: findings.length ? "fail" : "pass", counts: { unit: "page text sample", inspected: collected.length, failed, skipped: 0, unresolved: 0 }, findings };
  },
};

export const contentPlaceholderImage: CheckDefinition = {
  id: "content.placeholder.image", category: "trust-conversion", class: "verified", severity: "minor", weight: 0,
  tags: ["public", "internal", "shopify"], requiredEvidence: [], countUnit: "placeholder marker sample", ruleVersion: 1, fixTemplateId: "content.placeholder.image", applicability: () => true,
  evaluate: (context) => {
    const collected = samples(context);
    if (!collected.length && !context.themeFiles?.length) return unknown("placeholder marker sample", "No page markup or theme source was collected");
    const findings: Finding[] = [];
    let failed = 0;
    for (const sample of collected) {
      const $ = load(sample.html);
      const markers = $("svg.placeholder-svg").toArray();
      if (markers.length) failed += 1;
      for (const [index, element] of markers.entries()) findings.push(observedFinding("content.placeholder.image", sample, `svg.placeholder-svg:${index + 1}`,
        "SVG carries a Shopify-style placeholder marker", "The SVG has the placeholder-svg class used by Shopify theme placeholders. This records the marker; actual image identity and whether the fallback is intentional require review.", $.html(element).slice(0, 300), `svg.placeholder-svg:nth-of-type(${index + 1})`));
    }
    for (const file of context.themeFiles ?? []) {
      // Shopify documents these literal placeholder names and Liquid filter.
      const expression = /['"](?:image|product-[1-6]|collection-[1-6]|lifestyle-[12])['"]\s*\|\s*placeholder_svg_tag/g;
      const matches = [...file.content.matchAll(expression)];
      if (matches.length) failed += 1;
      for (const [index, match] of matches.entries()) findings.push({
        key: stableKey({ checkId: "content.placeholder.image", page: file.key, unit: `placeholder_svg_tag:${index + 1}` }), checkId: "content.placeholder.image", class: "verified", category: "trust-conversion", severity: "info",
        title: "Shopify placeholder image filter is present in theme source", detail: "This literal filter call produces a Shopify placeholder SVG when executed. Source presence does not establish that this branch renders for shoppers.", fixTemplateId: "content.placeholder.image",
        evidence: [{ source: "theme", url: file.key, unit: `placeholder_svg_tag:${index + 1}`, snippet: match[0], sourceLocation: { url: file.key, line: file.content.slice(0, match.index).split("\n").length }, observedAt: file.observedAt }],
      });
    }
    return { status: findings.length ? "fail" : "pass", counts: { unit: "placeholder marker sample", inspected: collected.length + (context.themeFiles?.length ?? 0), failed, skipped: 0, unresolved: 0 }, findings };
  },
};

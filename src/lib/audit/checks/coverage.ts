import type { Category, CheckDefinition, CheckOutcome, Finding, ParsedPage, Severity } from "../types";
import { unknown } from "../registry";
import { stableKey } from "../stable-key";

/**
 * Checks that fill the performance, mobile and multilingual categories plus the
 * two static-HTML link/SEO rules (mixed content, alt text). Same discipline as
 * the rest of the registry: measured rules over the inspected sample, `unknown`
 * whenever the evidence is not there.
 */

function finding(args: {
  checkId: string;
  category: Category;
  severity: Severity;
  title: string;
  detail: string;
  page: ParsedPage;
  unit: string;
  selector?: string;
  snippet?: string;
}): Finding {
  return {
    key: stableKey({ checkId: args.checkId, page: args.page.snapshot.url, unit: args.unit }),
    checkId: args.checkId,
    class: "verified",
    category: args.category,
    severity: args.severity,
    title: args.title,
    detail: args.detail,
    fixTemplateId: args.checkId,
    evidence: [
      {
        source: "fetch",
        url: args.page.snapshot.url,
        unit: args.unit,
        selector: args.selector,
        snippet: args.snippet,
        observedAt: args.page.snapshot.fetchedAt,
      },
    ],
  };
}

export const assetMixedContent: CheckDefinition = {
  id: "asset.mixed.content",
  category: "links",
  class: "verified",
  severity: "major",
  weight: 1,
  tags: ["public"],
  requiredEvidence: ["fetch"],
  countUnit: "inspected https page",
  ruleVersion: 1,
  fixTemplateId: "asset.mixed.content",
  applicability: (context) => context.pages.some((page) => page.snapshot.finalUrl.startsWith("https://")),
  evaluate: (context): CheckOutcome => {
    const secure = context.pages.filter((page) => page.snapshot.finalUrl.startsWith("https://"));
    // Only embedded subresources count; an ordinary http hyperlink is not mixed content.
    const findings = secure.flatMap((page) =>
      page.mixedContent.map((entry) =>
        finding({
          checkId: "asset.mixed.content",
          category: "links",
          severity: "major",
          title: `HTTP ${entry.kind} URL declared in secure page HTML`,
          detail: "This fetched resource URL uses HTTP. Browser upgrades or content-security policy can affect whether it loads; runtime blocking was not established.",
          page,
          unit: entry.url,
          selector: entry.selector,
        }),
      ),
    );
    const failedPages = new Set(findings.map((entry) => entry.evidence[0].url)).size;
    return {
      status: findings.length > 0 ? "fail" : "pass",
      counts: { unit: "inspected https page", inspected: secure.length, failed: failedPages, skipped: 0, unresolved: 0 },
      findings,
    };
  },
};

export const seoAltMissing: CheckDefinition = {
  id: "seo.alt.missing",
  category: "seo",
  class: "verified",
  severity: "major",
  weight: 1,
  tags: ["public"],
  requiredEvidence: ["fetch"],
  countUnit: "image",
  ruleVersion: 1,
  fixTemplateId: "seo.alt.missing",
  applicability: (context) => context.pages.some((page) => page.images.length > 0),
  evaluate: (context): CheckOutcome => {
    let inspected = 0;
    const findings: Finding[] = [];
    for (const page of context.pages) {
      for (const image of page.images) {
        if (image.src.length === 0) continue;
        inspected += 1;
        // alt="" and role="presentation" are explicit decorative markers, not omissions.
        if (image.alt !== null || image.isDecorative) continue;
        findings.push(
          finding({
            checkId: "seo.alt.missing",
            category: "seo",
            severity: "major",
            title: "Image has no alt attribute",
            detail: "The fetched image element lacks an alt attribute. Accessible naming from other attributes and rendered changes was not assessed.",
            page,
            unit: image.selector,
            selector: image.selector,
          }),
        );
      }
    }
    return {
      status: findings.length > 0 ? "fail" : "pass",
      counts: { unit: "image", inspected, failed: findings.length, skipped: 0, unresolved: 0 },
      findings,
    };
  },
};

export const mobileViewportMissing: CheckDefinition = {
  id: "mobile.viewport.missing",
  category: "mobile",
  class: "verified",
  severity: "major",
  weight: 2,
  tags: ["public"],
  requiredEvidence: ["fetch"],
  countUnit: "inspected page",
  ruleVersion: 1,
  fixTemplateId: "mobile.viewport.missing",
  applicability: (context) => context.pages.length > 0,
  evaluate: (context): CheckOutcome => {
    const findings = context.pages
      .filter((page) => !page.viewportMeta || !/width\s*=\s*device-width/i.test(page.viewportMeta))
      .map((page) =>
        finding({
          checkId: "mobile.viewport.missing",
          category: "mobile",
          severity: "major",
          title: page.viewportMeta ? "Viewport is not set to device width" : "Page has no viewport meta tag",
          detail: "The fetched HTML does not declare width=device-width in its viewport meta tag. Review the page's actual scaling on a mobile device.",
          page,
          unit: "head > meta[name=viewport]",
          selector: 'head > meta[name="viewport"]',
          snippet: page.viewportMeta ?? undefined,
        }),
      );
    return {
      status: findings.length > 0 ? "fail" : "pass",
      counts: { unit: "inspected page", inspected: context.pages.length, failed: findings.length, skipped: 0, unresolved: 0 },
      findings,
    };
  },
};

function parsableLocale(value: string): boolean {
  if (value.toLowerCase() === "x-default") return true;
  try { new Intl.Locale(value); return true; } catch { return false; }
}

export const i18nHreflangMalformed: CheckDefinition = {
  id: "i18n.hreflang.malformed",
  category: "multilingual",
  class: "verified",
  severity: "major",
  weight: 1,
  tags: ["public"],
  requiredEvidence: ["fetch"],
  countUnit: "hreflang annotation",
  ruleVersion: 1,
  fixTemplateId: "i18n.hreflang.malformed",
  applicability: (context) => context.pages.some((page) => page.hreflangs.length > 0),
  evaluate: (context): CheckOutcome => {
    let inspected = 0;
    const findings: Finding[] = [];
    for (const page of context.pages) {
      for (const entry of page.hreflangs) {
        inspected += 1;
        if (parsableLocale(entry.hreflang)) continue;
        findings.push(
          finding({
            checkId: "i18n.hreflang.malformed",
            category: "multilingual",
            severity: "major",
            title: `Hreflang value "${entry.hreflang}" could not be parsed as a locale`,
            detail: "The runtime's Intl.Locale parser rejected this language tag. Search-engine support and grandfathered tags require separate review.",
            page,
            unit: `${entry.hreflang} ${entry.href}`,
            selector: `head > link[hreflang="${entry.hreflang}"]`,
          }),
        );
      }
    }
    return {
      status: findings.length > 0 ? "fail" : "pass",
      counts: { unit: "hreflang annotation", inspected, failed: findings.length, skipped: 0, unresolved: 0 },
      findings,
    };
  },
};

/**
 * Reciprocity, only over pairs where both pages were inspected. An alternate we
 * never fetched is not evidence of anything, so it is counted as unresolved.
 */
export const i18nHreflangAsymmetric: CheckDefinition = {
  id: "i18n.hreflang.asymmetric",
  category: "multilingual",
  class: "verified",
  severity: "major",
  weight: 1,
  tags: ["public"],
  requiredEvidence: ["fetch"],
  countUnit: "hreflang pair",
  ruleVersion: 1,
  fixTemplateId: "i18n.hreflang.asymmetric",
  applicability: (context) => context.pages.some((page) => page.hreflangs.length > 0),
  evaluate: (context): CheckOutcome => {
    const byUrl = new Map<string, ParsedPage>();
    for (const page of context.pages) {
      byUrl.set(page.snapshot.url, page);
      byUrl.set(page.snapshot.finalUrl, page);
    }
    let inspected = 0;
    let skipped = 0;
    const findings: Finding[] = [];
    for (const page of context.pages) {
      for (const entry of page.hreflangs) {
        if (entry.hreflang === "x-default" || entry.href === page.snapshot.finalUrl) continue;
        // Alternates on other domains (allbirds.com → allbirds.co.uk) are other stores, outside this audit.
        if (!entry.href.startsWith(`${context.origin}/`)) continue;
        const target = byUrl.get(entry.href);
        inspected += 1;
        // An alternate outside the sample was not requested: sampling, like an unprobed link.
        if (!target) {
          skipped += 1;
          continue;
        }
        const own = [page.snapshot.url, page.snapshot.finalUrl];
        if (target.hreflangs.some((back) => own.includes(back.href))) continue;
        findings.push(
          finding({
            checkId: "i18n.hreflang.asymmetric",
            category: "multilingual",
            severity: "major",
            title: "Alternate page does not link back",
            detail: `This page lists ${entry.href} as its "${entry.hreflang}" version, but that page has no hreflang pointing back.`,
            page,
            unit: entry.href,
            selector: `head > link[hreflang="${entry.hreflang}"]`,
          }),
        );
      }
    }
    if (inspected > 0 && skipped === inspected) {
      return unknown("hreflang pair", "none of the declared alternates were in the inspected sample");
    }
    return {
      status: findings.length > 0 ? "fail" : "pass",
      counts: { unit: "hreflang pair", inspected, failed: findings.length, skipped, unresolved: 0 },
      findings,
    };
  },
};

/** Lab thresholds, Google's "good" boundaries. Lab numbers are never shown as field data. */
const LAB_RULES = {
  lcp: { id: "perf.lcp.lab", limit: 2500, unit: "ms", label: "Largest Contentful Paint" },
  cls: { id: "perf.cls.lab", limit: 0.1, unit: "", label: "Cumulative Layout Shift" },
} as const;

function labCheck(metric: keyof typeof LAB_RULES): CheckDefinition {
  const rule = LAB_RULES[metric];
  return {
    id: rule.id,
    category: "performance",
    class: "verified",
    severity: "major",
    weight: 2,
    tags: ["public"],
    requiredEvidence: ["psi"],
    countUnit: "rendered page (mobile lab)",
    ruleVersion: 1,
    fixTemplateId: rule.id,
    applicability: () => true,
    evaluate: (context): CheckOutcome => {
      let inspected = 0;
      let unresolved = 0;
      const findings: Finding[] = [];
      if (context.renderEvidence.length === 0) return unknown("rendered page (mobile lab)", "No rendered run supplied lab measurements");
      for (const run of context.renderEvidence) {
        const value = metric === "lcp" ? run.labs.lcpMs : run.labs.cls;
        inspected += 1;
        if (value === undefined || !Number.isFinite(value) || value < 0) {
          unresolved += 1;
          continue;
        }
        if (value <= rule.limit) continue;
        const shown = metric === "lcp" ? `${(value / 1000).toFixed(1)} s` : value.toFixed(2);
        findings.push({
          key: stableKey({ checkId: rule.id, page: run.url, unit: metric, viewport: run.strategy }),
          checkId: rule.id,
          class: "verified",
          category: "performance",
          severity: "major",
          title: `${rule.label} ${shown} in a lab run`,
          detail: `Measured in a ${run.strategy} Lighthouse lab run. The good threshold is ${
            metric === "lcp" ? "2.5 s" : "0.1"
          }. Lab results vary between runs; real visitors may differ.`,
          fixTemplateId: rule.id,
          evidence: [
            {
              source: "psi",
              url: run.url,
              unit: metric,
              detail: `${rule.label}: ${shown} (Lighthouse ${run.lighthouseVersion})`,
              viewport: run.strategy,
              observedAt: run.fetchedAt,
            },
          ],
        });
      }
      if (inspected > 0 && unresolved === inspected) {
        return unknown("rendered page (mobile lab)", `${rule.label} was missing from every lab run`);
      }
      return {
        status: findings.length > 0 ? "fail" : "pass",
        counts: { unit: "rendered page (mobile lab)", inspected, failed: findings.length, skipped: 0, unresolved },
        findings,
      };
    },
  };
}

export const perfLcpLab = labCheck("lcp");
export const perfClsLab = labCheck("cls");

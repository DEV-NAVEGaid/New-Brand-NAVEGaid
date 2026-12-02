import type { CheckDefinition, CheckOutcome, Finding, ParsedPage } from "../types";
import { unknown } from "../registry";
import { stableKey } from "../stable-key";

/**
 * SEO checks. These are measured rules over the inspected sample, not verdicts
 * about a store's ranking. Every count is stated as "on inspected pages" because
 * the sample is capped by the crawl budget.
 */

function pageFinding(args: {
  checkId: string;
  severity: Finding["severity"];
  title: string;
  detail: string;
  page: ParsedPage;
  selector?: string;
}): Finding {
  return {
    key: stableKey({ checkId: args.checkId, page: args.page.snapshot.url, unit: args.selector ?? "document" }),
    checkId: args.checkId,
    class: "verified",
    category: "seo",
    severity: args.severity,
    title: args.title,
    detail: args.detail,
    fixTemplateId: args.checkId,
    evidence: [
      {
        source: "fetch",
        url: args.page.snapshot.url,
        unit: args.selector ?? "document",
        selector: args.selector,
        observedAt: args.page.snapshot.fetchedAt,
      },
    ],
  };
}

export const seoTitleMissing: CheckDefinition = {
  id: "seo.title.missing",
  category: "seo",
  class: "verified",
  severity: "major",
  weight: 2,
  tags: ["public"],
  requiredEvidence: ["fetch"],
  countUnit: "inspected page",
  ruleVersion: 1,
  fixTemplateId: "seo.title.missing",
  applicability: (context) => context.pages.length > 0,
  evaluate: (context): CheckOutcome => {
    if (context.pages.length === 0) return unknown("inspected page", "no pages were inspected");

    const findings = context.pages
      .filter((page) => page.title === null || page.title.length === 0)
      .map((page) =>
        pageFinding({
          checkId: "seo.title.missing",
          severity: "major",
          title: "Page has no title",
          detail: "Without a title tag this page has no search-result headline.",
          page,
          selector: "head > title",
        }),
      );

    return {
      status: findings.length > 0 ? "fail" : "pass",
      counts: { unit: "inspected page", inspected: context.pages.length, failed: findings.length, skipped: 0, unresolved: 0 },
      findings,
    };
  },
};

export const seoDescriptionMissing: CheckDefinition = {
  id: "seo.description.missing",
  category: "seo",
  class: "verified",
  severity: "major",
  weight: 2,
  tags: ["public"],
  requiredEvidence: ["fetch"],
  countUnit: "inspected page",
  ruleVersion: 1,
  fixTemplateId: "seo.description.missing",
  applicability: (context) => context.pages.length > 0,
  evaluate: (context): CheckOutcome => {
    if (context.pages.length === 0) return unknown("inspected page", "no pages were inspected");

    const findings = context.pages
      .filter((page) => page.metaDescription === null || page.metaDescription.length === 0)
      .map((page) =>
        pageFinding({
          checkId: "seo.description.missing",
          severity: "major",
          title: "Page has no meta description",
          detail: "The search engine will invent a snippet from page text.",
          page,
          selector: 'head > meta[name="description"]',
        }),
      );

    return {
      status: findings.length > 0 ? "fail" : "pass",
      counts: { unit: "inspected page", inspected: context.pages.length, failed: findings.length, skipped: 0, unresolved: 0 },
      findings,
    };
  },
};

export const seoTitleDuplicate: CheckDefinition = {
  id: "seo.title.duplicate",
  category: "seo",
  class: "verified",
  severity: "minor",
  weight: 1,
  tags: ["public"],
  requiredEvidence: ["fetch"],
  countUnit: "inspected page",
  ruleVersion: 1,
  fixTemplateId: "seo.title.duplicate",
  applicability: (context) => context.pages.length > 1,
  evaluate: (context): CheckOutcome => {
    const byTitle = new Map<string, ParsedPage[]>();
    for (const page of context.pages) {
      if (!page.title) continue;
      const key = page.title.trim().toLowerCase();
      const bucket = byTitle.get(key) ?? [];
      bucket.push(page);
      byTitle.set(key, bucket);
    }

    const findings: Finding[] = [];
    for (const [, group] of byTitle) {
      if (group.length < 2) continue;
      for (const page of group) {
        findings.push(
          pageFinding({
            checkId: "seo.title.duplicate",
            severity: "minor",
            title: "Title is shared with another inspected page",
            detail: `${group.length} inspected pages share the title "${page.title}". Duplicate detection covers the inspected sample only.`,
            page,
            selector: "head > title",
          }),
        );
      }
    }

    return {
      status: findings.length > 0 ? "fail" : "pass",
      counts: { unit: "inspected page", inspected: context.pages.length, failed: findings.length, skipped: 0, unresolved: 0 },
      findings,
    };
  },
};

export const seoCanonicalMissing: CheckDefinition = {
  id: "seo.canonical.missing",
  category: "seo",
  class: "verified",
  severity: "major",
  weight: 2,
  tags: ["public"],
  requiredEvidence: ["fetch"],
  countUnit: "inspected page",
  ruleVersion: 1,
  fixTemplateId: "seo.canonical.missing",
  applicability: (context) => context.pages.length > 0,
  evaluate: (context): CheckOutcome => {
    if (context.pages.length === 0) return unknown("inspected page", "no pages were inspected");

    const findings = context.pages
      .filter((page) => page.canonical === null)
      .map((page) =>
        pageFinding({
          checkId: "seo.canonical.missing",
          severity: "major",
          title: "Page declares no canonical URL",
          detail: "Without a canonical, duplicate variants of this page compete with each other.",
          page,
          selector: 'head > link[rel="canonical"]',
        }),
      );

    return {
      status: findings.length > 0 ? "fail" : "pass",
      counts: { unit: "inspected page", inspected: context.pages.length, failed: findings.length, skipped: 0, unresolved: 0 },
      findings,
    };
  },
};

export const seoH1Multiple: CheckDefinition = {
  id: "seo.h1.multiple",
  category: "seo",
  class: "verified",
  severity: "minor",
  weight: 1,
  tags: ["public"],
  requiredEvidence: ["fetch"],
  countUnit: "inspected page",
  ruleVersion: 1,
  fixTemplateId: "seo.h1.multiple",
  applicability: (context) => context.pages.length > 0,
  evaluate: (context): CheckOutcome => {
    if (context.pages.length === 0) return unknown("inspected page", "no pages were inspected");

    const offenders = context.pages.filter((page) => page.h1Count > 1);
    const findings = offenders.map((page) =>
      pageFinding({
        checkId: "seo.h1.multiple",
        severity: "minor",
        title: `Page has ${page.h1Count} h1 elements`,
        detail: "Multiple h1 elements are a measured pattern, not a universal defect. Confirm the heading outline is intentional.",
        page,
        selector: "h1",
      }),
    );

    return {
      status: findings.length > 0 ? "fail" : "pass",
      counts: { unit: "inspected page", inspected: context.pages.length, failed: findings.length, skipped: 0, unresolved: 0 },
      findings,
    };
  },
};

export const seoH1Missing: CheckDefinition = {
  id: "seo.h1.missing",
  category: "seo",
  class: "verified",
  severity: "minor",
  weight: 1,
  tags: ["public"],
  requiredEvidence: ["fetch"],
  countUnit: "inspected page",
  ruleVersion: 1,
  fixTemplateId: "seo.h1.missing",
  applicability: (context) => context.pages.length > 0,
  evaluate: (context): CheckOutcome => {
    if (context.pages.length === 0) return unknown("inspected page", "no pages were inspected");

    const findings = context.pages
      .filter((page) => page.h1Count === 0)
      .map((page) =>
        pageFinding({
          checkId: "seo.h1.missing",
          severity: "minor",
          title: "Page has no h1 element",
          detail: "The page has no primary heading in the served HTML.",
          page,
          selector: "h1",
        }),
      );

    return {
      status: findings.length > 0 ? "fail" : "pass",
      counts: { unit: "inspected page", inspected: context.pages.length, failed: findings.length, skipped: 0, unresolved: 0 },
      findings,
    };
  },
};

export const seoDescriptionDuplicate: CheckDefinition = {
  ...seoTitleDuplicate,
  id: "seo.description.duplicate",
  fixTemplateId: "seo.description.duplicate",
  evaluate: (context) => {
    const groups = new Map<string, ParsedPage[]>();
    for (const page of context.pages) {
      if (!page.metaDescription?.trim()) continue;
      const value = page.metaDescription.trim().toLowerCase();
      groups.set(value, [...(groups.get(value) ?? []), page]);
    }
    const findings = [...groups.values()].filter((group) => group.length > 1).flatMap((group) =>
      group.map((page) => pageFinding({
        checkId: "seo.description.duplicate", severity: "minor",
        title: "Meta description is shared with another inspected page",
        detail: `${group.length} inspected pages share this description. Coverage is limited to the inspected sample.`,
        page, selector: 'head > meta[name="description"]',
      })),
    );
    return { status: findings.length ? "fail" : "pass", counts: { unit: "inspected page", inspected: context.pages.length, failed: findings.length, skipped: 0, unresolved: 0 }, findings };
  },
};

export const seoTitleLength: CheckDefinition = {
  ...seoTitleMissing,
  id: "seo.title.length",
  severity: "info",
  weight: 0,
  fixTemplateId: "seo.title.length",
  evaluate: (context) => {
    const pages = context.pages.filter((page) => Boolean(page.title));
    const findings = pages.filter((page) => (page.title?.length ?? 0) > 70).map((page) => pageFinding({
      checkId: "seo.title.length", severity: "info", title: `Title contains ${page.title?.length} characters`,
      detail: "The fetched title exceeds this check's 70-character review threshold. Search-result truncation depends on the rendered text width; no ranking penalty is asserted.",
      page, selector: "head > title",
    }));
    return { status: findings.length ? "fail" : "pass", counts: { unit: "inspected page", inspected: pages.length, failed: findings.length, skipped: 0, unresolved: 0 }, findings };
  },
};

import type { Category, CheckDefinition, Finding } from "../types";
import { unknown } from "../registry";
import { stableKey } from "../stable-key";

/**
 * Unsupported measurements stay visible as unknown in the internal audit; they never imply a pass.
 * They are not public: a free report listing checks that can never run reads as a broken scan.
 */
function unavailable(id: string, category: Category, unit: string, reason: string): CheckDefinition {
  return {
    id, category, class: "verified", severity: "major", weight: 1,
    tags: ["internal"], requiredEvidence: [], countUnit: unit, ruleVersion: 1,
    applicability: () => true, evaluate: () => unknown(unit, reason),
  };
}

export const mobileOverflow: CheckDefinition = {
  id: "mobile.overflow", category: "mobile", class: "verified", severity: "major", weight: 1,
  // Browser geometry only: the public scan renders through PageSpeed, so it is not offered there.
  tags: ["internal", "shopify"], requiredEvidence: ["browser"], countUnit: "mobile page run", ruleVersion: 1, fixTemplateId: "mobile.overflow",
  applicability: () => true,
  evaluate: (context) => {
    const runs = context.renderEvidence.filter((run) => run.browser?.viewport.strategy === "mobile");
    if (!runs.length) return unknown("mobile page run", "No mobile browser geometry was collected");
    let unresolved = 0;
    const findings: Finding[] = [];
    for (const run of runs) {
      const browser = run.browser!;
      if (browser.incompleteReason || browser.blockedRequests) unresolved += 1;
      const geometry = browser.geometry;
      if (geometry.scrollWidth <= geometry.viewportWidth + 1) continue;
      findings.push({
        key: stableKey({ checkId: "mobile.overflow", page: run.url, unit: "document width", viewport: "mobile" }),
        checkId: "mobile.overflow", class: "verified", category: "mobile", severity: "major",
        title: "Document is wider than the mobile viewport", detail: `Document width ${geometry.scrollWidth}px exceeds viewport width ${geometry.viewportWidth}px.`, fixTemplateId: "mobile.overflow",
        evidence: [{ source: "browser", url: run.url, unit: "document width", viewport: "mobile", detail: JSON.stringify(geometry.overflowElements).slice(0, 1200), observedAt: run.fetchedAt }],
      });
    }
    return { status: findings.length ? "fail" : unresolved ? "unknown" : "pass", counts: { unit: "mobile page run", inspected: runs.length, failed: findings.length, skipped: 0, unresolved }, findings, unknownReason: unresolved ? "One or more browser captures were incomplete" : undefined };
  },
};
export const trustCheckoutEntry = unavailable("trust.checkout.entry", "trust-conversion", "checkout entry", "Checkout entry requires a browser interaction with cart state; no shopping flow was executed");
export const trustShippingInfo = unavailable("trust.shipping.info", "trust-conversion", "product page", "Pre-cart shipping information requires rendered content and delivery context; a shipping-policy link alone cannot prove it");
export const i18nTranslation = unavailable("i18n.translation", "multilingual", "locale string", "Untranslated strings require a reference translation catalogue; text language alone is not proof");
export const i18nCurrency = unavailable("i18n.currency", "multilingual", "locale currency", "Currency consistency requires the selected market, locale and variant; static metadata does not establish these");
export const seoOrphan = unavailable("seo.orphan", "seo", "catalogue page", "An unlinked URL in a capped sample is not a proven orphan; full catalogue and link-graph coverage are required");

function mobileLighthouse(id: string, auditId: string, label: string, tags: readonly string[] = ["public", "internal"]): CheckDefinition {
  return {
    id, category: "mobile", class: "verified", severity: "minor", weight: 1,
    tags, requiredEvidence: ["psi"], countUnit: "mobile page run", ruleVersion: 1, fixTemplateId: id,
    applicability: () => true,
    evaluate: (context) => {
      const runs = context.renderEvidence.filter((run) => run.strategy === "mobile");
      if (!runs.length) return unknown("mobile page run", "No mobile Lighthouse run supplied layout measurements");
      let unresolved = 0;
      let notApplicable = 0;
      const findings: Finding[] = [];
      for (const run of runs) {
        if (run.browser?.viewport.strategy === "mobile") {
          if (run.browser.incompleteReason || run.browser.blockedRequests) unresolved += 1;
          const elements = id === "mobile.tap.target"
            ? run.browser.geometry.smallTapTargets.filter((entry) => !entry.spacingExempt && !entry.inlineTextExempt)
            : run.browser.geometry.smallText;
          if (!elements.length) continue;
          findings.push({
            key: stableKey({ checkId: id, page: run.url, unit: auditId, viewport: "mobile" }), checkId: id, class: "verified", category: "mobile", severity: "minor",
            title: id === "mobile.tap.target" ? "Mobile controls are smaller than 24px without a measured spacing exemption" : "Mobile text is smaller than the 12px review threshold",
            detail: `${elements.length} visible elements met this measured threshold. Review the supplied selectors in their layout context.`, fixTemplateId: id,
            evidence: elements.map((entry) => ({ source: "browser", url: run.url, unit: entry.selector, selector: entry.selector, viewport: "mobile", detail: JSON.stringify(entry), observedAt: run.fetchedAt })),
          });
          continue;
        }
        const audit = run.auditDetails?.[auditId];
        // Lighthouse's answer when the page has nothing it can judge (2026-10-30 allbirds.com target-size, every
        // run): neither an issue nor missing data, so the run is not counted.
        if (audit?.scoreDisplayMode === "notApplicable") { notApplicable += 1; continue; }
        if (audit?.score === undefined || audit.score === null || audit.scoreDisplayMode === "error") { unresolved += 1; continue; }
        if (audit.score === 1) continue;
        findings.push({
          key: stableKey({ checkId: id, page: run.url, unit: auditId, viewport: "mobile" }), checkId: id, class: "verified", category: "mobile", severity: "minor",
          title: `Lighthouse reported ${label}`, detail: `The mobile ${auditId} audit scored ${audit.score}. This reports the Lighthouse measurement for the sampled page.`, fixTemplateId: id,
          evidence: [{ source: "psi", url: run.url, unit: auditId, viewport: "mobile", detail: JSON.stringify(audit.items ?? []).slice(0, 1200), observedAt: run.fetchedAt }],
        });
      }
      return { status: findings.length ? "fail" : "pass", counts: { unit: "mobile page run", inspected: runs.length - notApplicable, failed: findings.length, skipped: 0, unresolved }, findings, unknownReason: unresolved ? `${auditId} was unavailable for ${unresolved} mobile runs` : undefined };
    },
  };
}

export const mobileTapTarget = mobileLighthouse("mobile.tap.target", "target-size", "tap-target size or spacing issues");
// Lighthouse 13 (PageSpeed since 2026) dropped the font-size audit: only a browser capture measures it.
export const mobileFontSize = mobileLighthouse("mobile.font.size", "font-size", "small text", ["internal", "shopify"]);

export const seoRobots: CheckDefinition = {
  id: "seo.robots", category: "seo", class: "verified", severity: "major", weight: 1,
  tags: ["public", "internal"], requiredEvidence: [], countUnit: "robots document", ruleVersion: 1, fixTemplateId: "seo.robots",
  applicability: () => true,
  evaluate: (context) => {
    const robots = context.robots ?? context.coverage?.robots;
    if (!robots?.fetched) return unknown("robots document", robots?.reason ?? "robots.txt outcome was not recorded");
    if (robots.status !== 200) return unknown("robots document", `robots.txt returned HTTP ${robots.status ?? "unknown"}. Permission to crawl does not establish that a robots document exists`);
    // A rule restricting the bot is a policy, not an SEO defect. This check only
    // establishes that a robots document was retrieved and processed.
    return { status: "pass", counts: { unit: "robots document", inspected: 1, failed: 0, skipped: 0, unresolved: 0 }, findings: [] };
  },
};

export const seoSitemap: CheckDefinition = {
  id: "seo.sitemap", category: "seo", class: "verified", severity: "minor", weight: 1,
  tags: ["public", "internal"], requiredEvidence: [], countUnit: "sitemap discovery", ruleVersion: 1, fixTemplateId: "seo.sitemap",
  applicability: () => true,
  evaluate: (context) => context.sitemapUrls.length
    ? { status: "pass", counts: { unit: "sitemap discovery", inspected: 1, failed: 0, skipped: 0, unresolved: 0 }, findings: [] }
    : unknown("sitemap discovery", "No sitemap URLs were collected. This does not establish that no sitemap exists or that its syntax is valid"),
};

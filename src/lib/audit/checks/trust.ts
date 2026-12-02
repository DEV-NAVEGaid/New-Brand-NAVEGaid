import type { CheckDefinition, CheckOutcome, Finding, ParsedPage } from "../types";
import { unknown } from "../registry";
import { stableKey } from "../stable-key";

/**
 * Trust and conversion basics.
 *
 * Wording discipline: the finding is "no policy link was found on the inspected
 * pages", which is exactly what the evidence supports. It is not a legal
 * opinion, and an untested checkout can never pass.
 */

const POLICY_ROUTES = [
  { kind: "refund", label: "refund or returns", pattern: /(?:^|[\s/_.-])(?:refund(?:-policy)?|returns?|return-policy|widerruf)(?:[\s/_.-]|$)/i },
  { kind: "privacy", label: "privacy", pattern: /(?:^|[\s/_.-])(?:privacy(?:-policy)?|datenschutz)(?:[\s/_.-]|$)/i },
  { kind: "terms", label: "terms", pattern: /(?:^|[\s/_.-])(?:terms(?:-of-service)?|conditions|agb)(?:[\s/_.-]|$)/i },
  { kind: "shipping", label: "shipping or delivery", pattern: /(?:^|[\s/_.-])(?:shipping(?:-policy)?|delivery|versand|lieferung)(?:[\s/_.-]|$)/i },
] as const;

const CONTACT_LINK_PATTERN = /(?:^|[\s/_.-])(?:contact|kontakt)(?:[\s/_.-]|$)/i;

function siteFinding(args: {
  checkId: string;
  severity: Finding["severity"];
  title: string;
  detail: string;
  page: ParsedPage;
  unit?: string;
}): Finding {
  return {
    key: stableKey({ checkId: args.checkId, page: args.page.snapshot.url, unit: args.unit ?? "site" }),
    checkId: args.checkId,
    class: "verified",
    category: "trust-conversion",
    severity: args.severity,
    title: args.title,
    detail: args.detail,
    fixTemplateId: args.checkId,
    evidence: [
      {
        source: "fetch",
        url: args.page.snapshot.url,
        unit: args.unit ?? "discovered links",
        detail: "Absence is limited to identifiable links in the fetched HTML sample; document content and legal compliance were not assessed.",
        observedAt: args.page.snapshot.fetchedAt,
      },
    ],
  };
}

/** The homepage is the page every store is judged on, so findings anchor there. */
function anchorPage(pages: readonly ParsedPage[]): ParsedPage {
  return pages.find((page) => page.snapshot.kind === "home") ?? pages[0];
}

export const trustPolicyMissing: CheckDefinition = {
  id: "trust.policy.missing",
  category: "trust-conversion",
  class: "verified",
  severity: "major",
  weight: 2,
  tags: ["public"],
  requiredEvidence: ["fetch"],
  countUnit: "policy link type",
  ruleVersion: 2,
  fixTemplateId: "trust.policy.missing",
  applicability: (context) => context.pages.length > 0,
  evaluate: (context): CheckOutcome => {
    if (context.pages.length === 0) return unknown("inspected site", "no pages were inspected");

    const anchor = anchorPage(context.pages);
    const missing = POLICY_ROUTES.filter((policy) => !context.pages.some((page) => page.links.some((link) => {
      // Query parameters and hostnames are not policy-route evidence.
      const path = new URL(link.resolved).pathname;
      return !link.isExternal && (policy.pattern.test(path) || policy.pattern.test(link.text));
    })));
    return {
      status: missing.length ? "fail" : "pass",
      counts: { unit: "policy link type", inspected: POLICY_ROUTES.length, failed: missing.length, skipped: 0, unresolved: 0 },
      findings: missing.map((policy) => siteFinding({
          checkId: "trust.policy.missing",
          severity: "major",
          title: `No identifiable ${policy.label} policy link in fetched HTML`,
          detail: `No internal link matched this check's ${policy.label} path or label identifiers in the sampled fetched HTML. The policy may exist under other wording or be added by JavaScript; document existence, contents and legal compliance remain unverified.`,
          page: anchor,
          unit: `policy:${policy.kind}`,
        })),
    };
  },
};

export const trustContactMissing: CheckDefinition = {
  id: "trust.contact.missing",
  category: "trust-conversion",
  class: "verified",
  severity: "major",
  weight: 2,
  tags: ["public"],
  requiredEvidence: ["fetch"],
  countUnit: "inspected site",
  ruleVersion: 1,
  fixTemplateId: "trust.contact.missing",
  applicability: (context) => context.pages.length > 0,
  evaluate: (context): CheckOutcome => {
    if (context.pages.length === 0) return unknown("inspected site", "no pages were inspected");

    const anchor = anchorPage(context.pages);
    const hasContactRoute =
      context.pages.some((page) => page.links.some((link) => !link.isExternal && (CONTACT_LINK_PATTERN.test(new URL(link.resolved).pathname) || CONTACT_LINK_PATTERN.test(link.text)))) ||
      context.pages.some((page) => page.contactLinks.some((link) => /^(mailto:|tel:).+/i.test(link)));

    if (hasContactRoute) {
      return { status: "pass", counts: { unit: "inspected site", inspected: 1, failed: 0, skipped: 0, unresolved: 0 }, findings: [] };
    }

    return {
      status: "fail",
      counts: { unit: "inspected site", inspected: 1, failed: 1, skipped: 0, unresolved: 0 },
      findings: [
        siteFinding({
          checkId: "trust.contact.missing",
          severity: "major",
          title: "No contact route found on inspected pages",
          detail:
            "No contact page link, mailto link or telephone link was discovered on the sampled pages. Contact information may exist outside the inspected links.",
          page: anchor,
        }),
      ],
    };
  },
};

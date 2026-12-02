import type { AuditContext, CheckDefinition, CheckOutcome, Finding, LinkProbe } from "../types";
import { unknown } from "../registry";
import { stableKey } from "../stable-key";

/**
 * Link checks.
 *
 * The boundary that matters: only a definitive origin-not-found answer counts as
 * dead. A 403, a 405, a 429, a timeout or a 5xx is *not* proof that a destination
 * is gone, so those become unresolved — reported, never scored as broken.
 * Destinations left out of the probe sample (budget), excluded by robots.txt or
 * held back after the store rate-limited the scan were never requested: they
 * are skipped, not unknown. Pages the crawl fetched count as answered.
 */

const DEAD_STATUSES: Record<number, true> = { 404: true, 410: true };

function classify(probe: LinkProbe): "ok" | "dead" | "unresolved" | "skipped" {
  if (probe.blocked) return "skipped";
  if (probe.status === null) return "unresolved";
  if (DEAD_STATUSES[probe.status] === true) return "dead";
  if (probe.status >= 200 && probe.status < 400) return "ok";
  return "unresolved";
}

/**
 * Which page a destination was discovered on, and when that page was fetched.
 * Three checks need the same index, and evidence timestamps must come from the
 * recorded fetch rather than from the clock at evaluation time.
 */
export interface DestinationIndex {
  readonly pageByDestination: Map<string, string>;
  readonly observedAtByPage: Map<string, string>;
  readonly fallbackObservedAt: string;
}

function buildDestinationIndex(context: AuditContext): DestinationIndex {
  const pageByDestination = new Map<string, string>();
  const observedAtByPage = new Map<string, string>();
  let fallbackObservedAt = "";

  for (const page of context.pages) {
    observedAtByPage.set(page.snapshot.url, page.snapshot.fetchedAt);
    if (page.snapshot.fetchedAt > fallbackObservedAt) fallbackObservedAt = page.snapshot.fetchedAt;
    for (const link of page.links) {
      if (!link.isExternal && !pageByDestination.has(link.resolved)) {
        pageByDestination.set(link.resolved, page.snapshot.url);
      }
    }
  }

  return { pageByDestination, observedAtByPage, fallbackObservedAt };
}

function evidenceFor(
  index: DestinationIndex,
  destination: string,
  fallbackPage: string,
): { readonly page: string; readonly observedAt: string } {
  const page = index.pageByDestination.get(destination) ?? fallbackPage;
  return { page, observedAt: index.observedAtByPage.get(page) ?? index.fallbackObservedAt };
}

export const linkInternal404: CheckDefinition = {
  id: "link.internal.404",
  category: "links",
  class: "verified",
  severity: "critical",
  weight: 3,
  tags: ["public"],
  requiredEvidence: ["fetch"],
  countUnit: "internal link destination",
  ruleVersion: 2,
  fixTemplateId: "link.internal.404",
  applicability: (context) => context.pages.some((page) => page.links.some((link) => !link.isExternal)),
  evaluate: (context): CheckOutcome => {
    const internal = context.linkProbes.filter((probe) => probe.internal);
    if (internal.length === 0) return unknown("internal link destination", "no internal links were probed");

    const index = buildDestinationIndex(context);
    const destinations = new Set(context.pages.flatMap((page) => page.links.filter((link) => !link.isExternal).map((link) => link.resolved)));
    const findings: Finding[] = [];
    let failed = 0;
    let unresolved = 0;
    const probed = new Set(internal.map((probe) => probe.url));
    let skipped = [...destinations].filter((url) => !probed.has(url)).length;

    for (const probe of internal) {
      const verdict = classify(probe);
      if (verdict === "ok") continue;
      if (verdict === "skipped") {
        skipped += 1;
        continue;
      }
      if (verdict === "unresolved") {
        unresolved += 1;
        continue;
      }

      failed += 1;
      const { page, observedAt } = evidenceFor(index, probe.url, context.target);
      const sourcePages = context.pages.filter((entry) => entry.links.some((link) => !link.isExternal && link.resolved === probe.url));
      findings.push({
        key: stableKey({ checkId: "link.internal.404", page, unit: probe.url }),
        checkId: "link.internal.404",
        class: "verified",
        category: "links",
        severity: "critical",
        title: "Link destination does not exist",
        detail:
          "The server answered that this destination is gone. The same destination may be linked from several pages.",
        fixTemplateId: "link.internal.404",
        evidence: sourcePages.length === 0 ? [{ source: "fetch", url: page, unit: probe.url, statusCode: probe.status ?? undefined, observedAt }] : sourcePages.map((entry) => ({
            source: "fetch",
            url: entry.snapshot.url,
            unit: probe.url,
            detail: `HTTP ${probe.status}`,
            statusCode: probe.status ?? undefined,
            observedAt: entry.snapshot.fetchedAt,
          })),
      });
    }

    if (findings.length === 0 && unresolved > 0 && unresolved === destinations.size - skipped) {
      return unknown(
        "internal link destination",
        `all ${unresolved} probed destinations were inconclusive (throttled or unreachable)`,
      );
    }

    return {
      status: findings.length > 0 ? "fail" : "pass",
      counts: { unit: "internal link destination", inspected: destinations.size, failed, skipped, unresolved },
      findings,
    };
  },
};

export const linkRedirectChain: CheckDefinition = {
  id: "link.redirect.chain",
  category: "links",
  class: "verified",
  severity: "major",
  weight: 1,
  tags: ["public"],
  requiredEvidence: ["fetch"],
  countUnit: "internal link destination",
  ruleVersion: 2,
  fixTemplateId: "link.redirect.chain",
  applicability: (context) => context.pages.some((page) => page.links.some((link) => !link.isExternal)),
  evaluate: (context): CheckOutcome => {
    const internal = context.linkProbes.filter((probe) => probe.internal);
    if (internal.length === 0) return unknown("internal link destination", "no internal links were probed");

    const index = buildDestinationIndex(context);
    const findings: Finding[] = [];
    const destinations = new Set(context.pages.flatMap((page) => page.links.filter((link) => !link.isExternal).map((link) => link.resolved)));
    const answered = new Set(internal.filter((probe) => probe.status !== null).map((probe) => probe.url));
    const unresolved = internal.filter((probe) => probe.status === null && !probe.blocked).length;
    const skipped = [...destinations].filter((url) => !answered.has(url)).length - unresolved;

    for (const probe of internal) {
      if (probe.redirectChain.length <= 1) continue;
      const { page, observedAt } = evidenceFor(index, probe.url, context.target);
      findings.push({
        key: stableKey({ checkId: "link.redirect.chain", page, unit: probe.url }),
        checkId: "link.redirect.chain",
        class: "verified",
        category: "links",
        severity: "major",
        title: `Link passes through ${probe.redirectChain.length} redirects`,
        detail: probe.redirectChain.join(" -> "),
        fixTemplateId: "link.redirect.chain",
        evidence: [
          {
            source: "fetch",
            url: page,
            unit: probe.url,
            detail: probe.redirectChain.join(" -> "),
            observedAt,
          },
        ],
      });
    }

    return {
      status: findings.length > 0 ? "fail" : "pass",
      counts: { unit: "internal link destination", inspected: destinations.size, failed: findings.length, skipped, unresolved },
      findings,
    };
  },
};

export const linkExternalBroken: CheckDefinition = {
  id: "link.external.broken",
  category: "links",
  class: "verified",
  severity: "major",
  weight: 1,
  tags: ["public", "internal"],
  requiredEvidence: ["fetch"],
  countUnit: "outbound link destination",
  ruleVersion: 2,
  fixTemplateId: "link.external.broken",
  applicability: (context) => context.pages.some((page) => page.links.some((link) => link.isExternal)),
  evaluate: (context): CheckOutcome => {
    const external = context.linkProbes.filter((probe) => !probe.internal);
    if (external.length === 0) return unknown("outbound link destination", "Discovered outbound links were not probed");

    const index = buildDestinationIndex(context);
    const findings: Finding[] = [];
    const destinations = new Set(context.pages.flatMap((page) => page.links.filter((link) => link.isExternal).map((link) => link.resolved)));
    let unresolved = 0;
    const probed = new Set(external.map((probe) => probe.url));
    let skipped = [...destinations].filter((url) => !probed.has(url)).length;

    for (const probe of external) {
      const verdict = classify(probe);
      if (verdict === "ok") continue;
      if (verdict === "skipped") {
        skipped += 1;
        continue;
      }
      if (verdict === "unresolved") {
        unresolved += 1;
        continue;
      }
      findings.push({
        key: stableKey({ checkId: "link.external.broken", page: context.target, unit: probe.url }),
        checkId: "link.external.broken",
        class: "verified",
        category: "links",
        severity: "major",
        title: "Outbound link does not resolve",
        detail: "Third-party destinations change without notice; confirm the link is still intended.",
        fixTemplateId: "link.external.broken",
        evidence: [
          {
            source: "fetch",
            url: context.target,
            unit: probe.url,
            statusCode: probe.status ?? undefined,
            detail: `HTTP ${probe.status}`,
            observedAt: index.fallbackObservedAt,
          },
        ],
      });
    }

    return {
      status: findings.length > 0 ? "fail" : "pass",
      counts: { unit: "outbound link destination", inspected: destinations.size, failed: findings.length, skipped, unresolved },
      findings,
    };
  },
};

export const linkNavigationEmpty: CheckDefinition = {
  id: "link.navigation.empty", category: "links", class: "verified", severity: "minor", weight: 0,
  tags: ["public", "internal"], requiredEvidence: ["fetch"], countUnit: "inspected navigation link", ruleVersion: 1, fixTemplateId: "link.navigation.empty",
  applicability: (context) => context.pages.length > 0,
  evaluate: (context) => {
    const findings = context.pages.flatMap((page) => (page.emptyNavigationLinks ?? []).map((link): Finding => ({
      key: stableKey({ checkId: "link.navigation.empty", page: page.snapshot.url, unit: link.selector }),
      checkId: "link.navigation.empty", class: "verified", category: "links", severity: "minor",
      title: "Navigation anchor has no page destination",
      detail: "This fetched navigation anchor has a missing, empty or hash-only href. Review its interaction; a JavaScript handler may provide behavior.",
      fixTemplateId: "link.navigation.empty",
      evidence: [{ source: "fetch", url: page.snapshot.url, unit: link.selector, selector: link.selector, snippet: `href=${JSON.stringify(link.href)} text=${JSON.stringify(link.text)}`, observedAt: page.snapshot.fetchedAt }],
    })));
    return { status: findings.length ? "fail" : "pass", counts: { unit: "inspected navigation link", inspected: context.pages.reduce((sum, page) => sum + page.links.length + (page.emptyNavigationLinks?.length ?? 0), 0), failed: findings.length, skipped: 0, unresolved: 0 }, findings };
  },
};

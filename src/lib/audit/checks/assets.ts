import type { CheckDefinition, CheckOutcome, Finding } from "../types";
import { unknown } from "../registry";
import { stableKey } from "../stable-key";

/**
 * Asset checks. An image that fails to decode or that the server reports as gone
 * is a broken image; a lazy image that was never requested, or a probe that was
 * throttled, is unresolved — the audit does not claim to know.
 */

const DEAD_STATUSES: Record<number, true> = { 404: true, 410: true };

export const assetImageBroken: CheckDefinition = {
  id: "asset.image.broken",
  category: "links",
  class: "verified",
  severity: "critical",
  weight: 2,
  tags: ["public"],
  requiredEvidence: ["fetch"],
  countUnit: "image source",
  ruleVersion: 2,
  fixTemplateId: "asset.image.broken",
  applicability: (context) => context.pages.some((page) => page.images.some((image) => /^https?:\/\//i.test(image.resolvedSrc))),
  evaluate: (context): CheckOutcome => {
    if (context.assetProbes.length === 0) return unknown("image source", "no image sources were found to probe");

    const index = new Map<string, { page: string; observedAt: string; selector: string; alt: string | null }>();
    for (const page of context.pages) {
      for (const image of page.images) {
        if (!/^https?:\/\//i.test(image.resolvedSrc)) continue;
        if (!index.has(image.resolvedSrc)) {
          index.set(image.resolvedSrc, {
            page: page.snapshot.url,
            observedAt: page.snapshot.fetchedAt,
            selector: image.selector,
            alt: image.alt,
          });
        }
      }
    }

    const findings: Finding[] = [];
    let failed = 0;
    let unresolved = 0;
    // Sources outside the probe sample, or excluded by robots.txt, were never requested.
    const probed = new Set(context.assetProbes.map((probe) => probe.url));
    let skipped = [...index.keys()].filter((url) => !probed.has(url)).length;

    for (const probe of context.assetProbes) {
      const origin = index.get(probe.url);
      if (probe.blocked) {
        skipped += 1;
        continue;
      }
      if (probe.status === null) {
        unresolved += 1;
        continue;
      }
      if (DEAD_STATUSES[probe.status] !== true) {
        if (probe.status < 200 || probe.status >= 400) unresolved += 1;
        continue;
      }

      failed += 1;
      findings.push({
        key: stableKey({ checkId: "asset.image.broken", page: origin?.page ?? context.target, unit: probe.url }),
        checkId: "asset.image.broken",
        class: "verified",
        category: "links",
        severity: "critical",
        title: "Image does not exist",
        detail: origin?.alt
          ? `The image resource returned HTTP ${probe.status}. Its declared alt text is "${origin.alt}".`
          : "The server answered that this image is gone.",
        fixTemplateId: "asset.image.broken",
        evidence: [
          {
            source: "fetch",
            url: origin?.page ?? context.target,
            unit: probe.url,
            selector: origin?.selector,
            detail: `HTTP ${probe.status}`,
            statusCode: probe.status,
            observedAt: origin?.observedAt ?? "",
          },
        ],
      });
    }

    if (findings.length === 0 && unresolved > 0 && unresolved === index.size - skipped) {
      return unknown(
        "image source",
        `all ${context.assetProbes.length} image probes were inconclusive (lazy, blocked or unreachable)`,
      );
    }

    return {
      status: findings.length > 0 ? "fail" : "pass",
      counts: {
        unit: "image source",
        inspected: index.size,
        failed,
        skipped,
        unresolved,
      },
      findings,
    };
  },
};

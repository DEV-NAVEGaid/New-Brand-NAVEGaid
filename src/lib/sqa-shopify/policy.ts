import type { AuditReport } from "@/lib/audit/types";
import type { FindingHistory, ShopifyTenant, ScanTier } from "./types";
import { SqaError } from "./security";

export function usagePeriod(tenant: ShopifyTenant, nowMs: number): string {
  if (tenant.plan !== "free" && tenant.subscriptionStatus === "ACTIVE" && tenant.billingPeriodEndMs && tenant.billingPeriodEndMs > nowMs) {
    return `subscription:${tenant.subscriptionId}:${tenant.billingPeriodEndMs}`;
  }
  return new Date(nowMs).toISOString().slice(0, 7);
}

/** Configured paid visual quota; null when the deployment has not set one. */
export function visualLimit(plan: ShopifyTenant["plan"]): number | null {
  const limit = Number(process.env[plan === "starter" ? "SQA_STARTER_VISUAL_LIMIT" : "SQA_PROFESSIONAL_VISUAL_LIMIT"]);
  return Number.isSafeInteger(limit) && limit >= 1 ? limit : null;
}

export function assertScanAllowed(tenant: ShopifyTenant, tier: ScanTier, nowMs: number, visualReady = false): { period: string; used: number } {
  if (!tenant.installed) throw new SqaError(401, "Install SQA for this shop first.");
  if (tenant.activeScanId) throw new SqaError(409, "A scan is already active for this shop.");
  const period = usagePeriod(tenant, nowMs);
  const used = tenant.usageMonth === period ? tenant.scansUsed : 0;
  const paid = tenant.plan !== "free" && tenant.subscriptionStatus === "ACTIVE" && Boolean(tenant.billingPeriodEndMs && tenant.billingPeriodEndMs > nowMs);
  if (tier === "visual") {
    if (!paid) throw new SqaError(402, "Visual review requires an active paid Shopify subscription.");
    if (!visualReady) throw new SqaError(503, "Visual review is unavailable: screenshot and vision execution are not configured. No quota has been consumed.");
  }
  if (!paid && used >= 10) throw new SqaError(429, "The free plan allows 10 deterministic scans per calendar month.");
  if (paid) {
    if (tier === "visual") {
      const limit = visualLimit(tenant.plan);
      if (!limit) throw new SqaError(503, "Visual scan quotas have not been configured.");
      if ((tenant.usageMonth === period ? tenant.visualUsed : 0) >= limit) throw new SqaError(429, "This subscription's visual quota has been reached.");
    }
  }
  return { period, used };
}

/** An absent issue is resolved only after all its locations were inspected by a completed check. */
export function reconcileFindings(previous: readonly FindingHistory[], report: AuditReport, rulesSignature = "", inspectedThemeKeys: readonly string[] = []): FindingHistory[] {
  const known = new Map(previous.map((history) => [history.key, history]));
  const current = new Set(report.findings.map((finding) => finding.key));
  const updates: FindingHistory[] = report.findings.map((finding) => {
    const old = known.get(finding.key);
    return {
      key: finding.key,
      finding,
      state: old ? old.lastSeenScanId === report.auditId ? old.state : "recurring" : "new",
      firstSeenAt: old?.firstSeenAt ?? report.finishedAt,
      lastSeenAt: report.finishedAt,
      lastSeenScanId: report.auditId,
      resolvedAt: null,
      dismissed: old?.dismissed ?? false,
      dismissedAt: old?.dismissedAt ?? null,
      dismissalReason: old?.dismissalReason ?? null,
      ruleVersion: report.checks.find((check) => check.checkId === finding.checkId)?.ruleVersion,
      rulesSignature,
    };
  });
  const inspected = new Set([...(report.coverage.inspectedUrls ?? []), ...inspectedThemeKeys]);
  for (const old of previous) {
    if (current.has(old.key) || old.state === "resolved") continue;
    const result = report.checks.find((check) => check.checkId === old.finding.checkId);
    if (!result || old.ruleVersion !== result.ruleVersion || old.rulesSignature !== rulesSignature || !["pass", "fail"].includes(result.status) || result.counts.unresolved > 0 || result.counts.skipped > 0 || report.coverage.truncated || report.coverage.pagesSkipped.length > 0) continue;
    if (!old.finding.evidence.length || !old.finding.evidence.every((evidence) => inspected.has(evidence.url))) continue;
    updates.push({ ...old, state: "resolved", resolvedAt: report.finishedAt });
  }
  return updates;
}

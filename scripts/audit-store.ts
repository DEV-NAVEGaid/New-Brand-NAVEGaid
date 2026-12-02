import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { parseArgs } from "node:util";
import { createNodeFetcher } from "../src/lib/audit/fetcher";
import { createPsiRenderer } from "../src/lib/audit/psi";
import { runAudit, PUBLIC_BUDGET } from "../src/lib/audit/runner";
import { canonicalPageIdentity } from "../src/lib/audit/stable-key";
import { validateTarget } from "../src/lib/audit/targets";

/** 0 = verified gate passed, 1 = critical finding, 2 = required coverage incomplete. */
async function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    help: { type: "boolean" }, manifest: { type: "string" }, output: { type: "string" },
    pages: { type: "string", default: "40" }, json: { type: "boolean" },
  } });
  if (values.help || positionals.length !== 1) {
    console.log("Usage: npm run sqa:audit -- <domain> [--manifest urls.txt] [--pages 40] [--output report.json] [--json]\nExit codes: 0 no verified critical issues and required checks complete; 1 critical issues; 2 incomplete or infrastructure failure.");
    process.exitCode = values.help ? 0 : 2;
    return;
  }
  if (existsSync(".env.local")) loadEnvFile(".env.local");
  const maxPages = Number(values.pages);
  if (!Number.isSafeInteger(maxPages) || maxPages < 1 || maxPages > 10_000) throw new Error("--pages must be between 1 and 10000");
  const seeds = values.manifest
    ? (await readFile(values.manifest, "utf8")).split(/\r?\n/).map((url) => url.trim()).filter((url) => url && !url.startsWith("#"))
    : undefined;
  const now = () => new Date();
  const userAgent = "NAVEGaidAuditBot/1.0 (+https://www.navegaid.com/en/apps/shopify-qa-scanner)";
  const fetcher = createNodeFetcher({ userAgent, timeoutMs: 10_000 });
  const target = validateTarget(positionals[0]);
  if (!target.ok) throw new Error(target.reason);
  const manifest = [...new Set((seeds ?? []).map((seed) => {
    const url = new URL(seed, target.origin);
    if (url.origin !== target.origin) throw new Error("Manifest URLs must belong to the audited store");
    return canonicalPageIdentity(url.toString());
  }))];
  const browser = process.env.STORE_AUDIT_BROWSER_ENABLED === "1"
    ? await (await import("../src/lib/store-audit/browser")).createBrowserAuditRenderer({ target: target.origin, fetcher, userAgent })
    : undefined;
  let report;
  try {
    report = await runAudit({
    auditId: crypto.randomUUID(), target: positionals[0], userAgent, seeds,
    selection: { tags: ["internal"], findingClass: "verified" },
    budget: { ...PUBLIC_BUDGET, maxPages },
    capabilities: {
      fetcher, now,
      renderEvidence: browser?.renderEvidence ?? (process.env.PAGESPEED_API_KEY ? createPsiRenderer({ apiKey: process.env.PAGESPEED_API_KEY, now, timeoutMs: 60_000 }) : undefined),
    },
    });
  } finally {
    await browser?.close();
  }
  const inspected = new Set(report.coverage.inspectedUrls?.map(canonicalPageIdentity));
  const missingManifest = manifest.filter((url) => !inspected.has(url));
  if (values.output) await writeFile(values.output, JSON.stringify(report, null, 2) + "\n", "utf8");
  if (values.json) console.log(JSON.stringify(report, null, 2));
  else {
    console.log(`Shopify QA Scanner: ${report.target}\nInspected ${report.coverage.pagesInspected} pages. Health score: ${report.score.value ?? "incomplete"}${report.score.value !== null && !report.score.eligible ? " (partial)" : ""}.`);
    for (const finding of report.findings) console.log(`${finding.severity.toUpperCase()} ${finding.title}\n  ${finding.evidence.map(({ url }) => url).join("\n  ")}`);
    if (!report.score.eligible) console.log(`Required coverage incomplete: ${report.score.reason}`);
    if (missingManifest.length) console.log(`Manifest coverage incomplete: ${missingManifest.length} required URLs were not inspected.`);
  }
  process.exitCode = report.findings.some((finding) => finding.class === "verified" && finding.severity === "critical") ? 1 : report.score.eligible && !missingManifest.length ? 0 : 2;
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Audit failed");
  process.exitCode = 2;
});

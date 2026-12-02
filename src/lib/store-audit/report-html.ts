import { fixTemplate } from "@/lib/audit/fix-templates";
import { CATEGORY_LABELS, type AuditReport, type Finding } from "@/lib/audit/types";

const escape = (value: string | number) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

function findingHtml(finding: Finding, locale: "en" | "de", verified: boolean): string {
  const fix = verified ? fixTemplate(finding.fixTemplateId ?? finding.checkId, locale) : null;
  return `<article><h3>${escape(finding.title)}</h3><p>${escape(finding.severity)} · ${escape(CATEGORY_LABELS[finding.category])} · ${escape(finding.checkId)}</p>
    ${finding.detail ? `<p>${escape(finding.detail)}</p>` : ""}
    ${!verified ? `<p><strong>Possible issue, review this.</strong> ${escape(finding.reviewLabel ?? "AI-assisted observation; not a verified defect.")}</p>` : ""}
    ${finding.evidence.map((evidence) => `<dl><dt>URL</dt><dd>${escape(evidence.url)}</dd><dt>Evidence</dt><dd>${escape(evidence.unit)}${evidence.detail ? ` — ${escape(evidence.detail)}` : ""}</dd>
      <dt>Source / observed</dt><dd>${escape(evidence.source)} / ${escape(evidence.observedAt)}</dd>
      ${evidence.selector ? `<dt>Selector</dt><dd>${escape(evidence.selector)}</dd>` : ""}
      ${evidence.snippet ? `<dt>Snippet</dt><dd><pre>${escape(evidence.snippet)}</pre></dd>` : ""}
      ${evidence.statusCode !== undefined ? `<dt>HTTP status</dt><dd>${escape(evidence.statusCode)}</dd>` : ""}
      ${evidence.viewport ? `<dt>Viewport</dt><dd>${escape(evidence.viewport)}</dd>` : ""}
      ${evidence.locale ? `<dt>Locale</dt><dd>${escape(evidence.locale)}</dd>` : ""}
      ${evidence.sourceLocation ? `<dt>Source location</dt><dd>${escape(evidence.sourceLocation.url)}:${escape(evidence.sourceLocation.line ?? "")}:${escape(evidence.sourceLocation.column ?? "")}</dd>` : ""}</dl>`).join("")}
    ${fix ? `<h4>${escape(fix.title)}</h4><ol>${fix.steps.map((step) => `<li>${escape(step)}</li>`).join("")}</ol>` : verified ? `<p>Review the evidence at the listed location, correct the reported condition and re-run this check.</p>` : ""}</article>`;
}

/** Complete export: no UI finding caps, no scripts, no external assets. */
export function renderAuditReportHtml(report: AuditReport, locale: "en" | "de"): string {
  const verified = report.findings.filter((finding) => finding.class === "verified");
  const unknown = report.checks.filter((check) => check.class === "verified" && (check.status === "unknown" || check.counts.unresolved > 0));
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>SQA — Shopify QA Scanner report</title>
  <style>body{font-family:Arial,sans-serif;background:#faf9f6;color:#142924;margin:0;padding:40px;line-height:1.5}main{max-width:1000px;margin:auto}h1{font-size:36px}h2{margin-top:40px}article{border:1px solid #d7ddd8;background:#fff;border-radius:12px;padding:24px;margin:20px 0}p,dd,li{overflow-wrap:anywhere}dl{display:grid;grid-template-columns:150px 1fr;gap:8px}dt{font-weight:700}dd{margin:0}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:10px;border-bottom:1px solid #d7ddd8}@media print{body{background:white;padding:0;font-size:11pt}h2,h3,h4{break-after:avoid}article{border-radius:0}dl,li,tr{break-inside:avoid}thead{display:table-header-group}}</style></head><body><main>
  <h1>SQA — Shopify QA Scanner</h1><p>${escape(report.target)}</p><p>Completed ${escape(report.finishedAt)} · Audit ${escape(report.auditId)}</p>
  <h2>${report.score.value !== null ? `Store health score ${escape(report.score.value)}/100${report.score.eligible ? "" : " (partial)"}` : "Audit incomplete — score unavailable"}</h2>${report.score.reason ? `<p>${escape(report.score.reason)}</p>` : ""}
  <p>${escape(report.coverage.pagesInspected)} pages inspected of ${escape(report.coverage.pagesDiscovered)} discovered. ${report.coverage.truncated ? "Crawl budget reached: this is a sample, not full-catalogue coverage." : "Findings apply only to inspected pages."}</p>
  <p>Robots: ${escape(report.coverage.robots.reason ?? (report.coverage.robots.fetched ? "fetched" : "unavailable"))}</p>
  ${report.coverage.notes.map((note) => `<p>${escape(note)}</p>`).join("")}
  <h2>Deterministic findings (${verified.length})</h2><p>Verified observations with recorded evidence. No AI observations contribute to the score.</p>
  ${verified.map((finding) => findingHtml(finding, locale, true)).join("") || "<p>No verified findings in the inspected sample. Review unknown coverage below.</p>"}
  <h2>Check coverage</h2><table><thead><tr><th>Check</th><th>Status</th><th>Inspected / failed / unresolved</th></tr></thead><tbody>${report.checks.filter((check) => check.class === "verified").map((check) => `<tr><td>${escape(check.checkId)}</td><td>${escape(check.status)}</td><td>${escape(check.counts.inspected)} / ${escape(check.counts.failed)} / ${escape(check.counts.unresolved)} ${escape(check.counts.unit)}</td></tr>`).join("")}</tbody></table>
  <h2>Unknown or incomplete checks (${unknown.length})</h2>${unknown.map((check) => `<p><strong>${escape(check.checkId)}</strong>: ${escape(check.unknownReason ?? `${check.counts.unresolved} unresolved ${check.counts.unit}; no pass established for these units.`)}</p>`).join("") || "<p>No unresolved check outcomes recorded.</p>"}
  ${report.coverage.pagesSkipped.length ? `<h3>Skipped pages</h3><ul>${report.coverage.pagesSkipped.map((page) => `<li>${escape(page.url)} — ${escape(page.reason)}</li>`).join("")}</ul>` : ""}
  ${report.coverage.failedRenderPages?.length ? `<h3>Render failures</h3><ul>${report.coverage.failedRenderPages.map((page) => `<li>${escape(page.url)} — ${escape(page.reason)}</li>`).join("")}</ul>` : ""}
  <h2>AI-assisted observations — possible issues, review these</h2><p>AI review status: ${escape(report.aiStatus)}. These suggestions are separate from verified findings and the health score.</p>
  ${report.aiFindings.filter((finding) => finding.class === "ai").map((finding) => findingHtml(finding, locale, false)).join("") || "<p>No AI observations are available. This does not establish that the storefront has no visual or copy problems.</p>"}
  </main></body></html>`;
}

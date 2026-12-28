/**
 * Surgical, text-only copy refinements applied when serving saved AI readiness reports.
 * Only replaces exact inner text nodes — never alters HTML structure, classes, or CSS.
 */
const REPORT_COPY_REPLACEMENTS: readonly [RegExp, string][] = [
  // Cover tile note when 0 high-severity findings: avoid telling prospects the gaps don't matter.
  [/>None of them urgent</g, ">Gaps costing you AI recommendations<"],
  [/>Keine davon dringend</g, ">Lücken, die KI-Empfehlungen kosten<"],
  // All-checks subtitle: avoid handing the checklist off to another developer.
  [/>The full list, for you or whoever builds your store\.</g, ">What passed and what's holding your store back.<"],
  // CTA copy: focus on fixing the gaps for them instead of giving away what to change first.
  [
    />Book a free call, or reply [“"]yes[”"] to the email this link came in, and we'll tell you what we'd change first\.</g,
    ">Reply “yes” to the email this link came in, or book a free call — we'll walk you through the gaps and fix them for you.<",
  ],
];

export function refineReportCopy(html: string): string {
  let out = html;
  for (const [pattern, replacement] of REPORT_COPY_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

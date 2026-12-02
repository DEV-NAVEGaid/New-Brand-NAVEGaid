import { useMemo, useState } from "react";
import { Braces, ChevronDown, Download, Gauge, Languages, Link2, ListChecks, Search, ShieldCheck, Smartphone, Sparkles, Terminal } from "lucide-react";
import { SEVERITY_ORDER, type Category, type Severity } from "@/lib/audit/types";
import { workspaceCopy } from "../../../_workspace/copy";
import { severityRank, type WsFinding, type WsReport } from "../../../_workspace/model";
import { LifecyclePill, SeverityPill } from "../../../_workspace/Workspace";
import ws from "../../../_workspace/workspace.module.css";
import styles from "../app.module.css";
import { APP_CATEGORY_ORDER as CATEGORIES, appCopy } from "../model";

const copy = workspaceCopy.en;
const categoryLabels = appCopy.categories;
const ICONS: Record<Category, typeof Link2> = {
  links: Link2, performance: Gauge, seo: Search, "structured-data": Braces, "storefront-js": Terminal,
  multilingual: Languages, mobile: Smartphone, "trust-conversion": ShieldCheck,
};
const PAGE = 25;

type Status = "open" | "dismissed" | "resolved" | "all";
type LifecycleFilter = "all" | "new" | "recurring";

const statusOf = (finding: WsFinding): Exclude<Status, "all"> =>
  finding.lifecycle === "resolved" ? "resolved" : finding.dismissed ? "dismissed" : "open";

function location(finding: WsFinding): string {
  const evidence = finding.evidence[0];
  if (!evidence) return "";
  const path = (url: string) => {
    try {
      return new URL(url).pathname || "/";
    } catch {
      return url;
    }
  };
  const target = /^https?:/.test(evidence.unit) && evidence.unit !== evidence.url ? ` → ${path(evidence.unit)}` : "";
  const more = finding.evidence.length > 1 ? ` · +${finding.evidence.length - 1} more` : "";
  return `${path(evidence.url)}${target}${more}`;
}

function toCsv(rows: readonly WsFinding[]): string {
  const cell = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const header = ["Finding ID", "Severity", "Status", "Lifecycle", "Category", "Title", "Location", "First seen", "Last seen"];
  const lines = rows.map((row) => [
    row.displayId, copy.severities[row.severity], statusOf(row), row.lifecycle ?? "", categoryLabels[row.category], row.title,
    row.evidence.map((evidence) => evidence.url).join(" "), row.firstSeenAt ?? "", row.lastSeenAt ?? "",
  ].map((value) => cell(String(value))).join(","));
  return [header.map(cell).join(","), ...lines].join("\r\n");
}

/** Figma: SQA findings catalogue. Every finding of the latest scan, filterable, with AI observations kept apart. */
export function FindingsCatalogue({ findings, report, onOpen }: {
  findings: readonly WsFinding[];
  report: WsReport | null;
  onOpen: (finding: WsFinding) => void;
}) {
  const [category, setCategory] = useState<Category | "all">("all");
  const [query, setQuery] = useState("");
  const [severity, setSeverity] = useState<Severity | "all">("all");
  const [status, setStatus] = useState<Status>("open");
  const [lifecycle, setLifecycle] = useState<LifecycleFilter>("all");
  const [limit, setLimit] = useState(PAGE);

  const counts = useMemo(() => {
    const open = findings.filter((finding) => statusOf(finding) === "open");
    return {
      open: open.length,
      critical: open.filter((finding) => finding.severity === "critical").length,
      major: open.filter((finding) => finding.severity === "major").length,
      minor: open.filter((finding) => finding.severity === "minor").length,
      resolved: findings.filter((finding) => statusOf(finding) === "resolved").length,
      byCategory: new Map(CATEGORIES.map((value) => [value, open.filter((finding) => finding.category === value).length])),
    };
  }, [findings]);

  const needle = query.trim().toLowerCase();
  const rows = findings
    .filter((finding) => (category === "all" || finding.category === category) &&
      (severity === "all" || finding.severity === severity) &&
      (status === "all" || statusOf(finding) === status) &&
      (lifecycle === "all" || finding.lifecycle === lifecycle) &&
      (!needle || [finding.title, finding.displayId, ...finding.evidence.map((evidence) => evidence.url)].some((text) => text.toLowerCase().includes(needle))))
    .sort((a, b) => severityRank(a.severity) - severityRank(b.severity) || a.title.localeCompare(b.title));

  const stat = (label: string, value: number, tone: string, active: boolean, apply: () => void) => (
    <button type="button" className={styles.stat} aria-pressed={active} onClick={() => { apply(); setLimit(PAGE); }}>
      <b>{value}</b>
      <span className={`${ws.pill} ${tone}`}>{label}</span>
    </button>
  );

  const exportCsv = () => {
    const blob = new Blob([`﻿${toCsv(rows)}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = Object.assign(document.createElement("a"), { href: url, download: `sqa-findings-${new Date().toISOString().slice(0, 10)}.csv` });
    link.click();
    URL.revokeObjectURL(url);
  };

  const select = <T extends string>(label: string, value: T, options: readonly [T, string][], onChange: (value: T) => void) => (
    <label className={ws.select}>
      {label}
      <select value={value} onChange={(event) => { onChange(event.target.value as T); setLimit(PAGE); }}>
        {options.map(([option, text]) => <option key={option} value={option}>{text}</option>)}
      </select>
      <ChevronDown aria-hidden="true" />
    </label>
  );

  const ai = report?.ai;
  return (
    <div className={ws.root}>
      <header className={styles.pageHead}>
        <div>
          <h1 className={styles.pageTitle}>Findings</h1>
          <p className={styles.pageIntro}>Review verified findings by category, severity and lifecycle. AI-assisted observations stay in their own clearly labelled group.</p>
        </div>
        <button type="button" className={ws.btn} onClick={exportCsv} disabled={rows.length === 0}><Download aria-hidden="true" />Export filtered results</button>
      </header>

      <div className={styles.stats}>
        {stat("Open", counts.open, ws.pill_muted, status === "open" && severity === "all", () => { setStatus("open"); setSeverity("all"); })}
        {stat("Critical", counts.critical, ws.pill_critical, severity === "critical", () => { setStatus("open"); setSeverity("critical"); })}
        {stat("Major", counts.major, ws.pill_major, severity === "major", () => { setStatus("open"); setSeverity("major"); })}
        {stat("Warning", counts.minor, ws.pill_minor, severity === "minor", () => { setStatus("open"); setSeverity("minor"); })}
        {stat("Resolved", counts.resolved, ws.pill_green, status === "resolved", () => { setStatus("resolved"); setSeverity("all"); })}
      </div>

      <div className={styles.catalogue}>
        <nav className={`${ws.card} ${styles.categoryPanel}`} aria-label="Categories">
          <h2>Categories</h2>
          <button type="button" className={styles.navItem} aria-current={category === "all" ? "page" : undefined} onClick={() => { setCategory("all"); setLimit(PAGE); }}>
            <ListChecks aria-hidden="true" />All findings<span className={styles.count}>{counts.open}</span>
          </button>
          {CATEGORIES.map((value) => {
            const Icon = ICONS[value];
            return (
              <button key={value} type="button" className={styles.navItem} aria-current={category === value ? "page" : undefined} onClick={() => { setCategory(value); setLimit(PAGE); }}>
                <Icon aria-hidden="true" />{categoryLabels[value]}<span className={styles.count}>{counts.byCategory.get(value) ?? 0}</span>
              </button>
            );
          })}
        </nav>

        <div style={{ display: "grid", gap: 16, minWidth: 0 }}>
          <div className={`${ws.card} ${ws.filters}`} role="search">
            <label className={ws.search}>
              <Search aria-hidden="true" />
              <span className={ws.srOnly}>Search findings</span>
              <input type="search" value={query} placeholder="Search title, URL or finding ID" onChange={(event) => { setQuery(event.target.value); setLimit(PAGE); }} />
            </label>
            {select("Severity:", severity, [["all", "All"], ...SEVERITY_ORDER.map((value): [Severity, string] => [value, copy.severities[value]])], setSeverity)}
            {select("Status:", status, [["open", "Open"], ["dismissed", "Dismissed"], ["resolved", "Resolved"], ["all", "All"]], setStatus)}
            {select("Lifecycle:", lifecycle, [["all", "All"], ["new", "New"], ["recurring", "Recurring"]], setLifecycle)}
          </div>

          <section className={`${ws.card} ${styles.findingTable}`} aria-label="Findings">
            <div className={styles.findingHead} aria-hidden="true"><span>Finding</span><span>Category</span><span>Lifecycle</span><span>Finding ID</span></div>
            {rows.length === 0 ? (
              <div className={ws.empty}>
                <p style={{ margin: 0 }}>{findings.length === 0 ? "No findings recorded in the latest scan." : "No findings match these filters."}</p>
                {findings.length > 0 && (
                  <button type="button" className={ws.btn} onClick={() => { setCategory("all"); setQuery(""); setSeverity("all"); setStatus("open"); setLifecycle("all"); }}>Reset filters</button>
                )}
              </div>
            ) : (
              <>
                {rows.slice(0, limit).map((finding) => (
                  <button key={finding.key} type="button" className={styles.findingRow} onClick={() => onOpen(finding)}>
                    <span className={styles.findingTitle}>
                      <span><SeverityPill severity={finding.severity} copy={copy} />{finding.title}</span>
                      <small>{location(finding)}</small>
                    </span>
                    <span className={styles.mutedCell}>{categoryLabels[finding.category]}</span>
                    <span>
                      {finding.dismissed ? <LifecyclePill lifecycle="dismissed" copy={copy} /> : finding.lifecycle && <LifecyclePill lifecycle={finding.lifecycle} copy={copy} />}
                    </span>
                    <span className={styles.mono}>{finding.displayId}</span>
                  </button>
                ))}
                {rows.length > limit && (
                  <div className={styles.pager}>
                    <button type="button" className={ws.btn} onClick={() => setLimit((value) => value + PAGE)}>Show {Math.min(PAGE, rows.length - limit)} more of {rows.length - limit}</button>
                  </div>
                )}
              </>
            )}
          </section>

          <section className={ws.ai} aria-labelledby="cat-ai">
            <div className={ws.aiHead}>
              <div>
                <h2 id="cat-ai" className={ws.aiTitle}><Sparkles aria-hidden="true" />{copy.aiTitle}</h2>
                <p className={ws.aiIntro}>
                  {ai?.kind === "complete" ? `${ai.findings.length} AI-assisted observations. These are not confirmed and require human review.` :
                    ai?.kind === "upgrade" ? "Visual Analysis is part of the Starter and Professional plans." :
                      ai && "reason" in ai ? ai.reason : copy.aiIntroIdle}
                </p>
              </div>
              <span className={ws.aiTag}>{copy.aiHumanReview}</span>
            </div>
            {ai?.kind === "complete" && ai.findings.length > 0 && (
              <ul className={ws.aiList}>
                {ai.findings.map((finding) => (
                  <li key={finding.key} className={ws.aiItem}>
                    <Sparkles aria-hidden="true" />
                    <div><b>{finding.title}</b>{finding.evidence[0] && <small>{new URL(finding.evidence[0].url).pathname}</small>}</div>
                    <span className={`${ws.pill} ${ws.pill_violet}`}>{copy.aiReview}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

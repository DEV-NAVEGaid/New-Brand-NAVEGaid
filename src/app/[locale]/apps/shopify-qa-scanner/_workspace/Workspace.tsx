import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ChevronDown,
  CircleAlert,
  CircleCheck,
  Download,
  ExternalLink,
  FileDown,
  FileText,
  GitCompareArrows,
  History,
  Info,
  Link2Off,
  Lock,
  Maximize2,
  RefreshCw,
  ScanSearch,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Terminal,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import type { FixTemplate } from "@/lib/audit/fix-templates";
import { SEVERITY_ORDER, type Category, type FindingEvidence, type Severity } from "@/lib/audit/types";
import type { AuditLocale } from "../copy";
import type { WorkspaceCopy } from "./copy";
import {
  fill,
  formatDate,
  formatDateTime,
  formatDuration,
  formatNumber,
  checkedCount,
  isChecked,
  nextSteps,
  openCount,
  scoreTone,
  type Lifecycle,
  type WsCheck,
  type WsFinding,
  type WsReport,
} from "./model";
import styles from "./workspace.module.css";

type LifecycleFilter = "all" | "open" | "passed" | "new" | "recurring" | "unknown";

/** What the focused-finding cards show: one check (workspace) or one finding (app detail page). */
export interface FocusSubject {
  readonly title: string;
  readonly summary: string;
  readonly severity: Severity;
  readonly status: WsCheck["status"];
  readonly lifecycle: Lifecycle | null;
  readonly dismissed: boolean;
  readonly displayId: string;
  readonly firstSeenAt: string | null;
  readonly lastSeenAt: string | null;
  readonly locations: readonly { readonly url: string; readonly label: string }[];
  readonly evidence: FindingEvidence | null;
  readonly fix: FixTemplate | null;
}

const REASONS: Record<number, string> = {
  200: "OK", 301: "Moved Permanently", 302: "Found", 307: "Temporary Redirect", 308: "Permanent Redirect",
  400: "Bad Request", 401: "Unauthorized", 403: "Forbidden", 404: "Not Found", 410: "Gone",
  429: "Too Many Requests", 500: "Internal Server Error", 502: "Bad Gateway", 503: "Service Unavailable", 504: "Gateway Timeout",
};

/** "/products/alpine-shell" → "Alpine shell"; "/" → "Homepage". */
export function locationLabel(url: string): string {
  try {
    const { pathname } = new URL(url);
    const last = pathname.split("/").filter(Boolean).pop();
    if (!last) return "Homepage";
    const words = decodeURIComponent(last).replace(/\.[a-z]+$/i, "").replace(/[-_]+/g, " ").trim();
    return words ? words[0].toUpperCase() + words.slice(1) : pathname;
  } catch {
    return url;
  }
}

const pathOf = (url: string) => {
  try {
    const parsed = new URL(url);
    return parsed.pathname === "/" ? parsed.href : parsed.pathname + parsed.search;
  } catch {
    return url;
  }
};

function uniqueLocations(findings: readonly WsFinding[]) {
  const seen = new Set<string>();
  const out: { url: string; label: string }[] = [];
  for (const finding of findings) {
    for (const evidence of finding.evidence) {
      if (seen.has(evidence.url)) continue;
      seen.add(evidence.url);
      out.push({ url: evidence.url, label: locationLabel(evidence.url) });
    }
  }
  return out;
}

const earliest = (values: (string | null)[]) => values.filter((value): value is string => Boolean(value)).sort()[0] ?? null;
const latest = (values: (string | null)[]) => values.filter((value): value is string => Boolean(value)).sort().pop() ?? null;

export function subjectFromCheck(check: WsCheck): FocusSubject {
  const open = check.findings.filter((finding) => !finding.dismissed && finding.lifecycle !== "resolved");
  const lead = open[0] ?? check.findings[0];
  return {
    title: check.label,
    summary: lead ? [lead.title, lead.detail].filter(Boolean).join(". ") : check.label,
    severity: lead?.severity ?? check.severity,
    status: check.status,
    lifecycle: check.lifecycle,
    dismissed: false,
    displayId: lead?.displayId ?? check.displayId,
    firstSeenAt: earliest(check.findings.map((finding) => finding.firstSeenAt)),
    lastSeenAt: latest(check.findings.map((finding) => finding.lastSeenAt)),
    locations: uniqueLocations(open.length ? open : check.findings),
    evidence: lead?.evidence[0] ?? null,
    fix: check.fix,
  };
}

export function subjectFromFinding(finding: WsFinding, fix: FixTemplate | null): FocusSubject {
  return {
    title: finding.title,
    summary: finding.detail ?? finding.title,
    severity: finding.severity,
    status: "fail",
    lifecycle: finding.lifecycle,
    dismissed: finding.dismissed,
    displayId: finding.displayId,
    firstSeenAt: finding.firstSeenAt,
    lastSeenAt: finding.lastSeenAt,
    locations: uniqueLocations([finding]),
    evidence: finding.evidence[0] ?? null,
    fix,
  };
}

/* ------------------------------------------------------------------ */

export interface WorkspaceProps {
  readonly report: WsReport;
  readonly copy: WorkspaceCopy;
  readonly locale: AuditLocale;
  readonly remainingScans?: number | null;
  readonly onRunScan?: () => void;
  readonly runScanDisabled?: boolean;
  readonly onCompare?: () => void;
  readonly onExport: () => void;
  readonly onViewHistory?: () => void;
  /** Replaces the compare + history row (public audit: monitoring call-to-action). */
  readonly trendSlot?: ReactNode;
  readonly onRequestAi?: () => void;
  readonly aiError?: string;
  /** Rendered over the blurred detail region while the public report is locked. */
  readonly lockedOverlay?: ReactNode;
  /** Rendered over the AI region when the plan does not include visual analysis. */
  readonly aiOverlay?: ReactNode;
  /** Closing action inside "Recommended next steps" (public audit: book a free call). */
  readonly nextStepsAction?: ReactNode;
  readonly onOpenFinding?: (check: WsCheck) => void;
  readonly links?: { support: string; privacy: string; methodology: string };
  /** Check to open in the focused-finding panel on first render (deep links from the overview). */
  readonly initialFocus?: string | null;
  /** Public audit: list failing checks only until the visitor asks for the rest. */
  readonly problemsFirst?: boolean;
}

export function Workspace(props: WorkspaceProps) {
  const { report, copy, locale } = props;
  const [focusId, setFocusId] = useState<string | null>(() => props.initialFocus ?? nextSteps(report)[0]?.checkId ?? null);
  const [focusOpen, setFocusOpen] = useState(true);
  const focusRef = useRef<HTMLElement>(null);
  const focused = report.checks.find((check) => check.checkId === focusId) ?? null;
  useEffect(() => {
    if (props.initialFocus) requestAnimationFrame(() => focusRef.current?.scrollIntoView({ block: "start" }));
  }, [props.initialFocus]);

  const focus = (check: WsCheck) => {
    if (props.onOpenFinding) return props.onOpenFinding(check);
    setFocusId(check.checkId);
    setFocusOpen(true);
    // Wait for the panel to render the new subject before scrolling to it.
    requestAnimationFrame(() => focusRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  return (
    <div className={styles.root}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>{copy.title}</h1>
          <p className={styles.subtitle}>{fill(copy.subtitle, { store: report.storeName, date: formatDateTime(report.finishedAt, locale) })}</p>
        </div>
        <div className={styles.actions}>
          {props.onCompare && (
            <button type="button" className={styles.btn} onClick={props.onCompare}>
              <GitCompareArrows aria-hidden="true" />
              {copy.compareScans}
            </button>
          )}
          <button type="button" className={styles.btnPrimary} onClick={props.onExport}>
            <Download aria-hidden="true" />
            {copy.exportReport}
          </button>
        </div>
      </header>

      <StatusBar {...props} />
      <ScoreRow report={report} copy={copy} locale={locale} />
      {/* Locked: the unlock form follows the score, before the long check list, where visitors still are. */}
      {!report.unlocked && (
        <Locked overlay={props.lockedOverlay}>
          <LockedPlaceholder copy={copy} />
        </Locked>
      )}
      {props.trendSlot ?? <TrendRow report={report} copy={copy} locale={locale} onViewHistory={props.onViewHistory} />}
      <FindingsExplorer
        report={report} copy={copy} locale={locale} focusedId={props.onOpenFinding ? null : focusId} onFocus={focus}
        // Locked public reports hide evidence; onExport moves the visitor to the unlock form there.
        onUnlock={report.unlocked ? undefined : props.onExport}
        problemsFirst={props.problemsFirst}
      />

      {report.unlocked && (
        <>
          {props.aiOverlay ? <Locked overlay={props.aiOverlay} tall><AiSection {...props} /></Locked> : <AiSection {...props} />}
          <FocusedFinding
            ref={focusRef}
            check={focused}
            copy={copy}
            locale={locale}
            scanLabel={report.scanLabel}
            open={focusOpen}
            onToggle={() => setFocusOpen((value) => !value)}
          />
          <NextSteps report={report} copy={copy} locale={locale} onFocus={focus} action={props.nextStepsAction} />
          <ExportBanner copy={copy} onExport={props.onExport} />
        </>
      )}

      {props.links && (
        <footer className={styles.footer}>
          <span>{copy.footerNote}</span>
          <nav aria-label="SQA">
            <a href={props.links.support} target="_blank" rel="noopener noreferrer">{copy.support}</a>·
            <a href={props.links.privacy} target="_blank" rel="noopener noreferrer">{copy.privacy}</a>·
            <a href={props.links.methodology} target="_blank" rel="noopener noreferrer">{copy.methodology}</a>
          </nav>
        </footer>
      )}
    </div>
  );
}

function StatusBar({ report, copy, locale, remainingScans, onRunScan, runScanDisabled }: WorkspaceProps) {
  const duration = report.durationMs !== null ? `${formatDuration(report.durationMs)} · ` : "";
  const empty = report.pagesInspected === 0;
  // A finished scan whose required checks could not all run says so, matching the score card.
  const gaps = !empty && (report.score === null || report.scoreReason !== undefined);
  const title = empty ? copy.statusEmptyTitle : gaps ? copy.statusGapsTitle : copy.statusTitle;
  return (
    <section className={`${styles.card} ${styles.status}`} aria-label={title}>
      <span className={`${styles.statusIcon} ${empty || gaps ? styles.statusIconWarn : ""}`}>{empty || gaps ? <CircleAlert aria-hidden="true" /> : <CircleCheck aria-hidden="true" />}</span>
      <div className={styles.statusCopy}>
        <b>{title}</b>
        <span>{fill(empty ? copy.statusEmptyDetails : copy.statusDetails, { pages: formatNumber(report.pagesInspected, locale), target: report.targetLabel, duration, label: report.scanLabel })}</span>
      </div>
      <div className={styles.statusAside}>
        {typeof remainingScans === "number" && <span>{fill(copy.remaining, { count: remainingScans })}</span>}
        {onRunScan && (
          <button type="button" className={styles.btnPrimary} onClick={onRunScan} disabled={runScanDisabled}>
            <ScanSearch aria-hidden="true" />
            {copy.runNewScan}
          </button>
        )}
      </div>
    </section>
  );
}

function ScoreRing({ score }: { score: number | null }) {
  const radius = 51;
  const circumference = 2 * Math.PI * radius;
  // Animate from empty on mount so the score reads as measured, not decorative.
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(score ?? 0));
    return () => cancelAnimationFrame(frame);
  }, [score]);
  return (
    <div className={`${styles.ring} ${styles[`ring_${scoreTone(score)}`]}`}>
      <svg viewBox="0 0 112 112" width="112" height="112" aria-hidden="true">
        <circle className={styles.ringTrack} cx="56" cy="56" r={radius} fill="#203b31" strokeWidth="9" />
        <circle
          className={styles.ringValue}
          cx="56" cy="56" r={radius} fill="none" strokeWidth="9" strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - shown / 100)}
        />
      </svg>
      <span className={styles.ringLabel}>
        <b>{score ?? "–"}</b>
        <small>/ 100</small>
      </span>
    </div>
  );
}

export function ScoreRow({ report, copy, locale }: { report: WsReport; copy: WorkspaceCopy; locale: AuditLocale }) {
  const tone = scoreTone(report.score);
  const failingCategories = [...new Set(nextSteps(report).map((check) => check.categoryLabel))];
  // The score's reason is set exactly when a required check could not run: the number covers the rest.
  const description = report.score === null
    ? copy.noScore
    : report.scoreReason !== undefined
      ? copy.scorePartial
      : failingCategories.length === 0
      ? copy.scoreClean
      : fill(copy.scorePriority, { first: failingCategories[0], second: failingCategories[1] ?? failingCategories[0] });
  const check = (id: string) => report.checks.find((entry) => entry.checkId === id);
  const linkCheck = check("link.internal.404");
  const metaCheck = check("seo.description.missing");
  const consoleCheck = check("js.console.error");
  const metric = (value: number | null, source: WsCheck | undefined) => (value === null || !isChecked(source) ? "–" : formatNumber(value, locale));
  return (
    <section className={styles.overview} aria-label={copy.scoreHeading}>
      <div className={styles.scoreCard}>
        <ScoreRing score={report.score} />
        <div className={styles.scoreCopy}>
          <span className={`${styles.toneBadge} ${styles[`tone_${tone}`] ?? ""}`}>
            {report.score === null ? copy.noScoreTone : copy.tones[tone]}
          </span>
          <h2>{copy.scoreHeading}</h2>
          <p>{description}</p>
        </div>
      </div>
      <article className={`${styles.card} ${styles.metric}`}>
        <div className={styles.metricHead}><span>{copy.brokenLinks}</span><Link2Off className={styles.metricIconRed} aria-hidden="true" /></div>
        <p className={styles.metricValue}>{metric(report.brokenLinks, linkCheck)}</p>
        <p className={styles.metricDetail}>
          {isChecked(linkCheck)
            ? fill(copy.brokenLinksDetail, { checked: formatNumber(checkedCount(linkCheck), locale), total: formatNumber(linkCheck.inspected, locale) })
            : copy.notChecked}
        </p>
      </article>
      <article className={`${styles.card} ${styles.metric}`}>
        <div className={styles.metricHead}><span>{copy.missingMeta}</span><FileText aria-hidden="true" /></div>
        <p className={styles.metricValue}>{metric(report.missingDescriptions, metaCheck)}</p>
        <p className={styles.metricDetail}>{isChecked(metaCheck) ? fill(copy.missingMetaDetail, { count: formatNumber(metaCheck.inspected, locale) }) : copy.notChecked}</p>
      </article>
      <article className={`${styles.card} ${styles.metric}`}>
        <div className={styles.metricHead}><span>{copy.consoleErrors}</span><Terminal className={styles.metricIconRed} aria-hidden="true" /></div>
        {/* Pages with errors, the number the check row shows; distinct errors are the detail. */}
        <p className={styles.metricValue}>{metric(consoleCheck?.failed ?? null, consoleCheck)}</p>
        <p className={styles.metricDetail}>
          {isChecked(consoleCheck) ? fill(copy.consoleDetail, { inspected: formatNumber(consoleCheck.inspected, locale), distinct: formatNumber(report.consoleErrors ?? 0, locale) }) : copy.notChecked}
        </p>
      </article>
    </section>
  );
}

export function DeltaPill({ delta, goodWhenUp }: { delta: number; goodWhenUp: boolean }) {
  const good = delta === 0 || (delta > 0) === goodWhenUp;
  return <span className={`${styles.delta} ${good ? "" : styles.delta_bad}`}>{delta > 0 ? `+${delta}` : delta < 0 ? `−${Math.abs(delta)}` : "±0"}</span>;
}

function TrendRow({ report, copy, locale, onViewHistory }: { report: WsReport; copy: WorkspaceCopy; locale: AuditLocale; onViewHistory?: () => void }) {
  const { compare, history } = report;
  if (!compare && !history) return null;
  return (
    <section className={styles.trend}>
      {compare && (
        <article className={styles.card}>
          <div className={styles.compareHead}>
            <div>
              <h2 className={styles.cardTitle}>{copy.compareTitle}</h2>
              <p className={styles.cardIntro}>{fill(copy.compareDate, { date: formatDate(compare.date, locale), pages: compare.pages })}</p>
            </div>
            {compare.score && compare.score.delta !== 0 && (
              <span className={`${styles.pill} ${compare.score.delta > 0 ? styles.pill_green : styles.pill_amber}`}>
                {compare.score.delta > 0 ? <TrendingUp aria-hidden="true" /> : <TrendingDown aria-hidden="true" />}
                {fill(copy.healthBadge, { delta: compare.score.delta > 0 ? `+${compare.score.delta}` : `−${Math.abs(compare.score.delta)}` })}
              </span>
            )}
          </div>
          <dl className={styles.compareGrid}>
            {compare.score && (
              <div className={styles.compareItem}><dt>{copy.healthScore}</dt><dd style={{ display: "contents" }}><b>{compare.score.value}</b><DeltaPill delta={compare.score.delta} goodWhenUp /></dd></div>
            )}
            <div className={styles.compareItem}><dt>{copy.openFindings}</dt><dd style={{ display: "contents" }}><b>{compare.open.value}</b><DeltaPill delta={compare.open.delta} goodWhenUp={false} /></dd></div>
            <div className={styles.compareItem}><dt>{copy.newFindings}</dt><dd style={{ display: "contents" }}><b>{compare.fresh.value}</b><DeltaPill delta={compare.fresh.delta} goodWhenUp={false} /></dd></div>
            <div className={styles.compareItem}><dt>{copy.resolved}</dt><dd style={{ display: "contents" }}><b>{compare.resolved.value}</b><DeltaPill delta={compare.resolved.delta} goodWhenUp /></dd></div>
          </dl>
        </article>
      )}
      {history && (
        <article className={`${styles.card} ${styles.historyCard}`}>
          <h2 className={styles.historyTitle}><History aria-hidden="true" />{copy.historyTitle}</h2>
          <p>
            {fill(copy.historySummary, { count: history.completed, date: history.since ? formatDate(history.since, locale) : "–" })}{" "}
            {history.coverageDelta !== null && history.coverageDelta !== 0 &&
              fill(history.coverageDelta > 0 ? copy.historyCoverageUp : copy.historyCoverageDown, { count: Math.abs(history.coverageDelta) })}
          </p>
          {onViewHistory && <button type="button" className={styles.btnGhost} onClick={onViewHistory}>{copy.viewAllScans} →</button>}
        </article>
      )}
    </section>
  );
}

function SelectFilter<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <label className={styles.select} htmlFor={id}>
      {label}
      <select id={id} value={value} onChange={(event) => onChange(event.target.value as T)}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <ChevronDown aria-hidden="true" />
    </label>
  );
}

export function SeverityPill({ severity, copy }: { severity: Severity; copy: WorkspaceCopy }) {
  return <span className={`${styles.pill} ${styles[`pill_${severity}`]}`}>{copy.severities[severity]}</span>;
}

export function LifecyclePill({ lifecycle, copy }: { lifecycle: Lifecycle | "dismissed"; copy: WorkspaceCopy }) {
  return <span className={`${styles.pill} ${styles[`pill_${lifecycle === "dismissed" ? "muted" : lifecycle}`]}`}>{copy.lifecycles[lifecycle]}</span>;
}

function resultPill(check: WsCheck, copy: WorkspaceCopy, locale: AuditLocale) {
  if (check.status === "fail") {
    const tone = check.severity === "critical" ? styles.pill_red : styles.pill_amber;
    return <span className={`${styles.pill} ${tone}`}>{fill(copy.found, { count: formatNumber(check.failed, locale) })}</span>;
  }
  if (check.status === "pass") return <span className={`${styles.pill} ${styles.pill_pass}`}>{copy.passed}</span>;
  return <span className={`${styles.pill} ${styles.pill_unknown}`} title={check.unknownReason}>{copy.notChecked}</span>;
}

function FindingsExplorer({ report, copy, locale, focusedId, onFocus, onUnlock, problemsFirst }: {
  report: WsReport; copy: WorkspaceCopy; locale: AuditLocale; focusedId: string | null; onFocus: (check: WsCheck) => void;
  /** Set while the report is locked: rows open an inline preview instead of the evidence panel. */
  onUnlock?: () => void;
  problemsFirst?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [category, setCategory] = useState<Category | "all">("all");
  const [severity, setSeverity] = useState<Severity | "all">("all");
  const [lifecycle, setLifecycle] = useState<LifecycleFilter>("all");

  const categories = useMemo(() => {
    const totals = new Map<Category, { label: string; failed: number }>();
    for (const check of report.checks) {
      const entry = totals.get(check.category) ?? { label: check.categoryLabel, failed: 0 };
      entry.failed += check.status === "fail" ? check.failed : 0;
      totals.set(check.category, entry);
    }
    return [...totals].map(([value, entry]) => ({ value, ...entry }));
  }, [report.checks]);
  const passedCount = report.checks.filter((check) => check.status === "pass").length;
  const open = openCount(report);

  const needle = query.trim().toLowerCase();
  const rows = report.checks.filter((check) => {
    if (category !== "all" && check.category !== category) return false;
    if (severity !== "all" && check.severity !== severity) return false;
    if (lifecycle === "open" && check.status !== "fail") return false;
    if (lifecycle === "passed" && check.status !== "pass") return false;
    if (lifecycle === "unknown" && check.status !== "unknown") return false;
    if ((lifecycle === "new" || lifecycle === "recurring") && check.lifecycle !== lifecycle) return false;
    if (!needle) return true;
    return [check.label, check.displayId, check.categoryLabel].some((text) => text.toLowerCase().includes(needle)) ||
      check.findings.some((finding) => finding.displayId.toLowerCase().includes(needle) || finding.title.toLowerCase().includes(needle) ||
        finding.evidence.some((evidence) => evidence.url.toLowerCase().includes(needle)));
  }).sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);
  const filtered = Boolean(needle) || category !== "all" || severity !== "all" || lifecycle !== "all";
  const reset = () => { setQuery(""); setCategory("all"); setSeverity("all"); setLifecycle("all"); };
  // Problems first: passes and checks that could not run wait behind one toggle (any filter shows them).
  const collapsed = problemsFirst && !showAll && !filtered && rows.some((check) => check.status === "fail");
  const visible = collapsed ? rows.filter((check) => check.status === "fail") : rows;
  const hasLifecycle = report.checks.some((check) => check.lifecycle !== null);

  return (
    <section aria-labelledby="ws-findings" style={{ display: "grid", gap: 14 }}>
      <div className={styles.sectionHead}>
        <div>
          <h2 id="ws-findings" className={styles.sectionTitle}>{copy.findingsTitle}</h2>
          <p className={styles.sectionIntro}>{copy.findingsIntro}</p>
        </div>
        <span className={`${styles.pill} ${open ? styles.pill_red : styles.pill_green}`}>{fill(copy.openVerified, { count: formatNumber(open, locale) })}</span>
      </div>

      <div className={`${styles.card} ${styles.filters}`} role="search">
        <label className={styles.search}>
          <Search aria-hidden="true" />
          <span className={styles.srOnly}>{copy.searchLabel}</span>
          <input type="search" value={query} placeholder={copy.searchPlaceholder} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <SelectFilter
          label={copy.categoryLabel} value={category} onChange={setCategory}
          options={[{ value: "all", label: copy.all }, ...categories.map((entry) => ({ value: entry.value, label: entry.label }))]}
        />
        <SelectFilter
          label={copy.severityLabel} value={severity} onChange={setSeverity}
          options={[{ value: "all", label: copy.all }, ...SEVERITY_ORDER.map((value) => ({ value, label: copy.severities[value] }))]}
        />
        <SelectFilter
          label={copy.lifecycleLabel} value={lifecycle} onChange={setLifecycle}
          options={(["all", "open", "passed", "unknown", ...(hasLifecycle ? (["new", "recurring"] as const) : [])] as LifecycleFilter[])
            .map((value) => ({ value, label: copy.lifecycleFilter[value] }))}
        />
      </div>

      <div className={styles.chips} role="group" aria-label={copy.categoryLabel}>
        <button type="button" className={styles.chip} aria-pressed={category === "all" && lifecycle !== "passed"} onClick={() => { setCategory("all"); setLifecycle("all"); }}>
          {copy.all} · {formatNumber(open, locale)}
        </button>
        {categories.filter((entry) => entry.failed > 0).map((entry) => (
          <button key={entry.value} type="button" className={styles.chip} aria-pressed={category === entry.value} onClick={() => { setCategory(entry.value); setLifecycle("all"); }}>
            {entry.label} · {formatNumber(entry.failed, locale)}
          </button>
        ))}
        <button type="button" className={styles.chip} aria-pressed={lifecycle === "passed" && category === "all"} onClick={() => { setCategory("all"); setLifecycle("passed"); }}>
          {copy.passedChecks} · {passedCount}
        </button>
      </div>

      <article className={`${styles.card} ${styles.table}`}>
        <div className={styles.tableHead}>
          <div>
            <h3 className={styles.tableTitle}><ShieldCheck aria-hidden="true" />{copy.deterministicTitle}</h3>
            <p className={styles.cardIntro}>{copy.deterministicIntro}</p>
          </div>
          <span className={`${styles.pill} ${open ? styles.pill_red : styles.pill_green}`}>{fill(copy.openShort, { count: formatNumber(open, locale) })}</span>
        </div>
        <div className={styles.columns} aria-hidden="true">
          <span>{copy.columns.check}</span><span>{copy.columns.lifecycle}</span><span>{copy.columns.result}</span><span>{copy.columns.coverage}</span>
        </div>
        {rows.length === 0 ? (
          <div className={styles.empty}>
            <p style={{ margin: 0 }}>{copy.noResults}</p>
            {filtered && <button type="button" className={styles.btn} onClick={reset}>{copy.clearFilters}</button>}
          </div>
        ) : (
          <ul className={styles.rows}>
            {visible.map((check) => (
              <li key={check.checkId}>
                <button
                  type="button"
                  className={styles.row}
                  aria-current={onUnlock ? undefined : check.checkId === focusedId}
                  aria-expanded={onUnlock ? previewId === check.checkId : undefined}
                  aria-controls={onUnlock ? `ws-preview-${check.checkId}` : undefined}
                  onClick={() => onUnlock ? setPreviewId((id) => id === check.checkId ? null : check.checkId) : onFocus(check)}
                >
                  <span className={`${styles.dot} ${styles[`dot_${check.status === "pass" ? "pass" : check.status === "fail" ? check.severity : "info"}`]}`} aria-hidden="true" />
                  <span className={styles.rowTitle}>
                    <b>{check.label}</b>
                    <small>{check.categoryLabel}{check.status === "fail" ? ` · ${check.displayId}` : ""}</small>
                  </span>
                  <span className={styles.rowMeta}>
                    <span>{check.lifecycle ? <LifecyclePill lifecycle={check.lifecycle} copy={copy} /> : null}</span>
                    <span>{resultPill(check, copy, locale)}</span>
                    <span className={styles.rowCoverage}>
                      {check.status === "unknown" ? copy.notChecked : fill(copy.checkedAgainst, { count: formatNumber(checkedCount(check), locale), unit: check.unitLabel })}
                    </span>
                  </span>
                </button>
                {onUnlock && previewId === check.checkId && (
                  <div id={`ws-preview-${check.checkId}`} className={styles.rowPreview}>
                    {check.status === "fail" ? (
                      <>
                        <p>
                          <SeverityPill severity={check.severity} copy={copy} />{" "}
                          {fill(copy.previewAffected, { failed: formatNumber(check.failed, locale), inspected: formatNumber(check.inspected, locale), unit: check.unitLabel })}
                        </p>
                        <p className={styles.rowPreviewLocked}><Lock aria-hidden="true" />{copy.previewLocked}</p>
                        <button type="button" className={styles.btnPrimary} onClick={onUnlock}>{copy.previewUnlock}</button>
                      </>
                    ) : (
                      <p>{check.status === "pass" ? copy.passedFocus : `${copy.unknownFocus}${check.unknownReason ? ` ${check.unknownReason}` : ""}`}</p>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {collapsed && (
          <div className={styles.empty}>
            <button type="button" className={`${styles.btn} ${styles.btnWrap}`} onClick={() => setShowAll(true)}>
              {fill(copy.showOtherChecks, { count: formatNumber(rows.length - visible.length, locale) })}
            </button>
          </div>
        )}
      </article>
    </section>
  );
}

/** Findings list order: problems, then passes, then checks that could not run. */
const STATUS_ORDER: Record<WsCheck["status"], number> = { fail: 0, pass: 1, unknown: 2, not_applicable: 3 };

const AI_ICON: Partial<Record<Category, typeof Smartphone>> = { mobile: Smartphone };

function AiSection({ report, copy, onRequestAi, aiError }: WorkspaceProps) {
  const ai = report.ai;
  const findings = ai.kind === "complete" ? ai.findings : [];
  return (
    <section className={styles.ai} aria-labelledby="ws-ai" aria-busy={ai.kind === "pending"}>
      <div className={styles.aiHead}>
        <div>
          <h2 id="ws-ai" className={styles.aiTitle}><Sparkles aria-hidden="true" />{copy.aiTitle}</h2>
          <p className={styles.aiIntro}>{ai.kind === "complete" ? fill(copy.aiIntro, { count: findings.length }) : copy.aiIntroIdle}</p>
        </div>
        <span className={styles.aiTag}>{copy.aiHumanReview}</span>
      </div>
      {ai.kind === "complete" && findings.length === 0 && <p className={styles.aiIntro} style={{ marginTop: 14 }}>{copy.aiEmpty}</p>}
      {findings.length > 0 && (
        <ul className={styles.aiList}>
          {findings.map((finding) => {
            const Icon = AI_ICON[finding.category] ?? Sparkles;
            const url = finding.evidence[0]?.url;
            return (
              <li key={finding.key} className={styles.aiItem}>
                <Icon aria-hidden="true" />
                <div>
                  <b>{finding.title}</b>
                  {url && <small>{pathOf(url)}</small>}
                </div>
                <span className={`${styles.pill} ${styles.pill_violet}`}>{copy.aiReview}</span>
              </li>
            );
          })}
        </ul>
      )}
      {(ai.kind === "idle" || ai.kind === "pending" || ai.kind === "failed") && onRequestAi && (
        <button type="button" className={`${styles.btn} ${styles.aiAction}`} onClick={onRequestAi} disabled={ai.kind === "pending"}>
          {ai.kind === "pending" ? <RefreshCw aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
          {ai.kind === "pending" ? copy.aiRunning : copy.aiRun}
        </button>
      )}
      {(ai.kind === "failed" || ai.kind === "unavailable") && <p className={styles.formError} role="alert">{ai.reason}</p>}
      {aiError && <p className={styles.formError} role="alert">{aiError}</p>}
    </section>
  );
}

/* ---------------- focused finding cards (shared with the app detail page) ---------------- */

export function FindingSummary({ subject, copy, locale, scanLabel, compact = false }: { subject: FocusSubject; copy: WorkspaceCopy; locale: AuditLocale; scanLabel: string; compact?: boolean }) {
  const lifecycleText = [subject.lifecycle ? copy.lifecycles[subject.lifecycle] : null, subject.dismissed ? copy.lifecycles.dismissed : copy.lifecycles.open]
    .filter(Boolean).join(" · ");
  return (
    <article className={`${styles.card} ${styles.summary}`}>
      <div className={styles.summaryTop}>
        <div className={styles.badges}>
          <span className={`${styles.pill} ${styles[`pill_${subject.severity}`]}`}><CircleAlert aria-hidden="true" />{copy.severities[subject.severity]}</span>
          {subject.lifecycle && <LifecyclePill lifecycle={subject.lifecycle} copy={copy} />}
          <span className={`${styles.pill} ${subject.dismissed ? styles.pill_muted : styles.pill_open}`}>{subject.dismissed ? copy.lifecycles.dismissed : copy.lifecycles.open}</span>
          <span className={`${styles.pill} ${styles.pill_green}`}><ShieldCheck aria-hidden="true" />{copy.deterministicBadge}</span>
        </div>
        <span className={styles.stableId}>{fill(compact ? copy.stableIdShort : copy.stableId, { id: subject.displayId })}</span>
      </div>
      <p className={styles.explanation}>{subject.summary}</p>
      <dl className={`${styles.meta} ${compact ? styles.metaCompact : ""}`}>
        <div><dt>{copy.firstSeen}</dt><dd>{subject.firstSeenAt ? formatDateTime(subject.firstSeenAt, locale) : "–"}</dd></div>
        <div><dt>{copy.lastSeen}</dt><dd>{subject.lastSeenAt ? formatDateTime(subject.lastSeenAt, locale) : "–"}</dd></div>
        <div><dt>{copy.latestScanMeta}</dt><dd className={styles.mono}>#{scanLabel}</dd></div>
        <div><dt>{copy.occurrences}</dt><dd>{subject.locations.length === 1 ? copy.occurrencesOne : fill(copy.occurrencesValue, { count: subject.locations.length })}</dd></div>
        {!compact && <div><dt>{copy.lifecycleMeta}</dt><dd>{lifecycleText}</dd></div>}
      </dl>
    </article>
  );
}

export function HowToFix({ fix, copy }: { fix: FixTemplate | null; copy: WorkspaceCopy }) {
  return (
    <article className={styles.card}>
      <h3 className={styles.cardTitle}>{copy.howToFix}</h3>
      <p className={styles.cardIntro}>{copy.howToFixIntro}</p>
      {fix ? (
        <ol className={styles.steps}>
          {fix.steps.map((step, index) => {
            const [head, ...rest] = step.split(/(?<=\.)\s+/);
            return (
              <li key={step}>
                <span className={styles.stepNumber}>{index + 1}</span>
                <div><b>{head}</b>{rest.length > 0 && <p>{rest.join(" ")}</p>}</div>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className={styles.cardIntro} style={{ margin: "16px 0" }}>{copy.noFix}</p>
      )}
      <p className={styles.note}><RefreshCw aria-hidden="true" />{copy.resolvedNote}</p>
    </article>
  );
}

export function AffectedLocations({ locations, copy, footer }: { locations: FocusSubject["locations"]; copy: WorkspaceCopy; footer?: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? locations : locations.slice(0, 4);
  return (
    <article className={styles.card}>
      <h3 className={styles.cardTitle}>{copy.affected}</h3>
      <p className={styles.cardIntro}>{locations.length === 1 ? copy.affectedIntroOne : fill(copy.affectedIntro, { count: locations.length })}</p>
      <ul className={styles.locations}>
        {visible.map((location) => (
          <li key={location.url}>
            <span><b>{location.label}</b><small>{pathOf(location.url)}</small></span>
            <a className={styles.iconLink} href={location.url} target="_blank" rel="noopener noreferrer nofollow" aria-label={fill(copy.openLocation, { url: location.url })}>
              <ExternalLink aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
      {locations.length > 4 && (
        <button type="button" className={styles.moreBtn} aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
          {expanded ? copy.showLess : fill(copy.showMore, { count: locations.length - 4 })}
        </button>
      )}
      {footer}
    </article>
  );
}

export function EvidenceCard({ evidence, copy }: { evidence: FindingEvidence | null; copy: WorkspaceCopy }) {
  if (!evidence) return null;
  const target = /^https?:/.test(evidence.unit) ? evidence.unit : evidence.url;
  const ok = evidence.statusCode !== undefined && evidence.statusCode < 400;
  return (
    <article className={styles.card}>
      <h3 className={styles.cardTitle}>{copy.evidence}</h3>
      <p className={styles.cardIntro}>{copy.evidenceIntro}</p>
      <div className={`${styles.terminal} ${ok ? styles.terminal_ok : ""}`}>
        <span>GET {target}</span>
        {evidence.statusCode !== undefined && <strong>HTTP {evidence.statusCode} {REASONS[evidence.statusCode] ?? ""}</strong>}
        {evidence.statusCode === undefined && evidence.detail && <strong>{evidence.detail}</strong>}
        <span>{evidence.observedAt}{evidence.viewport ? ` · ${evidence.viewport}` : ""}</span>
      </div>
      {(evidence.snippet || evidence.selector || evidence.sourceLocation) && (
        <div className={styles.markup}>
          <small>{copy.detectedMarkup}</small>
          <code>
            {evidence.snippet ?? evidence.selector}
            {evidence.sourceLocation && `\n${evidence.sourceLocation.url}${evidence.sourceLocation.line !== undefined ? `:${evidence.sourceLocation.line}` : ""}`}
          </code>
        </div>
      )}
      <p className={styles.infoNote}><Info aria-hidden="true" />{copy.reproducible}</p>
    </article>
  );
}

export function LifecycleCard({ subject, copy, locale }: { subject: FocusSubject; copy: WorkspaceCopy; locale: AuditLocale }) {
  return (
    <article className={styles.card}>
      <h3 className={styles.cardTitle}>{copy.lifecycleTitle}</h3>
      <p className={styles.cardIntro}>{copy.lifecycleIntro}</p>
      <ol className={styles.timeline}>
        <li>
          <i aria-hidden="true" />
          <div>
            {fill(copy.firstDetected, { state: copy.lifecycles[subject.lifecycle ?? "new"] })}
            <small>{subject.firstSeenAt ? fill(copy.currentScan, { date: formatDate(subject.firstSeenAt, locale) }) : copy.latestScan}</small>
          </div>
        </li>
      </ol>
      <p className={styles.muted}>{copy.lifecycleStates}</p>
    </article>
  );
}

const FocusedFinding = function FocusedFinding({ ref, check, copy, locale, scanLabel, open, onToggle }: {
  ref: React.Ref<HTMLElement>; check: WsCheck | null; copy: WorkspaceCopy; locale: AuditLocale; scanLabel: string; open: boolean; onToggle: () => void;
}) {
  if (!check) {
    return <section ref={ref} className={styles.focus}><p className={styles.muted}>{copy.selectFinding}</p></section>;
  }
  const subject = subjectFromCheck(check);
  return (
    <section ref={ref} className={styles.focus} aria-labelledby="ws-focus">
      <div className={styles.focusHead}>
        <div>
          <p className={styles.eyebrow}><Maximize2 aria-hidden="true" />{copy.focusedEyebrow}</p>
          <h2 id="ws-focus" className={styles.focusTitle}>{check.label}</h2>
          <p className={styles.sectionIntro}>{copy.focusedSubtitle}</p>
        </div>
        <button type="button" className={styles.btnGhost} aria-expanded={open} onClick={onToggle}>
          {open ? `${copy.collapse} ↑` : `${copy.expand} ↓`}
        </button>
      </div>
      {open && (check.status !== "fail" ? (
        <p className={`${styles.card} ${styles.muted}`} style={{ fontSize: 14 }}>
          {check.status === "pass" ? copy.passedFocus : `${copy.unknownFocus}${check.unknownReason ? ` ${check.unknownReason}` : ""}`}
        </p>
      ) : (
        <>
          <FindingSummary subject={subject} copy={copy} locale={locale} scanLabel={scanLabel} />
          <div className={styles.detailGrid}>
            <div className={styles.stack}>
              <HowToFix fix={subject.fix} copy={copy} />
              <AffectedLocations key={check.checkId} locations={subject.locations} copy={copy} />
            </div>
            <div className={styles.stack}>
              <EvidenceCard evidence={subject.evidence} copy={copy} />
              <LifecycleCard subject={subject} copy={copy} locale={locale} />
            </div>
          </div>
        </>
      ))}
    </section>
  );
};

export function NextSteps({ report, copy, locale, onFocus, action }: { report: WsReport; copy: WorkspaceCopy; locale: AuditLocale; onFocus: (check: WsCheck) => void; action?: ReactNode }) {
  const steps = nextSteps(report);
  return (
    <section className={styles.card} aria-labelledby="ws-next">
      <h2 id="ws-next" className={styles.cardTitle}>{copy.nextStepsTitle}</h2>
      <p className={styles.cardIntro}>{copy.nextStepsIntro}</p>
      {steps.length === 0 ? (
        <p className={styles.muted} style={{ marginTop: 14 }}>{copy.noNextSteps}</p>
      ) : (
        <div className={styles.priorities}>
          {steps.map((check, index) => (
            <button key={check.checkId} type="button" className={styles.priority} onClick={() => onFocus(check)}>
              <span className={styles.priorityTop}>
                <span className={`${styles.pill} ${index === 0 ? styles.pill_red : styles.pill_amber}`}>{fill(copy.priority, { n: index + 1 })}</span>
                <span>{copy.impact[check.category]}</span>
              </span>
              <b>{check.fix?.title ?? check.label}</b>
              <p>{fill(copy.nextStepDetail, { failed: formatNumber(check.failed, locale), inspected: formatNumber(check.inspected, locale), unit: check.unitLabel })}</p>
            </button>
          ))}
        </div>
      )}
      {action}
    </section>
  );
}

function ExportBanner({ copy, onExport }: { copy: WorkspaceCopy; onExport: () => void }) {
  return (
    <section className={styles.export} aria-label={copy.exportTitle}>
      <span className={styles.exportIcon}><FileDown aria-hidden="true" /></span>
      <div>
        <b>{copy.exportTitle}</b>
        <p>{copy.exportBody}</p>
      </div>
      <button type="button" className={styles.btnPrimary} onClick={onExport}>
        <Download aria-hidden="true" />
        {copy.exportCta}
      </button>
    </section>
  );
}

/** Blurs real or placeholder content and floats the gate on top. */
export function Locked({ overlay, children, tall = false }: { overlay?: ReactNode; children: ReactNode; tall?: boolean }) {
  // A short gated block still reserves room for its overlay so the gate never covers the next section.
  return (
    <div className={`${styles.locked} ${tall ? styles.lockedTall : ""}`}>
      <div className={styles.lockedContent} aria-hidden="true" inert>{children}</div>
      {overlay && <div className={styles.overlay}>{overlay}</div>}
    </div>
  );
}

/** Shape-only stand-in: locked public reports never receive the details they would hide. */
function LockedPlaceholder({ copy }: { copy: WorkspaceCopy }) {
  const bars = (widths: number[]) => widths.map((width, index) => <div key={index} className={styles.skeleton} style={{ width: `${width}%` }} />);
  return (
    <>
      <div className={styles.ai} style={{ display: "grid", gap: 10 }}>
        <h2 className={styles.aiTitle}><Sparkles aria-hidden="true" />{copy.aiTitle}</h2>
        {bars([70, 55, 62])}
      </div>
      <div className={styles.card} style={{ display: "grid", gap: 12, minHeight: 220 }}>
        <h2 className={styles.cardTitle}>{copy.focusedEyebrow}</h2>
        {bars([90, 80, 85, 40, 75, 60])}
      </div>
      <div className={styles.detailGrid}>
        <div className={styles.card} style={{ display: "grid", gap: 12, minHeight: 200 }}><h3 className={styles.cardTitle}>{copy.howToFix}</h3>{bars([85, 70, 78, 50])}</div>
        <div className={styles.card} style={{ display: "grid", gap: 12, minHeight: 200 }}><h3 className={styles.cardTitle}>{copy.evidence}</h3>{bars([80, 60, 70])}</div>
      </div>
      <div className={styles.card} style={{ display: "grid", gap: 12 }}><h2 className={styles.cardTitle}>{copy.nextStepsTitle}</h2>{bars([60, 75])}</div>
    </>
  );
}

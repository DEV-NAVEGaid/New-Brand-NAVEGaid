import { ArrowRight, Download, GitCompareArrows, History, Sparkles } from "lucide-react";
import { workspaceCopy } from "../../../_workspace/copy";
import { checkedCount, fill, formatDateTime, formatNumber, openCount, type WsCheck, type WsReport } from "../../../_workspace/model";
import { DeltaPill, NextSteps, ScoreRow } from "../../../_workspace/Workspace";
import ws from "../../../_workspace/workspace.module.css";
import styles from "../app.module.css";

const copy = workspaceCopy.en;

/** Figma: SQA report overview. Summary of the latest scan; the full workspace report is one click away. */
export function ReportOverview({ report, onCompare, onExport, onOpenCheck, onOpenReport, onHistory, onReviewObservations, onUpgrade }: {
  report: WsReport;
  onCompare: () => void;
  onExport: () => void;
  onOpenCheck: (check: WsCheck) => void;
  onOpenReport: () => void;
  onHistory: () => void;
  onReviewObservations: () => void;
  onUpgrade: () => void;
}) {
  const open = openCount(report);
  const ai = report.ai;
  const aiCount = ai.kind === "complete" ? ai.findings.length : null;
  const result = (check: WsCheck) =>
    check.status === "fail" ? (
      <span className={`${ws.pill} ${check.severity === "critical" ? ws.pill_red : ws.pill_amber}`}>{fill(copy.found, { count: formatNumber(check.failed, "en") })}</span>
    ) : check.status === "pass" ? (
      <span className={`${ws.pill} ${ws.pill_pass}`}>{copy.passed}</span>
    ) : (
      <span className={`${ws.pill} ${ws.pill_unknown}`} title={check.unknownReason}>{copy.notChecked}</span>
    );

  return (
    <div className={ws.root}>
      <header className={styles.pageHead}>
        <div>
          <h1 className={styles.pageTitle}>Store health report</h1>
          <p className={styles.pageIntro}>{report.storeName} · {report.host} · Completed {formatDateTime(report.finishedAt, "en")}</p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <button type="button" className={ws.btn} onClick={onCompare}><GitCompareArrows aria-hidden="true" />Compare</button>
          <button type="button" className={ws.btnPrimary} onClick={onExport}><Download aria-hidden="true" />Export report</button>
        </div>
      </header>

      <ScoreRow report={report} copy={copy} locale="en" />

      <div className={styles.overviewGrid}>
        <section className={ws.card} aria-labelledby="ov-checks">
          <div className={ws.compareHead}>
            <div>
              <h2 id="ov-checks" className={ws.cardTitle} style={{ fontSize: 20 }}>{copy.deterministicTitle}</h2>
              <p className={ws.cardIntro}>Verified facts from automated checks. Failures and passes are both listed.</p>
            </div>
            <span className={`${ws.pill} ${open ? ws.pill_red : ws.pill_green}`}>{fill(copy.openShort, { count: formatNumber(open, "en") })}</span>
          </div>
          <ul className={styles.checkSummary}>
            {report.checks.map((check) => (
              <li key={check.checkId}>
                <button type="button" className={styles.checkLine} onClick={() => onOpenCheck(check)}>
                  <span className={`${ws.dot} ${ws[`dot_${check.status === "pass" ? "pass" : check.status === "fail" ? check.severity : "info"}`]}`} aria-hidden="true" />
                  <b>{check.label}</b>
                  {result(check)}
                  <span className={styles.checkCoverage}>
                    {check.status === "unknown" ? copy.notChecked : fill(copy.checkedAgainst, { count: formatNumber(checkedCount(check), "en"), unit: check.unitLabel })}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className={styles.linkButton} style={{ marginTop: 14 }} onClick={onOpenReport}>Open full report with evidence →</button>
        </section>

        <div className={styles.asideStack}>
          <section className={ws.card} aria-labelledby="ov-compare">
            <h2 id="ov-compare" className={ws.cardTitle} style={{ fontSize: 20 }}>{copy.compareTitle}</h2>
            {report.compare ? (
              <>
                <p className={ws.cardIntro}>{fill(copy.compareDate, { date: new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(report.compare.date)), pages: report.compare.pages })}</p>
                <dl className={styles.compareList}>
                  {report.compare.score && <div><dt>{copy.healthScore}</dt><dd><b>{report.compare.score.value}</b><DeltaPill delta={report.compare.score.delta} goodWhenUp /></dd></div>}
                  <div><dt>{copy.openFindings}</dt><dd><b>{report.compare.open.value}</b><DeltaPill delta={report.compare.open.delta} goodWhenUp={false} /></dd></div>
                  <div><dt>{copy.newFindings}</dt><dd><b>{report.compare.fresh.value}</b><DeltaPill delta={report.compare.fresh.delta} goodWhenUp={false} /></dd></div>
                  <div><dt>{copy.resolved}</dt><dd><b>{report.compare.resolved.value}</b><DeltaPill delta={report.compare.resolved.delta} goodWhenUp /></dd></div>
                </dl>
              </>
            ) : (
              <p className={ws.cardIntro}>This is the first completed scan. The next scan is compared with it.</p>
            )}
            <button type="button" className={ws.btn} style={{ marginTop: 14 }} onClick={onHistory}><History aria-hidden="true" />View scan history</button>
          </section>

          <section className={styles.aiCard} aria-labelledby="ov-ai">
            <div className={styles.aiCardHead}>
              <h2 id="ov-ai"><Sparkles aria-hidden="true" />{copy.aiTitle}</h2>
              {aiCount !== null && <b>{aiCount}</b>}
            </div>
            <p>
              {ai.kind === "upgrade" ? "Visual Analysis adds screenshots and AI-assisted observations. Part of the Starter and Professional plans." :
                ai.kind === "complete" ? "AI-assisted observations are not confirmed findings. Review mobile layout, visual consistency and trust cues manually." :
                  "reason" in ai ? ai.reason : copy.aiIntroIdle}
            </p>
            {ai.kind === "upgrade" ? (
              <button type="button" className={ws.btn} onClick={onUpgrade}><ArrowRight aria-hidden="true" />Upgrade to Starter</button>
            ) : (
              <button type="button" className={ws.btn} onClick={onReviewObservations} disabled={ai.kind !== "complete"}><ArrowRight aria-hidden="true" />Review observations</button>
            )}
          </section>
        </div>
      </div>

      <NextSteps report={report} copy={copy} locale="en" onFocus={onOpenCheck} />
    </div>
  );
}

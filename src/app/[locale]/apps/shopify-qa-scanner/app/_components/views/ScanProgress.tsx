import { useEffect, useState } from "react";
import { Check, Eye, LoaderCircle, Network, Plus, ScanSearch, Sparkles } from "lucide-react";
import ws from "../../../_workspace/workspace.module.css";
import { formatDuration, scanLabel } from "../../../_workspace/model";
import styles from "../app.module.css";
import type { ScanSummary, ShopProfile } from "../model";

export interface ActivityEvent {
  readonly at: number;
  readonly text: string;
}

type RowState = "done" | "current" | "pending" | "skipped";

const CRAWL_STAGES = new Set(["crawl", "probe", "render", "score", "history"]);
const STAGE_TEXT: Record<string, string> = {
  catalogue: "Reading catalogue and theme files",
  crawl: "Crawling storefront pages",
  probe: "Checking links and images",
  render: "Rendering key pages",
  score: "Scoring verified checks",
  history: "Comparing with previous scans",
};

const time = (ms: number) => new Intl.DateTimeFormat("en", { timeStyle: "medium" }).format(new Date(ms));

/** Figma: SQA scan progress. Everything shown is observed from the job; nothing is extrapolated. */
export function ScanProgress({ profile, scan, activity, onRunAnother }: {
  profile: ShopProfile;
  scan: ScanSummary;
  activity: readonly ActivityEvent[];
  onRunAnother: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const stage = scan.stage ?? "catalogue";
  const crawling = CRAWL_STAGES.has(stage);
  const known = crawling && scan.pageBudget > 0;
  const percent = known ? Math.min(99, Math.round((scan.pagesInspected / scan.pageBudget) * 100)) : null;
  // Estimate from the observed crawl rate only; no guess before pages have been processed.
  const elapsed = now - scan.createdAtMs;
  const remainingMs = known && scan.pagesInspected >= 5 ? (elapsed / scan.pagesInspected) * (scan.pageBudget - scan.pagesInspected) : null;
  const eta = remainingMs === null ? null : remainingMs < 60_000 ? "Less than a minute remaining" : `About ${Math.round(remainingMs / 60_000)} minute${Math.round(remainingMs / 60_000) === 1 ? "" : "s"} remaining`;
  const rows: { title: string; detail: string; state: RowState; icon: typeof Check; value: string }[] = [
    { title: "Static analysis", detail: "Theme files, catalogue, metadata and template references", state: crawling ? "done" : scan.status === "queued" ? "pending" : "current", icon: ScanSearch, value: crawling ? "100%" : "" },
    { title: "Crawl storefront", detail: crawling ? STAGE_TEXT[stage] : "Following internal routes, assets and locale variants", state: crawling ? "current" : "pending", icon: Network, value: percent !== null ? `${percent}%` : "" },
    scan.tier === "visual"
      ? { title: "Visual analysis", detail: "Screenshots reviewed by AI; observations are kept separate", state: stage === "render" || stage === "score" || stage === "history" ? "current" : "pending", icon: Eye, value: "" }
      : { title: "Visual analysis", detail: "Not part of this Tier 1 scan", state: "skipped", icon: Eye, value: "" },
  ];
  const label = (state: RowState) => state === "done" ? "Complete" : state === "current" ? "In progress" : state === "skipped" ? "Not included" : "Queued";
  const pill = (state: RowState) => state === "done" ? ws.pill_green : state === "current" ? ws.pill_blue : ws.pill_muted;

  return (
    <div className={ws.root}>
      <header className={styles.pageHead}>
        <div>
          <h1 className={styles.pageTitle}>Scanning {profile.name}</h1>
          <p className={styles.pageIntro}>You can leave this page. The scan continues in the background, and the bell shows when the report is ready.</p>
        </div>
        <button type="button" className={ws.btn} onClick={onRunAnother} disabled title="One scan can run at a time.">
          <Plus aria-hidden="true" />Run another scan
        </button>
      </header>

      <section className={ws.card} aria-labelledby="progress-title" aria-busy="true">
        <div className={styles.progressTop}>
          <div>
            <div className={styles.progressMeta}>
              <span className={`${ws.pill} ${ws.pill_blue}`}><LoaderCircle className={styles.spin} aria-hidden="true" />{scan.status === "queued" ? "Queued" : "Running"}</span>
              <span className={styles.mono}>Scan #{scanLabel(scan.id, scan.createdAtMs)}</span>
            </div>
            <p id="progress-title" className={styles.percent}>{percent !== null ? `${percent}% complete` : STAGE_TEXT[stage] ?? "Preparing scan"}</p>
            <p className={styles.pageIntro} style={{ marginTop: 4, fontSize: 13 }}>
              {eta ?? `Running for ${formatDuration(elapsed)}`} · Started {time(scan.createdAtMs)}
            </p>
          </div>
          {known && (
            <div className={styles.pagesCount}>
              <b>{scan.pagesInspected} / {scan.pageBudget}</b>
              <small>pages processed</small>
            </div>
          )}
        </div>
        <div className={`${styles.bar} ${percent === null ? styles.indeterminate : ""}`} role="progressbar" aria-label="Scan progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent ?? undefined}>
          <i style={{ width: `${percent ?? 30}%` }} />
        </div>
        <ul className={styles.stageRows}>
          {rows.map((row) => (
            <li key={row.title} className={styles.stageRow} data-state={row.state}>
              <span className={styles.stageIcon}>
                {row.state === "done" ? <Check aria-hidden="true" /> : row.state === "current" ? <row.icon aria-hidden="true" /> : <row.icon aria-hidden="true" />}
              </span>
              <span><b>{row.title}</b><small>{row.detail}</small></span>
              <span className={styles.stageState}>
                <span className={`${ws.pill} ${pill(row.state)}`}>{label(row.state)}</span>
                {row.value && <span>{row.value}</span>}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <div className={styles.twoCol} style={{ gridTemplateColumns: undefined }}>
        <section className={ws.card} aria-labelledby="activity-title">
          <h2 id="activity-title" className={ws.cardTitle}>Live activity</h2>
          <p className={ws.cardIntro}>What this page has observed from the background scan.</p>
          {activity.length === 0 ? (
            <p className={ws.muted} style={{ marginTop: 14 }}>Waiting for the first update…</p>
          ) : (
            <ol className={styles.activity} aria-live="polite">
              {[...activity].reverse().slice(0, 8).map((event) => (
                <li key={`${event.at}-${event.text}`}>
                  <span>{event.text}</span>
                  <time dateTime={new Date(event.at).toISOString()}>{time(event.at)}</time>
                </li>
              ))}
            </ol>
          )}
        </section>
        <aside className={styles.violetNote}>
          <b><Sparkles aria-hidden="true" />Possible issues — review these</b>
          <span>
            {scan.tier === "visual"
              ? "Visual Analysis observations will remain clearly labelled and will not affect deterministic counts."
              : "This Tier 1 scan reports verified findings only. Visual Analysis is a separate Tier 2 pass."}
          </span>
        </aside>
      </div>
    </div>
  );
}

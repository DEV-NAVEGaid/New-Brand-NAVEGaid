import { ScanSearch } from "lucide-react";
import ws from "../../../_workspace/workspace.module.css";
import { formatDateTime, formatDuration, scanLabel } from "../../../_workspace/model";
import styles from "../app.module.css";
import { isActive, type ScanSummary } from "../model";

const STATUS: Record<ScanSummary["status"], { label: string; tone: string }> = {
  queued: { label: "Queued", tone: ws.pill_blue },
  running: { label: "Running", tone: ws.pill_blue },
  complete: { label: "Complete", tone: ws.pill_green },
  failed: { label: "Failed", tone: ws.pill_red },
};

/** Every scan of this installation, newest first (PRD FR-21/22 tracking lives in each report). */
export function ScanHistory({ scans, onOpen, onNewScan }: {
  scans: readonly ScanSummary[];
  onOpen: (scan: ScanSummary) => void;
  onNewScan: () => void;
}) {
  return (
    <div className={ws.root}>
      <header className={styles.pageHead}>
        <div>
          <h1 className={styles.pageTitle}>Scan history</h1>
          <p className={styles.pageIntro}>Each completed scan keeps its own report. Findings carry stable IDs across scans, so you can see what is new, recurring or resolved.</p>
        </div>
        <button type="button" className={ws.btnPrimary} onClick={onNewScan}><ScanSearch aria-hidden="true" />New scan</button>
      </header>
      <section className={`${ws.card} ${ws.table}`}>
        {scans.length === 0 ? (
          <div className={ws.empty}>
            <p style={{ margin: 0 }}>No scans yet. Your first report appears here.</p>
          </div>
        ) : (
          <table className={styles.historyTable}>
            <thead>
              <tr><th scope="col">Scan</th><th scope="col">Started</th><th scope="col">Tier</th><th scope="col">Pages</th><th scope="col">Score</th><th scope="col">Status</th><th scope="col"><span className={ws.srOnly}>Action</span></th></tr>
            </thead>
            <tbody>
              {scans.map((scan) => (
                <tr key={scan.id}>
                  <td className={styles.mono}>#{scanLabel(scan.id, scan.createdAtMs)}</td>
                  <td>{formatDateTime(scan.createdAtMs, "en")}{scan.finishedAtMs ? <small style={{ display: "block", color: "#5f6b66" }}>{formatDuration(scan.finishedAtMs - scan.createdAtMs)}</small> : null}</td>
                  <td>{scan.tier === "visual" ? "Tier 2 · Visual" : "Tier 1 · Automated"}</td>
                  <td>{scan.pagesInspected}{scan.pageLimit ? ` / ${scan.pageLimit} max` : ""}</td>
                  <td>{scan.digest?.score ?? "–"}</td>
                  <td>
                    <span className={`${ws.pill} ${STATUS[scan.status].tone}`}>{STATUS[scan.status].label}</span>
                    {scan.error && <small style={{ display: "block", marginTop: 4, color: "#b42318" }}>{scan.error}</small>}
                  </td>
                  <td>
                    {(scan.status === "complete" || isActive(scan.status)) && (
                      <button type="button" className={ws.btn} onClick={() => onOpen(scan)}>{scan.status === "complete" ? "Open report" : "View progress"}</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

import { useRef, useState, type FormEvent } from "react";
import { ChevronRight, CircleSlash, Loader, RefreshCw, RotateCcw } from "lucide-react";
import type { FixTemplate } from "@/lib/audit/fix-templates";
import { workspaceCopy } from "../../../_workspace/copy";
import { formatDate, formatDateTime, type WsFinding } from "../../../_workspace/model";
import { AffectedLocations, EvidenceCard, FindingSummary, HowToFix, subjectFromFinding } from "../../../_workspace/Workspace";
import ws from "../../../_workspace/workspace.module.css";
import styles from "../app.module.css";
import { appCopy } from "../model";

const copy = workspaceCopy.en;

/** Figma: SQA finding detail. Resolution is never manual: only a later scan can verify a fix (PRD FR-21). */
export function FindingDetail({ finding, fix, scanLabel, canRescan, onBack, onCategory, onDismiss, onRescan }: {
  finding: WsFinding;
  fix: FixTemplate | null;
  scanLabel: string;
  canRescan: boolean;
  onBack: () => void;
  onCategory: () => void;
  onDismiss: (dismissed: boolean, reason?: string) => Promise<void>;
  onRescan: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const subject = subjectFromFinding(finding, fix);
  const resolved = finding.lifecycle === "resolved";

  const toggle = async (dismissed: boolean, why?: string) => {
    setBusy(true);
    setError("");
    try {
      await onDismiss(dismissed, why);
      dialog.current?.close();
      setReason("");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The finding could not be updated.");
    } finally {
      setBusy(false);
    }
  };

  const submitDismiss = (event: FormEvent) => {
    event.preventDefault();
    void toggle(true, reason.trim() || undefined);
  };

  return (
    <div className={ws.root}>
      <header className={styles.pageHead}>
        <div>
          <h1 className={styles.pageTitle}>{finding.title}</h1>
          <p className={styles.pageIntro}>Deterministic finding · Verified in scan #{scanLabel}</p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          {!resolved && finding.docId && (finding.dismissed ? (
            <button type="button" className={ws.btn} onClick={() => void toggle(false)} disabled={busy}>
              {busy ? <Loader className={styles.spin} aria-hidden="true" /> : <RotateCcw aria-hidden="true" />}Restore finding
            </button>
          ) : (
            <button type="button" className={styles.dangerButton} onClick={() => dialog.current?.showModal()}>
              <CircleSlash aria-hidden="true" />Dismiss finding
            </button>
          ))}
          <button type="button" className={ws.btnPrimary} onClick={onRescan} disabled={!canRescan} title={canRescan ? undefined : "A scan is already running."}>
            <RefreshCw aria-hidden="true" />Re-scan to verify
          </button>
        </div>
      </header>

      <nav aria-label="Breadcrumb">
        <ol className={styles.crumbs}>
          <li><button type="button" onClick={onBack}>Findings</button></li>
          <li aria-hidden="true"><ChevronRight /></li>
          <li><button type="button" onClick={onCategory}>{appCopy.categories[finding.category]}</button></li>
          <li aria-hidden="true"><ChevronRight /></li>
          <li aria-current="page" className={styles.mono}>{finding.displayId}</li>
        </ol>
      </nav>

      {error && <p className={styles.inlineError} role="alert">{error}</p>}
      <FindingSummary subject={subject} copy={copy} locale="en" scanLabel={scanLabel} compact />

      <div className={ws.detailGrid}>
        <div className={ws.stack}>
          <HowToFix fix={fix} copy={copy} />
          <AffectedLocations locations={subject.locations} copy={copy} />
        </div>
        <div className={ws.stack}>
          <EvidenceCard evidence={subject.evidence} copy={copy} />
          <article className={ws.card}>
            <h3 className={ws.cardTitle}>{copy.lifecycleTitle}</h3>
            <p className={ws.cardIntro}>{copy.lifecycleIntro}</p>
            <ol className={ws.timeline}>
              {finding.firstSeenAt && (
                <li><i aria-hidden="true" /><div>First detected<small>{formatDateTime(finding.firstSeenAt, "en")}</small></div></li>
              )}
              {finding.lifecycle === "recurring" && finding.lastSeenAt && (
                <li><i aria-hidden="true" style={{ background: "#a15c00" }} /><div>Still present (recurring)<small>{formatDateTime(finding.lastSeenAt, "en")}</small></div></li>
              )}
              {finding.resolvedAt && (
                <li><i aria-hidden="true" style={{ background: "#087a58" }} /><div>Resolved — verified by a later scan<small>{formatDate(finding.resolvedAt, "en")}</small></div></li>
              )}
              {finding.dismissed && (
                <li><i aria-hidden="true" style={{ background: "#68766f" }} /><div>Dismissed<small>{finding.dismissalReason ?? "No reason given"}</small></div></li>
              )}
            </ol>
            <p className={ws.muted}>{copy.lifecycleStates}</p>
          </article>
          {!resolved && finding.docId && !finding.dismissed && (
            <aside className={styles.dismissCard}>
              <b>Dismiss this finding</b>
              <p>Dismissal requires a reason and keeps the finding in history. It stays dismissed on later scans and does not change the storefront.</p>
              <button type="button" className={styles.dangerButton} style={{ justifySelf: "start", background: "transparent", paddingInline: 0 }} onClick={() => dialog.current?.showModal()}>
                <CircleSlash aria-hidden="true" />Dismiss with reason
              </button>
            </aside>
          )}
        </div>
      </div>

      <dialog ref={dialog} className={styles.dialog} aria-labelledby="dismiss-title" onClose={() => setError("")}>
        <form onSubmit={submitDismiss}>
          <h2 id="dismiss-title">Dismiss as a false positive?</h2>
          <p>The finding stays in history and remains dismissed on later scans. Tell your team why.</p>
          <label className={ws.srOnly} htmlFor="dismiss-reason">Reason</label>
          <textarea
            id="dismiss-reason"
            required
            maxLength={500}
            placeholder="For example: the link is intentionally gated behind login."
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <div className={styles.dialogActions}>
            <button type="button" className={ws.btn} onClick={() => dialog.current?.close()}>Cancel</button>
            <button type="submit" className={styles.dangerButton} disabled={busy || !reason.trim()}>
              {busy ? <Loader className={styles.spin} aria-hidden="true" /> : <CircleSlash aria-hidden="true" />}Dismiss finding
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

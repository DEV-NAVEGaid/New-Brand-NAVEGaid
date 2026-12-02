import { CircleCheck, Circle, LoaderCircle } from "lucide-react";
import type { AuditStage } from "@/lib/audit/runner";
import type { LandingCopy } from "../landing-copy";
import styles from "./scanning.module.css";

/** One display step per backend stage: the list shows what the worker is doing, never a timer's guess. */
const STEP: Record<AuditStage | "queued", number> = { queued: 0, crawl: 1, probe: 2, render: 3, score: 4 };

export function Scanning({ copy, stage, pagesInspected, pageBudget, host }: {
  copy: LandingCopy;
  stage: AuditStage | "queued";
  pagesInspected: number;
  pageBudget: number;
  host: string;
}) {
  const step = STEP[stage];
  const steps = copy.scanning.steps;
  return (
    <main className={styles.page} aria-labelledby="sqa-scanning" aria-busy="true">
      <h1 id="sqa-scanning" className={styles.title}>{copy.scanning.title}</h1>
      <p className={styles.description}>
        {copy.scanning.description}
        {host && <span className={styles.host}> {host}</span>}
      </p>
      <p className={styles.leave}>{copy.scanning.leave}</p>
      <ol className={styles.steps}>
        {steps.map((label, index) => {
          const state = index < step ? "done" : index === step ? "current" : "pending";
          return (
            <li
              key={label}
              className={`${styles.step} ${styles[state]}`}
              aria-current={state === "current" ? "step" : undefined}
              // Only the icon fades with distance (design cue); the label stays readable.
              style={state === "pending" ? ({ "--fade": Math.max(0.25, 1 - (index - step) * 0.16) } as React.CSSProperties) : undefined}
            >
              {state === "done" ? <CircleCheck aria-hidden="true" /> : state === "current" ? <LoaderCircle className={styles.spin} aria-hidden="true" /> : <Circle aria-hidden="true" />}
              <span>{label}</span>
              {state === "current" && stage === "crawl" && pagesInspected > 0 && (
                <small className={styles.pages}>{pagesInspected} / {pageBudget}</small>
              )}
            </li>
          );
        })}
      </ol>
      <p className={styles.srOnly} aria-live="polite">{steps[step]}</p>
    </main>
  );
}

import { useState } from "react";
import { ArrowRight, Check, CircleCheck, Globe, PanelTop, ShieldCheck, ShoppingBag } from "lucide-react";
import ws from "../../../_workspace/workspace.module.css";
import styles from "../app.module.css";
import { planLabel, type Billing, type ShopProfile } from "../model";

export type ScanTarget = "live" | "preview";

/** Figma: SQA onboarding. First run only — connect (already done by install) and choose what to scan. */
export function Onboarding({ profile, billing, onContinue, onUpgrade }: {
  profile: ShopProfile;
  billing: Billing | null;
  onContinue: (target: ScanTarget) => void;
  onUpgrade: () => void;
}) {
  const [target, setTarget] = useState<ScanTarget>("live");
  const previewAvailable = Boolean(billing?.previewAvailable);
  return (
    <div className={ws.root}>
      <header>
        <h1 className={styles.pageTitle}>Welcome to SQA</h1>
        <p className={styles.pageIntro}>Connect a Shopify store, choose what to scan, and get a factual QA baseline in minutes.</p>
      </header>
      <div className={styles.twoCol}>
        <div style={{ display: "grid", gap: 20 }}>
          <section className={`${ws.card} ${styles.stepCard}`} aria-labelledby="ob-connect">
            <h2 id="ob-connect" className={styles.stepTitle}><span className={styles.stepNumber}>1</span>Connect your store</h2>
            <div className={styles.connectedStore}>
              <span className={styles.storeIcon}><ShoppingBag aria-hidden="true" /></span>
              <div><b>{profile.name}</b><small>{profile.domain}</small></div>
              <span className={styles.okLabel}><CircleCheck aria-hidden="true" />Connected</span>
            </div>
            <p className={styles.pageIntro} style={{ margin: 0 }}>
              SQA has read-only access to inspect your catalogue, theme and public pages. It cannot edit products, themes, orders or settings.
            </p>
          </section>

          <section className={`${ws.card} ${styles.stepCard}`} aria-labelledby="ob-target">
            <div>
              <h2 id="ob-target" className={`${styles.stepTitle} ${styles.stepTitleLarge}`}><span className={styles.stepNumber}>2</span>Choose a scan target</h2>
              <p className={styles.pageIntro} style={{ marginLeft: 38 }}>Start with the live store or safely inspect an unpublished theme preview.</p>
            </div>
            <div className={styles.options} role="radiogroup" aria-labelledby="ob-target">
              <button type="button" role="radio" aria-checked={target === "live"} className={styles.option} onClick={() => setTarget("live")}>
                <span className={styles.optionTop}>
                  <span className={styles.optionIcon}><Globe aria-hidden="true" /></span>
                  {target === "live" ? <span className={`${ws.pill} ${ws.pill_green}`}><Check aria-hidden="true" />Selected</span> : <span className={`${ws.pill} ${ws.pill_muted}`}>Available</span>}
                </span>
                <h3>Live storefront</h3>
                <p>Audit the customer-facing store exactly as shoppers see it now.</p>
                <small>{profile.domain}</small>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={target === "preview"}
                aria-disabled={!previewAvailable}
                className={styles.option}
                onClick={() => previewAvailable && setTarget("preview")}
              >
                <span className={styles.optionTop}>
                  <span className={styles.optionIcon}><PanelTop aria-hidden="true" /></span>
                  {target === "preview" ? <span className={`${ws.pill} ${ws.pill_green}`}><Check aria-hidden="true" />Selected</span> :
                    <span className={`${ws.pill} ${ws.pill_muted}`}>{previewAvailable ? "Available" : "Not on this plan"}</span>}
                </span>
                <h3>Theme preview</h3>
                <p>Scan an unpublished theme, including password-protected previews.</p>
                <small style={{ color: "#66736d" }}>{previewAvailable ? "Choose the theme in the next step" : "Needs browser capture, which this deployment does not run"}</small>
              </button>
            </div>
            <div className={styles.cardFoot}>
              <span>Typical first scan: 6–12 minutes</span>
              <button type="button" className={ws.btnPrimary} onClick={() => onContinue(target)}>
                <ArrowRight aria-hidden="true" />
                Continue to scan setup
              </button>
            </div>
          </section>
        </div>

        <aside className={styles.asideStack}>
          <div className={styles.darkAside}>
            <ShieldCheck aria-hidden="true" />
            <h2>Clear evidence, no guesswork</h2>
            <p>Verified facts stay separate from AI-assisted observations, so your team always knows what needs review.</p>
            <ul>
              <li><Check aria-hidden="true" />Deterministic checks for links, assets and code</li>
              <li><Check aria-hidden="true" />AI observations always labelled as possible issues</li>
              <li><Check aria-hidden="true" />Read-only by design — no storefront changes</li>
            </ul>
          </div>
          {billing && (
            <div className={ws.card}>
              <h2 className={ws.cardTitle} style={{ fontSize: 15 }}>{planLabel(billing.plan)} includes</h2>
              <p className={ws.cardIntro}>
                {billing.paidTier1Unlimited ? "Unlimited automated scans" : `${billing.freeScanLimit} automated scans per month · ${billing.scansUsed} used`}
              </p>
              <button type="button" className={styles.linkButton} style={{ marginTop: 10 }} onClick={onUpgrade}>Compare plans →</button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

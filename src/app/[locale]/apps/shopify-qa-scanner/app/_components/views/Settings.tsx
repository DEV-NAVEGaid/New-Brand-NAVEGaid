import { useState } from "react";
import { Loader } from "lucide-react";
import ws from "../../../_workspace/workspace.module.css";
import styles from "../app.module.css";
import { planLabel, type Billing, type ShopProfile } from "../model";
import type { SavedSetup } from "./ScanSetup";

/** Plan and billing (PRD §7, FR-25/29), connection facts and saved scan defaults. */
export function Settings({ profile, billing, saved, onUpgrade, onClearSetup }: {
  profile: ShopProfile;
  billing: Billing | null;
  saved: SavedSetup | null;
  onUpgrade: (plan: "starter" | "professional") => Promise<void>;
  onClearSetup: () => void;
}) {
  const [busy, setBusy] = useState<"starter" | "professional" | null>(null);
  const [error, setError] = useState("");
  const upgrade = async (plan: "starter" | "professional") => {
    setBusy(plan);
    setError("");
    try {
      await onUpgrade(plan);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The upgrade could not start.");
      setBusy(null);
    }
  };
  return (
    <div className={ws.root}>
      <header>
        <h1 className={styles.pageTitle}>Settings</h1>
        <p className={styles.pageIntro}>Your plan, how SQA connects to {profile.name}, and your saved scan defaults.</p>
      </header>
      <div className={styles.settingsGrid}>
        <section className={ws.card} id="plans" aria-labelledby="set-plan">
          <h2 id="set-plan" className={ws.cardTitle}>Plan and billing</h2>
          <p className={ws.cardIntro}>Charges appear on your regular Shopify invoice. SQA never collects payment directly.</p>
          {billing && (
            <dl className={styles.dl}>
              <div><dt>Current plan</dt><dd>{planLabel(billing.plan)}</dd></div>
              <div><dt>Automated scans</dt><dd>{billing.paidTier1Unlimited ? "Unlimited" : `${billing.scansUsed} of ${billing.freeScanLimit} used this month`}</dd></div>
              <div><dt>Visual analysis</dt><dd>{billing.paidTier1Unlimited ? (billing.visualLimit ? `${billing.visualUsed} of ${billing.visualLimit} this cycle` : "Quota not configured") : "Starter and Professional"}</dd></div>
            </dl>
          )}
          {billing?.plan !== "professional" && (
            <div className={styles.planButtons}>
              {billing?.plan === "free" && (
                <button type="button" className={ws.btnPrimary} disabled={busy !== null} onClick={() => void upgrade("starter")}>
                  {busy === "starter" && <Loader className={styles.spin} aria-hidden="true" />}Upgrade to Starter
                </button>
              )}
              <button type="button" className={ws.btn} disabled={busy !== null} onClick={() => void upgrade("professional")}>
                {busy === "professional" && <Loader className={styles.spin} aria-hidden="true" />}Upgrade to Professional
              </button>
            </div>
          )}
          {error && <p className={styles.inlineError} role="alert" style={{ marginTop: 10 }}>{error}</p>}
        </section>

        <section className={ws.card} aria-labelledby="set-connection">
          <h2 id="set-connection" className={ws.cardTitle}>Store connection</h2>
          <p className={ws.cardIntro}>Read-only. SQA reports and instructs; it never changes your store.</p>
          <dl className={styles.dl}>
            <div><dt>Store</dt><dd>{profile.name}</dd></div>
            <div><dt>Domain</dt><dd>{profile.domain}</dd></div>
            <div><dt>Shopify address</dt><dd>{profile.shop}</dd></div>
            <div><dt>Access</dt><dd>Read products · Read themes</dd></div>
          </dl>
        </section>

        <section className={ws.card} aria-labelledby="set-data">
          <h2 id="set-data" className={ws.cardTitle}>Data and privacy</h2>
          <p className={ws.cardIntro}>
            Scans, findings and screenshots belong to this store only. Storefront passwords are encrypted and erased when a scan ends.
            Uninstalling the app revokes access and deletes this store&apos;s scan data. SQA collects no customer or order data.
          </p>
        </section>

        <section className={ws.card} aria-labelledby="set-defaults">
          <h2 id="set-defaults" className={ws.cardTitle}>Saved scan setup</h2>
          <p className={ws.cardIntro}>Stored in this browser and used to prefill New scan.</p>
          {saved ? (
            <>
              <dl className={styles.dl}>
                <div><dt>Tier</dt><dd>{saved.tier === "visual" ? "Tier 2 · Visual" : "Tier 1 · Automated"}</dd></div>
                <div><dt>Target</dt><dd>{saved.target === "preview" ? "Theme preview" : "Live storefront"}</dd></div>
                <div><dt>Crawl scope</dt><dd>{saved.pageLimit ? `Up to ${saved.pageLimit} pages` : "Full catalogue"}</dd></div>
              </dl>
              <button type="button" className={ws.btn} style={{ marginTop: 14 }} onClick={onClearSetup}>Clear saved setup</button>
            </>
          ) : (
            <p className={ws.muted} style={{ marginTop: 12 }}>No saved setup. Use “Save setup” on New scan.</p>
          )}
        </section>
      </div>
    </div>
  );
}

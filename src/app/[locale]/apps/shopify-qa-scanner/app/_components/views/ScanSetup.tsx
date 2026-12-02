import { useId, useState, type FormEvent } from "react";
import { CircleCheck, Globe, Loader, PanelTop, Play, SquareCheckBig } from "lucide-react";
import type { ScanTier } from "@/lib/sqa-shopify/types";
import ws from "../../../_workspace/workspace.module.css";
import styles from "../app.module.css";
import type { Billing, ShopProfile, Theme } from "../model";
import type { ScanTarget } from "./Onboarding";

export interface SetupInput {
  tier: ScanTier;
  target: ScanTarget;
  themeId: string | null;
  previewPassword: string;
  pageLimit: number | null;
}

export type SavedSetup = Omit<SetupInput, "previewPassword">;

const SCOPES: readonly { value: number | null; label: string }[] = [
  { value: 100, label: "Up to 100 pages" },
  { value: 250, label: "Up to 250 pages" },
  { value: 500, label: "Up to 500 pages" },
  { value: 1000, label: "Up to 1,000 pages" },
  { value: null, label: "Full catalogue" },
];

/** Rough guide only: real duration depends on response times and robots crawl delays. */
function estimate(limit: number | null): string {
  if (limit === null) return "Estimated duration: depends on catalogue size; large stores can take an hour or more";
  const low = Math.max(2, Math.round((limit * 0.9) / 60));
  const high = Math.max(low + 2, Math.round((limit * 1.8) / 60));
  return `Estimated duration: ${low}–${high} minutes`;
}

/** Figma: SQA scan setup. Tier, target and crawl ceiling (PRD FR-2, FR-3, G-3). */
export function ScanSetup({ profile, billing, themes, initial, busy, onStart, onSave, onUpgrade }: {
  profile: ShopProfile;
  billing: Billing | null;
  themes: readonly Theme[];
  initial: SavedSetup;
  busy: boolean;
  onStart: (input: SetupInput) => Promise<void>;
  onSave: (setup: SavedSetup) => void;
  onUpgrade: () => void;
}) {
  const ids = { url: useId(), theme: useId(), password: useId(), scope: useId() };
  const previewAvailable = Boolean(billing?.previewAvailable);
  const visualReason = !billing?.paidTier1Unlimited ? "Paid add-on" : !billing.visualAvailable ? "Not available on this deployment" : null;
  const [tier, setTier] = useState<ScanTier>(visualReason ? "deterministic" : initial.tier);
  const [target, setTarget] = useState<ScanTarget>(previewAvailable ? initial.target : "live");
  const [themeId, setThemeId] = useState<string | null>(initial.themeId);
  const [passwordOn, setPasswordOn] = useState(false);
  const [password, setPassword] = useState("");
  const [pageLimit, setPageLimit] = useState<number | null>(initial.pageLimit);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const unpublished = themes.filter((theme) => theme.role !== "MAIN");
  const remaining = billing && !billing.paidTier1Unlimited ? billing.freeScanLimit - billing.scansUsed : null;
  const outOfScans = remaining !== null && remaining <= 0;
  const scopeLabel = SCOPES.find((scope) => scope.value === pageLimit)?.label ?? "Full catalogue";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (target === "preview" && !themeId) {
      setError("Choose the theme preview to scan.");
      return;
    }
    if (passwordOn && !password) {
      setError("Enter the storefront password or turn password access off.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await onStart({ tier, target, themeId: target === "preview" ? themeId : null, previewPassword: passwordOn ? password : "", pageLimit });
      setPassword("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The scan could not start.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className={ws.root} onSubmit={submit}>
      <header className={styles.pageHead}>
        <div>
          <h1 className={styles.pageTitle}>Set up a scan</h1>
          <p className={styles.pageIntro}>Choose verified automated checks, optional visual review, and how much of {profile.name} to crawl.</p>
        </div>
        {billing && (
          <span className={`${ws.pill} ${ws.pill_blue}`}>
            {billing.paidTier1Unlimited ? "Unlimited automated scans" : `${billing.scansUsed} / ${billing.freeScanLimit} scans this month`}
          </span>
        )}
      </header>

      <section className={ws.card} aria-labelledby="setup-tiers">
        <h2 id="setup-tiers" className={ws.cardTitle} style={{ fontSize: 20 }}>1. Choose analysis tiers</h2>
        <p className={ws.cardIntro}>The two result classes remain visibly separate in every report.</p>
        <div className={styles.options} role="radiogroup" aria-labelledby="setup-tiers" style={{ marginTop: 18 }}>
          <button type="button" role="radio" aria-checked={tier === "deterministic"} className={styles.option} onClick={() => setTier("deterministic")}>
            <span className={styles.optionTop}><span>Tier 1</span><span>Free · Included</span></span>
            <h3>Automated</h3>
            <p>Deterministic findings — verified facts from repeatable storefront checks.</p>
            <ul className={styles.checkList}>
              <li><CircleCheck aria-hidden="true" />Broken links and missing assets</li>
              <li><CircleCheck aria-hidden="true" />Performance, SEO and structured data</li>
              <li><CircleCheck aria-hidden="true" />Storefront JavaScript and console errors</li>
              <li><CircleCheck aria-hidden="true" />Multilingual, trust and conversion basics</li>
            </ul>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={tier === "visual"}
            aria-disabled={Boolean(visualReason)}
            className={`${styles.option} ${styles.optionTier2}`}
            onClick={() => (visualReason ? onUpgrade() : setTier("visual"))}
          >
            <span className={styles.optionTop}>
              <span className={`${ws.pill} ${ws.pill_violet}`}>Tier 2</span>
              <span className={`${ws.pill} ${ws.pill_violet}`}>{visualReason ?? "Included in your plan"}</span>
            </span>
            <h3>Visual Analysis</h3>
            <p>AI-assisted observations. Suggestions require human review and are never marked confirmed.</p>
            <ul className={`${styles.checkList} ${styles.violetList}`}>
              <li><CircleCheck aria-hidden="true" />Possible mobile layout concerns</li>
              <li><CircleCheck aria-hidden="true" />Possible visual hierarchy inconsistencies</li>
              <li><CircleCheck aria-hidden="true" />Possible trust and conversion friction</li>
            </ul>
            <small style={{ color: "#6941c6" }}>{visualReason === "Paid add-on" ? "Upgrade to Starter to include it →" : "Results appear as “Possible issues — review these.”"}</small>
          </button>
        </div>
      </section>

      <div className={styles.setupGrid}>
        <section className={`${ws.card} ${styles.stepCard}`} aria-labelledby="setup-target">
          <div>
            <h2 id="setup-target" className={ws.cardTitle} style={{ fontSize: 20 }}>2. Scan target</h2>
            <p className={ws.cardIntro}>
              {target === "live" ? "Live storefront selected. Switch to a theme preview when validating a theme before publish." : "Theme preview selected. SQA reads the unpublished theme without publishing or editing it."}
            </p>
          </div>
          <div className={styles.segmented} role="group" aria-label="Scan target">
            <button type="button" className={styles.segment} aria-pressed={target === "live"} onClick={() => setTarget("live")}>
              <Globe aria-hidden="true" />Live storefront
            </button>
            <button type="button" className={styles.segment} aria-pressed={target === "preview"} disabled={!previewAvailable} onClick={() => setTarget("preview")} title={previewAvailable ? undefined : "Theme previews need browser capture, which this deployment does not run."}>
              <PanelTop aria-hidden="true" />Preview URL
            </button>
          </div>
          {target === "live" ? (
            <label className={styles.field} htmlFor={ids.url}>
              <span>Storefront URL</span>
              <input id={ids.url} className={styles.input} value={`https://${profile.domain}`} disabled readOnly />
            </label>
          ) : (
            <label className={styles.field} htmlFor={ids.theme}>
              <span>Theme</span>
              <select id={ids.theme} className={styles.input} value={themeId ?? ""} onChange={(event) => setThemeId(event.target.value || null)}>
                <option value="">Choose a theme…</option>
                {unpublished.map((theme) => <option key={theme.id} value={theme.id}>{theme.name} ({theme.role.toLowerCase()})</option>)}
              </select>
            </label>
          )}
          <div className={styles.toggleRow}>
            <span>
              Password-protected preview
              <small>{previewAvailable ? "Securely provide storefront password" : "Not available on this deployment"}</small>
            </span>
            <button type="button" role="switch" aria-checked={passwordOn} aria-label="Password-protected preview" className={styles.switch} disabled={!previewAvailable} onClick={() => setPasswordOn((value) => !value)} />
          </div>
          {passwordOn && (
            <label className={styles.field} htmlFor={ids.password}>
              <span>Storefront password</span>
              <input id={ids.password} className={styles.input} type="password" autoComplete="off" maxLength={256} value={password} onChange={(event) => setPassword(event.target.value)} />
            </label>
          )}
        </section>

        <section className={`${ws.card} ${styles.stepCard}`} aria-labelledby="setup-scope">
          <div>
            <h2 id="setup-scope" className={ws.cardTitle} style={{ fontSize: 20 }}>3. Crawl scope</h2>
            <p className={ws.cardIntro}>Set a practical ceiling. Critical routes are always prioritized first.</p>
          </div>
          <label className={styles.field} htmlFor={ids.scope}>
            <span>Scope</span>
            <select id={ids.scope} className={styles.input} value={pageLimit ?? "all"} onChange={(event) => setPageLimit(event.target.value === "all" ? null : Number(event.target.value))}>
              {SCOPES.map((scope) => <option key={scope.label} value={scope.value ?? "all"}>{scope.label}</option>)}
            </select>
          </label>
          <small style={{ color: "#66736d", fontSize: 12 }}>{estimate(pageLimit)}</small>
          <ul className={styles.scopeList}>
            <li><SquareCheckBig aria-hidden="true" />Homepage and navigation<span>Always</span></li>
            <li><SquareCheckBig aria-hidden="true" />Products and collections<span>From the catalogue</span></li>
            <li><SquareCheckBig aria-hidden="true" />Pages, blog and policies<span>From links and sitemap</span></li>
            <li><SquareCheckBig aria-hidden="true" />Locale variants<span>When published</span></li>
          </ul>
        </section>
      </div>

      <section className={`${ws.card} ${styles.readyBar}`} aria-live="polite">
        <div>
          <b>Ready to scan {profile.name}</b>
          <small>
            {tier === "visual" ? "Tier 2 Visual" : "Tier 1 Automated"} · {target === "live" ? "Live storefront" : "Theme preview"} · {scopeLabel}
            {" · Uses 1 scan"}{remaining !== null && ` (${remaining} left this month)`}
          </small>
          {(error || outOfScans || busy) && (
            <p className={styles.inlineError} role="alert" style={{ marginTop: 6 }}>
              {error || (busy ? "A scan is already running. It must finish before you start another." : "You have used all free scans this month. Upgrade for unlimited automated scans.")}
            </p>
          )}
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="button" className={ws.btn} onClick={() => onSave({ tier, target, themeId, pageLimit })}>Save setup</button>
          <button type="submit" className={ws.btnPrimary} disabled={submitting || busy || outOfScans}>
            {submitting ? <Loader className={styles.spin} aria-hidden="true" /> : <Play aria-hidden="true" />}
            {submitting ? "Starting…" : "Start scan"}
          </button>
        </div>
      </section>
    </form>
  );
}

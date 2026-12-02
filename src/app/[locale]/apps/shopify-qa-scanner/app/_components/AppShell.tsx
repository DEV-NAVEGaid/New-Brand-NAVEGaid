import { useEffect, useRef, useState, type ReactNode } from "react";
import { Bell, CircleHelp, History, LayoutDashboard, ListChecks, ScanSearch, Settings } from "lucide-react";
import { formatDateTime, scanLabel } from "../../_workspace/model";
import { isActive, planLabel, type Billing, type ScanSummary, type ShopProfile } from "./model";
import styles from "./app.module.css";

export type View = "onboarding" | "overview" | "report" | "new" | "progress" | "findings" | "finding" | "history" | "settings";

const NAV: readonly { view: View; label: string; icon: typeof LayoutDashboard; matches: readonly View[] }[] = [
  { view: "overview", label: "Overview", icon: LayoutDashboard, matches: ["overview", "report", "onboarding"] },
  { view: "new", label: "New scan", icon: ScanSearch, matches: ["new"] },
  { view: "findings", label: "Findings", icon: ListChecks, matches: ["findings", "finding"] },
  { view: "history", label: "Scan history", icon: History, matches: ["history", "progress"] },
  { view: "settings", label: "Settings", icon: Settings, matches: ["settings"] },
];

function usage(billing: Billing | null) {
  if (!billing) return { label: "", ratio: 0, short: "" };
  if (billing.paidTier1Unlimited) {
    const limit = billing.visualLimit;
    return {
      short: limit ? `${billing.visualUsed} / ${limit}` : "Unlimited",
      ratio: limit ? Math.min(1, billing.visualUsed / limit) : 0,
      label: limit ? `${billing.visualUsed} / ${limit} visual scans this cycle` : "Unlimited automated scans",
    };
  }
  return {
    short: `${billing.scansUsed} / ${billing.freeScanLimit}`,
    ratio: Math.min(1, billing.scansUsed / billing.freeScanLimit),
    label: `${billing.scansUsed} / ${billing.freeScanLimit} scans this month`,
  };
}

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]?.toUpperCase()).join("") || "S";

export function AppShell({ profile, billing, scans, view, onNavigate, onOpenScan, children }: {
  profile: ShopProfile;
  billing: Billing | null;
  scans: readonly ScanSummary[];
  view: View;
  onNavigate: (view: View) => void;
  onOpenScan: (scan: ScanSummary) => void;
  children: ReactNode;
}) {
  const plan = usage(billing);
  const navItem = (item: (typeof NAV)[number]) => (
    <button key={item.view} type="button" className={styles.navItem} aria-current={item.matches.includes(view) ? "page" : undefined} onClick={() => onNavigate(item.view)}>
      <item.icon aria-hidden="true" />
      {item.label}
    </button>
  );
  return (
    <div className={styles.app}>
      <aside className={styles.sidebar} aria-label="SQA">
        <div className={styles.brand}>
          <span className={styles.brandMark} aria-hidden="true">S</span>
          <span><b>SQA</b><small>Shopify QA Scanner</small></span>
        </div>
        <div className={styles.storeCard}>
          <b>{profile.name}</b>
          <small>{profile.domain}</small>
        </div>
        <nav aria-label="Main">
          <ul className={styles.nav}>{NAV.map((item) => <li key={item.view}>{navItem(item)}</li>)}</ul>
        </nav>
        {billing && (
          <div className={styles.planCard}>
            <div className={styles.planTop}><span>{planLabel(billing.plan)}</span><span>{plan.short}</span></div>
            <div className={styles.meter} role="meter" aria-label={plan.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(plan.ratio * 100)}>
              <i style={{ width: `${plan.ratio * 100}%` }} />
            </div>
            <small>{plan.label}</small>
            <button type="button" className={styles.linkButton} onClick={() => onNavigate("settings")}>View upgrade options →</button>
          </div>
        )}
      </aside>

      <div className={styles.mainColumn}>
        <header className={styles.topbar}>
          <div className={styles.mobileStore}>
            <b>{profile.name}</b>
            <small>{profile.domain}</small>
          </div>
          <p className={`${styles.connected} ${styles.desktopOnly}`} style={{ margin: 0 }}><i aria-hidden="true" />Connected · Read-only access</p>
          <div className={styles.topActions}>
            <a className={styles.iconButton} href="/en/apps/shopify-qa-scanner#sqa-catalogue" target="_blank" rel="noopener noreferrer" aria-label="Scan methodology (opens in a new tab)">
              <CircleHelp aria-hidden="true" />
            </a>
            <Notifications scans={scans} onOpenScan={onOpenScan} />
            <span className={styles.avatar} aria-hidden="true">{initials(profile.name)}</span>
          </div>
        </header>
        {billing && (
          <div className={styles.mobilePlan}>
            <div><span>{planLabel(billing.plan)}</span><span>{plan.label}</span></div>
            <div className={styles.meter}><i style={{ width: `${plan.ratio * 100}%` }} /></div>
          </div>
        )}
        <nav className={styles.tabs} aria-label="Main">{NAV.map(navItem)}</nav>
        <main className={styles.content}>
          {children}
          <footer className={styles.appFooter}>
            <span>SQA is read-only and never mutates your store.</span>
            <nav aria-label="SQA resources">
              <a href="https://www.navegaid.com/en/contact" target="_blank" rel="noopener noreferrer">Support</a>·
              <a href="https://www.navegaid.com/en/privacy" target="_blank" rel="noopener noreferrer">Privacy</a>·
              <a href="https://www.navegaid.com/en/apps/shopify-qa-scanner#sqa-catalogue" target="_blank" rel="noopener noreferrer">Scan methodology</a>
            </nav>
          </footer>
        </main>
      </div>
    </div>
  );
}

/** Recent scan events; the dot marks a scan that finished since the panel was last opened. */
function Notifications({ scans, onOpenScan }: { scans: readonly ScanSummary[]; onOpenScan: (scan: ScanSummary) => void }) {
  const [open, setOpen] = useState(false);
  const [seenAt, setSeenAt] = useState(() => Date.now());
  const panel = useRef<HTMLDivElement>(null);
  const recent = scans.slice(0, 6);
  const unseen = scans.some((scan) => (scan.finishedAtMs ?? 0) > seenAt);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !panel.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const describe = (scan: ScanSummary) =>
    isActive(scan.status) ? "Scan in progress" : scan.status === "complete" ? "Report ready" : "Scan did not finish";

  return (
    <div ref={panel} style={{ position: "relative" }}>
      <button
        type="button"
        className={styles.iconButton}
        aria-label={unseen ? "Notifications, new report ready" : "Notifications"}
        aria-expanded={open}
        onClick={() => {
          setOpen((value) => !value);
          setSeenAt(Date.now());
        }}
      >
        <Bell aria-hidden="true" />
        {unseen && <span className={styles.badgeDot} aria-hidden="true" />}
      </button>
      {open && (
        <div className={styles.popover} role="dialog" aria-label="Recent scans">
          <h2>Recent scans</h2>
          {recent.length === 0 ? (
            <p className="muted" style={{ margin: "0 8px 8px", color: "#5f6b66", fontSize: 13 }}>No scans yet.</p>
          ) : recent.map((scan) => (
            <button key={scan.id} type="button" className={styles.popoverItem} onClick={() => { setOpen(false); onOpenScan(scan); }}>
              {describe(scan)} · #{scanLabel(scan.id, scan.createdAtMs)}
              <small>{formatDateTime(scan.finishedAtMs ?? scan.createdAtMs, "en")}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CircleCheck, CircleAlert, X } from "lucide-react";
import { z } from "zod";
import { workspaceCopy } from "../../_workspace/copy";
import { scanLabel, type WsFinding } from "../../_workspace/model";
import { Workspace } from "../../_workspace/Workspace";
import ws from "../../_workspace/workspace.module.css";
import { AppShell, type View } from "./AppShell";
import { isActive, remainingScans, toFinding, toWorkspace, type Billing, type ScanDetail, type ScanSummary, type ShopProfile, type Theme } from "./model";
import { FindingDetail } from "./views/FindingDetail";
import { FindingsCatalogue } from "./views/FindingsCatalogue";
import { Onboarding, type ScanTarget } from "./views/Onboarding";
import { ReportOverview } from "./views/ReportOverview";
import { ScanHistory } from "./views/ScanHistory";
import { ScanProgress, type ActivityEvent } from "./views/ScanProgress";
import { ScanSetup, type SavedSetup, type SetupInput } from "./views/ScanSetup";
import { Settings } from "./views/Settings";
import styles from "./app.module.css";

declare global {
  interface Window {
    shopify?: { idToken(): Promise<string> };
  }
}

type Route = { view: View | null; scan: string | null; finding: string | null };
type Toast = { tone: "ok" | "error"; text: string } | null;

const POLL_MS = 4000;
const SETUP_KEY = "sqa:scan-setup";
const VIEWS: readonly View[] = ["onboarding", "overview", "report", "new", "progress", "findings", "finding", "history", "settings"];
const DEFAULT_SETUP: SavedSetup = { tier: "deterministic", target: "live", themeId: null, pageLimit: 500 };

// localStorage is user-controlled: validate before prefilling a scan from it.
const setupSchema = z.object({
  tier: z.enum(["deterministic", "visual"]),
  target: z.enum(["live", "preview"]),
  themeId: z.string().regex(/^gid:\/\/shopify\/OnlineStoreTheme\/\d+$/).nullable(),
  pageLimit: z.union([z.literal(100), z.literal(250), z.literal(500), z.literal(1000), z.null()]),
});

function readSetup(): SavedSetup | null {
  try {
    const parsed = setupSchema.safeParse(JSON.parse(localStorage.getItem(SETUP_KEY) ?? "null"));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function writeSetup(setup: SavedSetup | null) {
  try {
    if (setup) localStorage.setItem(SETUP_KEY, JSON.stringify(setup));
    else localStorage.removeItem(SETUP_KEY);
  } catch {
    // Storage blocked (private mode / partitioned iframe): setup simply is not remembered.
  }
}

function readRoute(): Route {
  const params = new URLSearchParams(window.location.search);
  const view = params.get("view") as View | null;
  return { view: view && VIEWS.includes(view) ? view : null, scan: params.get("scan"), finding: params.get("finding") };
}

async function appBridge(): Promise<NonNullable<Window["shopify"]>> {
  for (let waited = 0; waited < 10_000; waited += 100) {
    if (window.shopify) return window.shopify;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("Open this app from your Shopify admin.");
}

/** Every call carries a fresh App Bridge session token; the server derives the shop from it. */
async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await (await appBridge()).idToken();
  const response = await fetch(path, {
    ...init,
    cache: "no-store",
    headers: { authorization: `Bearer ${token}`, ...(init.body ? { "content-type": "application/json" } : {}), ...init.headers },
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error ?? "The request could not be completed. Please retry.");
  return data;
}

const message = (reason: unknown, fallback: string) => (reason instanceof Error ? reason.message : fallback);

export function EmbeddedApp() {
  const [phase, setPhase] = useState<"connecting" | "ready" | "error">("connecting");
  const [fatal, setFatal] = useState("");
  const [profile, setProfile] = useState<ShopProfile | null>(null);
  const [billing, setBilling] = useState<Billing | null>(null);
  const [scans, setScans] = useState<ScanSummary[]>([]);
  const [themes, setThemes] = useState<Theme[]>([]);
  const [details, setDetails] = useState<Record<string, ScanDetail>>({});
  const [route, setRoute] = useState<Route>({ view: null, scan: null, finding: null });
  const [toast, setToast] = useState<Toast>(null);
  const [activity, setActivity] = useState<ActivityEvent[]>([]);
  const [saved, setSaved] = useState<SavedSetup | null>(null);
  const [setupTarget, setSetupTarget] = useState<ScanTarget | null>(null);
  const loading = useRef(new Set<string>());

  const notify = useCallback((tone: "ok" | "error", text: string) => setToast({ tone, text }), []);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), toast.tone === "error" ? 8000 : 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // URL-backed routing keeps Shopify's own query parameters (shop, host, …) and supports back/forward.
  const navigate = useCallback((next: Partial<Route> & { view: View }, replace = false) => {
    const params = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries({ view: next.view, scan: next.scan ?? null, finding: next.finding ?? null })) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    const url = `${window.location.pathname}?${params}`;
    if (replace) window.history.replaceState(null, "", url);
    else window.history.pushState(null, "", url);
    setRoute({ view: next.view, scan: next.scan ?? null, finding: next.finding ?? null });
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    setRoute(readRoute());
    setSaved(readSetup());
    const onPop = () => setRoute(readRoute());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const refresh = useCallback(async () => {
    const [nextBilling, list] = await Promise.all([
      api<Billing>("/api/sqa/shopify/billing"),
      api<{ scans: ScanSummary[] }>("/api/sqa/shopify/scans"),
    ]);
    setBilling(nextBilling);
    setScans(list.scans);
    return list.scans;
  }, []);

  const loadDetail = useCallback(async (id: string, force = false) => {
    if (loading.current.has(id)) return;
    loading.current.add(id);
    try {
      const detail = await api<ScanDetail>(`/api/sqa/shopify/scans/${id}`);
      setDetails((current) => (force || !current[id]?.report ? { ...current, [id]: detail } : current));
    } catch (reason) {
      notify("error", message(reason, "The report could not be loaded."));
    } finally {
      loading.current.delete(id);
    }
  }, [notify]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Token exchange stores the offline token on first open and is idempotent afterwards.
        const session = await api<ShopProfile & { installed: boolean }>("/api/sqa/shopify/session", { method: "POST" });
        if (cancelled) return;
        setProfile({ shop: session.shop, name: session.name, domain: session.domain });
        await refresh();
        const themeList = await api<{ themes: { nodes: Theme[] } }>("/api/sqa/shopify/themes").catch(() => null);
        if (cancelled) return;
        setThemes(themeList?.themes.nodes ?? []);
        setPhase("ready");
      } catch (reason) {
        if (cancelled) return;
        setFatal(message(reason, "The app could not connect to your store."));
        setPhase("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  const active = scans.find((scan) => isActive(scan.status)) ?? null;
  const completed = useMemo(() => scans.filter((scan) => scan.status === "complete"), [scans]);
  const latest = completed[0] ?? null;

  // Resolve the landing view once data is in: running scan → progress, any report → overview, else onboarding.
  const view: View = route.view ?? (active ? "progress" : latest ? "overview" : "onboarding");

  // While a scan runs: poll the list for progress and the scan itself (a poll also resumes a stalled slice server-side).
  const lastSeen = useRef<{ id: string; stage: string | null; pages: number } | null>(null);
  useEffect(() => {
    if (phase !== "ready" || !active) return;
    const tick = async () => {
      try {
        await api(`/api/sqa/shopify/scans/${active.id}`);
        const list = await refresh();
        const now = list.find((scan) => scan.id === active.id);
        if (!now) return;
        if (now.status === "complete") {
          notify("ok", `Report ready · Scan #${scanLabel(now.id, now.createdAtMs)}`);
          void loadDetail(now.id, true);
          if (readRoute().view === "progress" || !readRoute().view) navigate({ view: "overview", scan: now.id }, true);
        } else if (now.status === "failed") {
          notify("error", now.error ?? "The scan did not finish. Quota was returned.");
        }
      } catch {
        // Transient: the next tick retries; the scan itself keeps running server-side.
      }
    };
    const timer = window.setInterval(() => void tick(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [phase, active, refresh, loadDetail, navigate, notify]);

  // Activity log: only transitions this page actually observed.
  useEffect(() => {
    if (!active) return;
    const previous = lastSeen.current;
    const at = Date.now();
    const events: ActivityEvent[] = [];
    if (!previous || previous.id !== active.id) {
      events.push({ at, text: active.status === "queued" ? "Scan queued" : "Scan running" });
    } else {
      if (previous.stage !== active.stage && active.stage) {
        events.push({ at, text: ({ catalogue: "Reading catalogue and theme", crawl: "Crawling storefront", probe: "Checking links and images", render: "Rendering key pages", score: "Scoring checks", history: "Comparing with previous scans" } as Record<string, string>)[active.stage] ?? active.stage });
      }
      if (active.pagesInspected > previous.pages) events.push({ at, text: `${active.pagesInspected} pages processed` });
    }
    lastSeen.current = { id: active.id, stage: active.stage, pages: active.pagesInspected };
    if (events.length) setActivity((current) => (previous?.id === active.id ? [...current, ...events].slice(-40) : events));
  }, [active]);

  const overviewId = view === "overview" || view === "report" ? route.scan ?? latest?.id ?? null : latest?.id ?? null;
  useEffect(() => {
    if (phase === "ready" && overviewId && completed.some((scan) => scan.id === overviewId) && !details[overviewId]?.report) void loadDetail(overviewId);
  }, [phase, overviewId, completed, details, loadDetail]);

  const startScan = useCallback(async (input: SetupInput) => {
    const created = await api<{ id: string }>("/api/sqa/shopify/scans", {
      method: "POST",
      body: JSON.stringify({
        tier: input.tier,
        ...(input.themeId ? { themeId: input.themeId } : {}),
        ...(input.previewPassword ? { previewPassword: input.previewPassword } : {}),
        pageLimit: input.pageLimit,
      }),
    });
    setActivity([]);
    lastSeen.current = null;
    await refresh();
    navigate({ view: "progress", scan: created.id });
  }, [refresh, navigate]);

  const upgrade = useCallback(async (plan: "starter" | "professional") => {
    const { confirmationUrl } = await api<{ confirmationUrl: string }>("/api/sqa/shopify/billing", { method: "POST", body: JSON.stringify({ plan }) });
    // Shopify's approval page must load in the top frame, outside the embedded iframe.
    window.open(confirmationUrl, "_top");
  }, []);

  const setDismissed = useCallback(async (scanId: string, finding: WsFinding, dismissed: boolean, reason?: string) => {
    if (!finding.docId) throw new Error("This finding cannot be dismissed yet.");
    await api("/api/sqa/shopify/findings", { method: "PATCH", body: JSON.stringify({ id: finding.docId, dismissed, ...(reason ? { reason } : {}) }) });
    setDetails((current) => {
      const detail = current[scanId];
      if (!detail?.history) return current;
      return {
        ...current,
        [scanId]: { ...detail, history: detail.history.map((entry) => entry.id === finding.docId ? { ...entry, dismissed, dismissalReason: dismissed ? reason ?? null : null } : entry) },
      };
    });
    notify("ok", dismissed ? "Finding dismissed. It stays dismissed on later scans." : "Finding restored.");
  }, [notify]);

  if (phase === "connecting" || !profile) {
    return phase === "error" ? (
      <main className={styles.app} style={{ display: "block" }}>
        <div className={styles.notice} role="alert">
          <h1>SQA could not connect</h1>
          <p>{fatal}</p>
          <button type="button" className={ws.btn} onClick={() => window.location.reload()}>Try again</button>
        </div>
      </main>
    ) : (
      <main className={styles.app} style={{ display: "block" }}>
        <p className={styles.notice} role="status">Connecting to your store…</p>
      </main>
    );
  }

  const copy = workspaceCopy.en;
  const overviewDetail = overviewId ? details[overviewId] : undefined;
  const overviewReport = overviewDetail ? toWorkspace(overviewDetail, scans, profile, billing) : null;
  const latestDetail = latest ? details[latest.id] : undefined;
  const latestReport = latestDetail ? toWorkspace(latestDetail, scans, profile, billing) : null;
  const findings = (latestDetail?.history ?? []).map(toFinding);
  const fixes = new Map((latestDetail?.fixes ?? []).map((fix) => [fix.key, fix.instructions]));
  const progressScan = (route.scan && scans.find((scan) => scan.id === route.scan)) || active;
  const openScan = (scan: ScanSummary) => navigate(isActive(scan.status) ? { view: "progress", scan: scan.id } : { view: "overview", scan: scan.id });
  const skeleton = <div className={ws.root}><div className={styles.skeletonBlock} /><div className={styles.skeletonBlock} style={{ height: 240 }} /></div>;
  const upgradeOverlay = (
    <div className={styles.upgrade}>
      <h2>Upgrade To Starter For Full Visual Analysis</h2>
      <p>Unlock screenshots, responsive checks and AI-assisted observations in one workspace.</p>
      <button type="button" className={styles.upgradeButton} onClick={() => navigate({ view: "settings" })}>Upgrade to Starter</button>
    </div>
  );

  let body: React.ReactNode;
  switch (view) {
    case "onboarding":
      body = (
        <Onboarding
          profile={profile}
          billing={billing}
          onUpgrade={() => navigate({ view: "settings" })}
          onContinue={(target) => {
            setSetupTarget(target);
            navigate({ view: "new" });
          }}
        />
      );
      break;
    case "new":
      body = (
        <ScanSetup
          key={setupTarget ?? "saved"}
          profile={profile}
          billing={billing}
          themes={themes}
          initial={{ ...(saved ?? DEFAULT_SETUP), ...(setupTarget ? { target: setupTarget } : {}) }}
          busy={Boolean(active)}
          onStart={startScan}
          onSave={(setup) => {
            writeSetup(setup);
            setSaved(setup);
            notify("ok", "Scan setup saved for next time.");
          }}
          onUpgrade={() => navigate({ view: "settings" })}
        />
      );
      break;
    case "progress":
      body = progressScan && isActive(progressScan.status) ? (
        <ScanProgress profile={profile} scan={progressScan} activity={activity} onRunAnother={() => navigate({ view: "new" })} />
      ) : (
        <ScanHistory scans={scans} onOpen={openScan} onNewScan={() => navigate({ view: "new" })} />
      );
      break;
    case "findings":
      body = latest ? (latestDetail ? <FindingsCatalogue findings={findings} report={latestReport} onOpen={(finding) => navigate({ view: "finding", finding: finding.key })} /> : skeleton) : (
        <EmptyState title="No findings yet" body="Run your first scan to see verified findings here." action="Set up a scan" onAction={() => navigate({ view: "new" })} />
      );
      break;
    case "finding": {
      const finding = findings.find((entry) => entry.key === route.finding);
      body = !latestDetail ? skeleton : finding && latest ? (
        <FindingDetail
          finding={finding}
          fix={fixes.get(finding.key) ?? null}
          scanLabel={scanLabel(latest.id, latest.createdAtMs)}
          canRescan={!active}
          onBack={() => navigate({ view: "findings" })}
          onCategory={() => navigate({ view: "findings" })}
          onDismiss={(dismissed, reason) => setDismissed(latest.id, finding, dismissed, reason)}
          onRescan={() => void startScan({ ...(saved ?? DEFAULT_SETUP), target: "live", themeId: null, previewPassword: "" }).catch((reason) => notify("error", message(reason, "The scan could not start.")))}
        />
      ) : (
        <EmptyState title="Finding not found" body="It may belong to an older scan. Open the findings list for the latest scan." action="Back to findings" onAction={() => navigate({ view: "findings" })} />
      );
      break;
    }
    case "history":
      body = <ScanHistory scans={scans} onOpen={openScan} onNewScan={() => navigate({ view: "new" })} />;
      break;
    case "settings":
      body = (
        <Settings
          profile={profile}
          billing={billing}
          saved={saved}
          onUpgrade={upgrade}
          onClearSetup={() => {
            writeSetup(null);
            setSaved(null);
            notify("ok", "Saved setup cleared.");
          }}
        />
      );
      break;
    default:
      body = !latest ? (
        <EmptyState
          title={active ? "Your first scan is running" : "No reports yet"}
          body={active ? "The report appears here as soon as it finishes." : "Run a scan to see your store health."}
          action={active ? "View progress" : "Set up a scan"}
          onAction={() => navigate(active ? { view: "progress", scan: active.id } : { view: "new" })}
        />
      ) : !overviewReport ? skeleton : view === "report" ? (
        <Workspace
          key={`${overviewId}-${route.finding ?? ""}`}
          report={overviewReport}
          copy={copy}
          locale="en"
          remainingScans={remainingScans(billing)}
          onRunScan={() => navigate({ view: active ? "progress" : "new", scan: active?.id })}
          onCompare={() => navigate({ view: "history" })}
          onExport={() => window.print()}
          onViewHistory={() => navigate({ view: "history" })}
          aiOverlay={overviewReport.ai.kind === "upgrade" ? upgradeOverlay : undefined}
          initialFocus={route.finding}
        />
      ) : (
        <ReportOverview
          report={overviewReport}
          onCompare={() => navigate({ view: "history" })}
          onExport={() => window.print()}
          onOpenCheck={(check) => navigate({ view: "report", scan: overviewId, finding: check.checkId })}
          onOpenReport={() => navigate({ view: "report", scan: overviewId })}
          onHistory={() => navigate({ view: "history" })}
          onReviewObservations={() => navigate({ view: "findings" })}
          onUpgrade={() => navigate({ view: "settings" })}
        />
      );
  }

  return (
    <AppShell profile={profile} billing={billing} scans={scans} view={view} onNavigate={(next) => navigate({ view: next, scan: next === "progress" ? active?.id : undefined })} onOpenScan={openScan}>
      {body}
      {toast && (
        <div className={`${styles.toast} ${toast.tone === "error" ? styles.toastError : ""}`} role={toast.tone === "error" ? "alert" : "status"}>
          {toast.tone === "error" ? <CircleAlert aria-hidden="true" /> : <CircleCheck aria-hidden="true" />}
          <span>{toast.text}</span>
          <button type="button" aria-label="Dismiss notification" onClick={() => setToast(null)}><X aria-hidden="true" /></button>
        </div>
      )}
    </AppShell>
  );
}

function EmptyState({ title, body, action, onAction }: { title: string; body: string; action: string; onAction: () => void }) {
  return (
    <div className={ws.root}>
      <section className={`${ws.card} ${ws.empty}`} style={{ padding: "56px 20px" }}>
        <h1 className={ws.cardTitle} style={{ fontSize: 22 }}>{title}</h1>
        <p style={{ margin: 0 }}>{body}</p>
        <button type="button" className={ws.btnPrimary} onClick={onAction}>{action}</button>
      </section>
    </div>
  );
}

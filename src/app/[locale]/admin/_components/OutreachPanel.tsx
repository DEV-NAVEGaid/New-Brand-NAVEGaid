"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Clock,
  ExternalLink,
  GitCommitHorizontal,
  Globe,
  Hammer,
  Link2,
  Link2Off,
  LoaderCircle,
  Mail,
  MapPin,
  Palette,
  PencilLine,
  Phone,
  RefreshCw,
  RotateCw,
  Search,
  Send,
  Sheet as SheetIcon,
  Star,
  Trash2,
  Undo2,
  Users,
} from "lucide-react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils/cn";
import { outreachEmail } from "@/lib/email-templates/outreachTemplate";
import type { getSetupStatus } from "@/lib/outreach/config";
import { siteType, type Lead, type SiteType } from "@/lib/outreach/leads";
import { personalLine } from "@/lib/outreach/personalLine";
import type { Cost, EmailDraft, Prospect, ProspectStatus } from "@/lib/outreach/store";
import { Empty, ErrorBlock, LoadingBlock, Section, TableCard, useAdminData, type Load } from "./AppsPanels";
import { SiteThemeEditor } from "./SiteThemeEditor";
import { Skeleton } from "./Skeleton";
import { StatCard } from "./StatCard";
import TablePagination, { paginate, type PageSize } from "./TablePagination";

export interface PanelProps {
  csrfToken: string;
  onLogout: () => void;
  onToast: (message: string) => void;
  /** Unsaved email edits: the console asks before switching tabs, like it does for the theme editor. */
  onDirtyChange: (dirty: boolean) => void;
  refreshToken: number;
}

export const DISCARD_MESSAGE = "You have unsaved changes. Leave and discard them?";

const STATUS: Record<ProspectStatus, { label: string; badge: BadgeProps["variant"] }> = {
  new: { label: "Queued", badge: "default" },
  generating: { label: "Building site", badge: "pending" },
  ready: { label: "Awaiting approval", badge: "cta" },
  sent: { label: "Sent", badge: "sent" },
  failed: { label: "Failed", badge: "failed" },
  skipped: { label: "Skipped", badge: "archived" },
  archived: { label: "Archived", badge: "archived" },
};
const STATUSES = Object.keys(STATUS) as ProspectStatus[];

const SITE_TYPE: Record<SiteType, string> = {
  company_profile: "Company profile",
  online_store: "Online store",
};

/** A reviewer's change is with the site engine; the published site stays as it is meanwhile. */
const isRevising = (p: Prospect) => p.status === "generating" && p.revisions?.at(-1)?.state === "running";
const statusOf = (p: Prospect) => (isRevising(p) ? { label: "Revising site", badge: STATUS.generating.badge } : STATUS[p.status]);
const MAX_INSTRUCTION = 1_000; // as the pipeline allows

export const FIELD =
  "w-full rounded-lg border border-ops-line bg-white px-3 py-2 text-sm text-ops-ink transition-[border-color,box-shadow] focus:outline-hidden focus:border-ops-ink/50 focus:ring-2 focus:ring-ops-ink/10";

export function timeAgo(iso: string | null) {
  if (!iso) return "";
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

/** "38 min", "1 h 12 min": from `from` to `to` (or now). */
function duration(from: string, to?: string | null) {
  const m = Math.max(0, Math.round(((to ? Date.parse(to) : Date.now()) - Date.parse(from)) / 60_000));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

/** How long the build (or revision) has taken so far, or took once the site came in. */
function BuildTime({ p }: { p: Prospect }) {
  const start = p.buildStartedAt;
  const last = p.revisions?.at(-1);
  const revised = last?.state === "done" && last.finishedAt === p.generatedAt;
  const text = !start
    ? null
    : p.status === "generating"
      ? `${duration(start)} so far`
      : p.generatedAt && p.generatedAt > start
        ? `${revised ? "Revised" : "Built"} in ${duration(start, p.generatedAt)}`
        : null;
  return text ? (
    <span className="inline-flex items-center gap-1 tabular-nums">
      <Clock aria-hidden className="h-3.5 w-3.5" />
      {text}
    </span>
  ) : null;
}

/** "$0.61", "$0.0042", "≥ $0.61" when a model had no price (the real figure is higher). */
export function formatCost(cost: Cost | null | undefined) {
  if (!cost) return null;
  const digits = cost.usd > 0 && cost.usd < 0.01 ? 4 : 2;
  return `${cost.partial ? "≥ " : ""}$${cost.usd.toFixed(digits)}`;
}

const COST_HINT = "Claude's cost as the site engine estimates it from token usage at batch prices";

/** All prospects together: what Claude cost in all, and per site build on average (each prospect's last build). */
export function costTotals(prospects: Prospect[]) {
  const add = (a: Cost | null, b: Cost | null | undefined): Cost | null =>
    b ? { usd: (a?.usd ?? 0) + b.usd, ...((a?.partial || b.partial) && { partial: true }) } : a;
  const built = prospects.filter((p) => p.buildCost);
  const builds = built.reduce<Cost | null>((sum, p) => add(sum, p.buildCost), null);
  return {
    spent: prospects.reduce<Cost | null>((sum, p) => add(sum, p.spent), null),
    builds: built.length,
    perBuild: builds && { ...builds, usd: builds.usd / built.length },
  };
}

/** Loads again after `ms` while it is set (a build or a GitHub Pages deploy in progress). */
export function usePoll(ms: number | null, refresh: () => void) {
  // The latest refresh, read when the timer fires: callers pass a new function on every render, and
  // restarting the timer on each render (a toast, a click) kept pushing the next load further away.
  const latest = useRef(refresh);
  useEffect(() => {
    latest.current = refresh;
  });
  useEffect(() => {
    if (ms === null) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // A hidden tab waits until it is shown again: each load costs Firestore reads (free tier).
    const run = () => {
      if (document.hidden) return document.addEventListener("visibilitychange", run, { once: true });
      latest.current();
      timer = setTimeout(run, ms);
    };
    timer = setTimeout(run, ms);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", run);
    };
  }, [ms]);
}

// While a build waits. The engine only delivers a finished site when a load asks it (in after(), so that load
// still shows it building) and is asked once a minute at most: polling at that rate shows a site within about
// a minute of it arriving. A refresh reads only the changed prospects and the builds, so it stays cheap.
const BUILD_POLL_MS = 60_000;

type ListData = { prospects: Prospect[]; setup: ReturnType<typeof getSetupStatus>; asOf: string; partial: boolean };

/** A partial list's prospects over the ones on screen, most recently updated first. */
export function mergeProspects<T extends { id: string; updatedAt: string }>(shown: T[], changed: T[]): T[] {
  const byId = new Map(shown.map((p) => [p.id, p]));
  for (const p of changed) byId.set(p.id, p);
  return [...byId.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** The last list, kept by the panel while a prospect's page is open, per console refresh. */
type Kept = { token: number; data: ListData };

/** A status, or "To build": queued and failed ones, the prospects that still need a site. */
type Filter = ProspectStatus | "all" | "tobuild";

/** Where the list was (filter, search, page, rows per page), so Back from a prospect returns there. */
type ListView = { filter: Filter; query: string; page: number; pageSize: PageSize };
const FIRST_VIEW: ListView = { filter: "all", query: "", page: 1, pageSize: 50 };

/** "All" leaves the archive out: deleted prospects show only under Archived. */
const inFilter = (filter: Filter, p: Prospect) =>
  filter === "all"
    ? p.status !== "archived"
    : filter === "tobuild"
      ? p.status === "new" || p.status === "failed"
      : p.status === filter;

/** Every word of the search somewhere in the business's name, category, city, address, phone or email. */
function matchesQuery(p: Prospect, query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const { name, category, city, address, phone, email } = p.lead;
  const text = [name, category, city, address, phone, email].join(" ").toLowerCase();
  return words.every((w) => text.includes(w));
}

const EMPTY_TEXT: Record<Filter, string> = {
  all: "No prospects yet. Click Sync spreadsheet to import businesses without a website.",
  tobuild: "Nothing waiting for a site.",
  new: "Nothing queued.",
  generating: "No site is being built right now.",
  ready: "Nothing to review right now.",
  sent: "No emails sent yet.",
  failed: "No failed builds.",
  skipped: "No skipped prospects.",
  archived: "The archive is empty. Deleted prospects go here, and Restore brings them back.",
};

/** The time now, moving on every `ms`, for text and bars that count up while on screen. */
function useNow(ms: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(timer);
  }, [ms]);
  return now;
}

/** The usual build time in minutes: the median over the builds that finished, for the progress bar. */
function typicalBuildMinutes(prospects: Prospect[]) {
  const minutes = prospects
    .flatMap((p) =>
      p.status !== "generating" && p.buildStartedAt && p.generatedAt && p.generatedAt > p.buildStartedAt
        ? [(Date.parse(p.generatedAt) - Date.parse(p.buildStartedAt)) / 60_000]
        : [],
    )
    .sort((a, b) => a - b);
  return minutes.length ? minutes[Math.floor(minutes.length / 2)] : null;
}

/** A build in progress against the usual build time: a bar and about how long is left. The engine doesn't
 *  report its steps, so this is time-based; without a finished build yet, only the time so far. */
function BuildProgress({ p, typical }: { p: Prospect; typical: number | null }) {
  const now = useNow(30_000);
  if (!p.buildStartedAt) return null;
  const elapsed = (now - Date.parse(p.buildStartedAt)) / 60_000;
  if (!typical) return <BuildTime p={p} />;
  const left = Math.round(typical - elapsed);
  return (
    <div className="mt-1.5 w-40 max-w-full" title={`Usually takes about ${Math.round(typical)} min`}>
      <div className="h-1 overflow-hidden rounded-full bg-ops-ink/10">
        <div
          className="h-full rounded-full bg-ops-ink/70 transition-[width] duration-700"
          style={{ width: `${Math.min(95, Math.max(4, (elapsed / typical) * 100))}%` }}
        />
      </div>
      <div className="mt-1 text-[13px] tabular-nums text-ops-muted">
        {duration(p.buildStartedAt)} so far · {left > 0 ? `~${left} min left` : "taking longer than usual"}
      </div>
    </div>
  );
}

/** The photo of the site's home page that the email shows, once it is taken. */
function SiteThumb({ p }: { p: Prospect }) {
  const [broken, setBroken] = useState(false);
  const src =
    p.previewUrl && p.liveAt
      ? `${p.previewUrl.split(/[?#]/)[0]}preview.jpg?v=${encodeURIComponent(p.publishedAt ?? "")}`
      : null;
  return (
    <div className="flex h-10 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border border-ops-line bg-zinc-50">
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} className="h-full w-full object-cover object-top" />
      ) : (
        <Globe aria-hidden className="h-4 w-4 text-ops-muted/60" />
      )}
    </div>
  );
}

const isUrl = (s: string) => /^https?:\/\//i.test(s.trim());
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ICON_BUTTON =
  "inline-flex h-7 w-7 items-center justify-center rounded-md border border-ops-line bg-white text-ops-muted transition-colors hover:border-ops-ink/20 hover:text-ops-ink focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ops-ink/25";

/** Maps, phone and email as small buttons: the link opens, the phone and email copy. Some sheets have the
 *  Maps link in the phone column, so a link there counts as the Maps link. */
function ContactCell({ lead, onCopy }: { lead: Lead; onCopy: (value: string) => void }) {
  const maps = lead.google_maps_url || (isUrl(lead.phone ?? "") ? lead.phone : "");
  const phone = lead.phone && !isUrl(lead.phone) ? lead.phone : "";
  const email = lead.email?.trim() ?? "";
  return (
    <div className="flex items-center gap-1">
      {maps && (
        <a href={maps} target="_blank" rel="noreferrer" title="Open in Google Maps" aria-label="Open in Google Maps" className={ICON_BUTTON}>
          <MapPin className="h-3.5 w-3.5" />
        </a>
      )}
      {phone && (
        <button type="button" title={`${phone} (click to copy)`} aria-label={`Copy phone ${phone}`} className={ICON_BUTTON} onClick={() => onCopy(phone)}>
          <Phone className="h-3.5 w-3.5" />
        </button>
      )}
      {email ? (
        <>
          <button type="button" title={`${email} (click to copy)`} aria-label={`Copy email ${email}`} className={ICON_BUTTON} onClick={() => onCopy(email)}>
            <Mail className="h-3.5 w-3.5" />
          </button>
          {!EMAIL_RE.test(email) && <Badge variant="pending">Check email</Badge>}
        </>
      ) : (
        <Badge variant="failed">No email</Badge>
      )}
    </div>
  );
}

/** "Updated 2m ago" since the list last loaded, with a refresh button; a live dot while it polls. */
function LiveStatus({ loadedAt, polling, onRefresh }: { loadedAt: number; polling: boolean; onRefresh: () => void }) {
  useNow(15_000);
  return (
    <span className="inline-flex items-center gap-2 text-[13px] text-ops-muted">
      <span
        aria-hidden
        className={cn("h-2 w-2 rounded-full", polling ? "animate-pulse bg-[#17B26A]" : "bg-ops-ink/20")}
        title={polling ? "Updates by itself every minute while a site builds" : undefined}
      />
      {polling ? "Live · " : ""}updated {timeAgo(new Date(loadedAt).toISOString())}
      <button type="button" onClick={onRefresh} aria-label="Refresh the list" title="Refresh" className="rounded p-1 hover:bg-ops-ink/5 hover:text-ops-ink">
        <RefreshCw className="h-3.5 w-3.5" />
      </button>
    </span>
  );
}

/** A checkbox that can show "some selected". */
function Check({ checked, indeterminate, onChange, label }: { checked: boolean; indeterminate?: boolean; onChange: (checked: boolean) => void; label: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = Boolean(indeterminate);
  }, [indeterminate]);
  return (
    <input
      ref={ref}
      type="checkbox"
      aria-label={label}
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      onClick={(e) => e.stopPropagation()}
      className="h-4 w-4 cursor-pointer accent-ops-ink"
    />
  );
}

type BulkAction = "rebuild" | "skip" | "restore" | "delete";
/** Which selected prospects each bulk button applies to, as the prospect page offers the same buttons. */
const BULK: Record<BulkAction, { label: string; icon: typeof RotateCw; applies: (p: Prospect) => boolean }> = {
  rebuild: { label: "Rebuild", icon: RotateCw, applies: (p) => p.status === "failed" },
  skip: { label: "Skip", icon: Ban, applies: (p) => p.status === "new" || p.status === "failed" || p.status === "ready" },
  restore: { label: "Restore", icon: Undo2, applies: (p) => p.status === "skipped" || p.status === "archived" },
  delete: { label: "Delete", icon: Trash2, applies: canDelete },
};

/** Not while the site engine works on it: its answer would race the delete (as the server checks). */
function canDelete(p: Prospect) {
  return p.status !== "generating" && p.status !== "archived";
}

/** Delete is a soft delete: the prospects move to the archive, with their sites, and Restore brings them back. */
function confirmDelete(targets: Prospect[]) {
  const n = targets.length;
  const what = n === 1 ? targets[0].lead.name : `${n} prospects`;
  return window.confirm(`Delete ${what}? ${n === 1 ? "It moves" : "They move"} to the archive: Restore brings ${n === 1 ? "it" : "them"} back.`);
}

/**
 * The prospect list. The first load (and the console's refresh) reads every prospect; later ones, also
 * back from a prospect's page, ask only for what changed since (`?since=`) and merge it, so a refresh costs
 * a few Firestore reads, not one per prospect. An answer overtaken by a later request is dropped: that one
 * covers it.
 */
function useProspectList(onLogout: () => void, refreshToken: number, kept: { current: Kept | null }) {
  const [load, setLoad] = useState<Load<ListData>>(() =>
    kept.current?.token === refreshToken ? { state: "ready", data: kept.current.data } : { state: "loading" },
  );
  const [loadedAt, setLoadedAt] = useState(() => Date.now());
  const latest = useRef(0);

  const fetchList = useCallback(
    async (signal?: AbortSignal) => {
      const request = ++latest.current;
      const base = kept.current?.token === refreshToken ? kept.current.data : null;
      setLoad((current) => (current.state === "ready" ? current : { state: "loading" }));
      try {
        const url = base ? `/api/admin/outreach?since=${encodeURIComponent(base.asOf)}` : "/api/admin/outreach";
        const response = await fetch(url, { signal });
        if (response.status === 401) return onLogout();
        const data = (await response.json()) as ListData & { error?: string };
        if (!response.ok) throw new Error(data.error ?? "Could not load data.");
        if (request !== latest.current) return;
        const next = base && data.partial ? { ...data, prospects: mergeProspects(base.prospects, data.prospects) } : data;
        kept.current = { token: refreshToken, data: next };
        setLoad({ state: "ready", data: next });
        setLoadedAt(Date.now());
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        if (request !== latest.current) return;
        setLoad({ state: "error", message: error instanceof Error ? error.message : "Could not load data." });
      }
    },
    [kept, onLogout, refreshToken],
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchList(controller.signal);
    return () => controller.abort();
  }, [fetchList]);

  return { load, loadedAt, refresh: () => void fetchList() };
}

/** Runs an outreach button: toasts the result, keeps the error on screen, reloads after. True when it worked. */
export function useAction({ csrfToken, onLogout, onToast }: PanelProps, refresh: () => void) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  /** True when it worked. `reload: false` for an action that takes away what `refresh` loads (Delete). */
  const run = async (name: string, path: string, body?: unknown, { reload = true } = {}) => {
    let ok = false;
    setBusy(name);
    setError("");
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
        body: JSON.stringify(body ?? {}),
        credentials: "same-origin",
      });
      if (response.status === 401) {
        onLogout();
        return false;
      }
      const data = (await response.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!response.ok) throw new Error(data.error ?? "That didn't work. Please try again.");
      onToast(data.message ?? "Done.");
      ok = true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't reach the server. Please try again.");
    } finally {
      setBusy(null);
    }
    if (reload || !ok) refresh(); // also after an error: the prospect may have moved on meanwhile
    return ok;
  };
  /** One action on several prospects, one at a time; a single toast, and the names that failed on screen. */
  const runMany = async (name: string, paths: { path: string; label: string }[]) => {
    setBusy(name);
    setError("");
    const failed: string[] = [];
    for (const { path, label } of paths) {
      try {
        const response = await fetch(path, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
          body: "{}",
          credentials: "same-origin",
        });
        if (response.status === 401) {
          setBusy(null);
          return onLogout();
        }
        if (!response.ok) failed.push(label);
      } catch {
        failed.push(label);
      }
    }
    setBusy(null);
    const done = paths.length - failed.length;
    if (done) onToast(`Done for ${done} prospect${done === 1 ? "" : "s"}.`);
    if (failed.length) setError(`Didn't work for ${failed.join(", ")}. Open the prospect to see why.`);
    refresh();
  };
  return { busy, error, run, runMany };
}

export function Notice({ tone, children }: { tone: "info" | "warning" | "error"; children: ReactNode }) {
  const styles = {
    info: "border-ops-line bg-zinc-50 text-ops-ink/80",
    warning: "border-[#F2D58B] bg-[#FFF8E6] text-[#7A4B00]",
    error: "border-[#FECDCA] bg-[#FEF3F2] text-[#B42318]",
  };
  return (
    <div role={tone === "info" ? "status" : "alert"} className={cn("flex items-start gap-3 rounded-xl border px-4 py-3 text-sm", styles[tone])}>
      {tone === "info" ? (
        <LoaderCircle className="mt-0.5 h-4 w-4 shrink-0 animate-spin" />
      ) : (
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      )}
      <div>{children}</div>
    </div>
  );
}

export const ActionError = ({ message }: { message: string }) =>
  message ? (
    <p role="alert" className="rounded-lg bg-[#FEF3F2] px-3 py-2 text-sm text-[#B42318]">
      {message}
    </p>
  ) : null;

/** Lead sheet -> site engine -> GitHub Pages -> a person reviews and sends the email. */
export function OutreachPanel(props: PanelProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const kept = useRef<Kept | null>(null);
  const view = useRef<ListView>(FIRST_VIEW);
  // The list as it was filtered when a prospect was opened: J/K on the prospect's page step through it.
  const order = useRef<string[]>([]);
  const at = openId ? order.current.indexOf(openId) : -1;
  return openId ? (
    <ProspectDetail
      key={openId}
      {...props}
      id={openId}
      onBack={() => setOpenId(null)}
      position={at >= 0 ? { index: at, total: order.current.length } : null}
      prevId={at > 0 ? order.current[at - 1] : null}
      nextId={at >= 0 && at < order.current.length - 1 ? order.current[at + 1] : null}
      onOpen={setOpenId}
    />
  ) : (
    <ProspectList
      {...props}
      kept={kept}
      view={view}
      onOpen={(id, ids) => {
        order.current = ids;
        setOpenId(id);
      }}
    />
  );
}

function ProspectList({
  onOpen,
  kept,
  view,
  ...props
}: PanelProps & { onOpen: (id: string, ids: string[]) => void; kept: { current: Kept | null }; view: { current: ListView } }) {
  const { load, loadedAt, refresh } = useProspectList(props.onLogout, props.refreshToken, kept);
  const { busy, error, run, runMany } = useAction(props, refresh);
  const [{ filter, query, page, pageSize }, setViewState] = useState<ListView>(view.current);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const search = useRef<HTMLInputElement>(null);
  const setView = (next: Partial<ListView>) =>
    setViewState((current) => (view.current = { ...current, ...next }));
  // Another filter or search starts on its first page.
  const setFilter = (next: Filter) => setView({ filter: next, page: 1 });
  const prospects = load.state === "ready" ? load.data.prospects : [];
  const counts = Object.fromEntries(STATUSES.map((s) => [s, prospects.filter((p) => p.status === s).length])) as Record<
    ProspectStatus,
    number
  >;
  const costs = costTotals(prospects);
  const typical = typicalBuildMinutes(prospects);
  const engineReady = load.state === "ready" && load.data.setup.some((s) => s.name === "Site engine" && s.ok);
  // Queued ones too: a list load starts them in the background, after its answer still showed them queued.
  const polling = counts.generating > 0 || (engineReady && counts.new > 0);
  usePoll(polling ? BUILD_POLL_MS : null, refresh);

  // "/" jumps to the search, as in most lists.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      e.preventDefault();
      search.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (load.state === "loading") return <LoadingBlock />;
  if (load.state === "error") return <ErrorBlock message={load.message} onRetry={refresh} />;

  const missing = load.data.setup.filter((s) => !s.ok);
  const sheetReady = !missing.some((s) => s.name === "Spreadsheet");
  const shown = prospects.filter((p) => inFilter(filter, p) && matchesQuery(p, query));
  // Clamped: when a refresh shrinks the list (a prospect moved to another status), the last page that exists.
  const paged = paginate(shown, page, pageSize);
  const open = (id: string) => onOpen(id, shown.map((p) => p.id));

  // Only prospects still on screen stay selected (a refresh or a filter can move them away).
  const picked = shown.filter((p) => selected.has(p.id));
  const pageAll = paged.rows.length > 0 && paged.rows.every((p) => selected.has(p.id));
  const pageSome = paged.rows.some((p) => selected.has(p.id));
  const toggle = (ids: string[], on: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  const bulk = (action: BulkAction) => {
    const targets = picked.filter(BULK[action].applies);
    const n = targets.length;
    if (action === "skip" && !window.confirm(`Skip ${n} prospect${n === 1 ? "" : "s"}? They stay in the list under Skipped.`)) return;
    if (action === "delete" && !confirmDelete(targets)) return;
    setSelected(new Set());
    void runMany(
      `bulk:${action}`,
      targets.map((p) => ({ path: `/api/admin/outreach/${p.id}/${action}`, label: p.lead.name })),
    );
  };
  const copy = (value: string) =>
    navigator.clipboard
      .writeText(value)
      .then(() => props.onToast(`Copied ${value}`))
      .catch(() => props.onToast("Couldn't copy. Select the text in the prospect's page instead."));

  const cards: { filter: Filter; label: string; icon: typeof Users; value: number; note?: ReactNode }[] = [
    { filter: "all", label: "All prospects", icon: Users, value: prospects.length - counts.archived },
    {
      filter: "tobuild",
      label: "To build",
      icon: Hammer,
      value: counts.new + counts.failed,
      note: counts.failed > 0 && <p className="text-[#B42318]">{counts.failed} failed: Rebuild to try again</p>,
    },
    {
      filter: "generating",
      label: "Building",
      icon: LoaderCircle,
      value: counts.generating,
      note: typical && <p>Usually about {Math.round(typical)} min each</p>,
    },
    { filter: "ready", label: "Awaiting approval", icon: Clock, value: counts.ready },
    { filter: "sent", label: "Sent", icon: Send, value: counts.sent },
  ];

  return (
    <div className="space-y-6">
      {missing.length > 0 && (
        <Notice tone="warning">
          <strong className="font-medium">Not set up yet:</strong>{" "}
          {missing.map((s) => `${s.name} (${s.env})`).join(" · ")}. Until these env vars are set in Vercel, the steps
          that need them stay off and nothing is built or sent. Setup steps: docs/outreach.md.
        </Notice>
      )}
      {counts.generating > 0 && (
        <Notice tone="info">
          Building {counts.generating} site{counts.generating === 1 ? "" : "s"}. A build moves along while this page is
          open on screen.
          {counts.new > 0 && ` ${counts.new} more queued: they start as builds finish.`}
        </Notice>
      )}

      <Section
        title="Pipeline"
        description="Businesses in the leads spreadsheet with a Google profile and no website"
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <LiveStatus loadedAt={loadedAt} polling={polling} onRefresh={refresh} />
            <Button
              onClick={() => run("sync", "/api/admin/outreach")}
              disabled={busy !== null || !sheetReady}
              title={sheetReady ? undefined : "Connect the spreadsheet first (SHEET_URL, SHEET_SECRET)"}
            >
              {busy === "sync" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <SheetIcon className="h-4 w-4" />}
              Sync spreadsheet
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-6">
          {cards.map((c) => (
            <StatCard
              key={c.filter}
              label={c.label}
              icon={c.icon}
              value={c.value}
              active={filter === c.filter}
              onClick={() => setFilter(filter === c.filter && c.filter !== "all" ? "all" : c.filter)}
            >
              {c.note}
            </StatCard>
          ))}
          <StatCard label="Claude cost" icon={CircleDollarSign} value={formatCost(costs.spent) ?? "—"}>
            <p title={COST_HINT}>
              {costs.builds
                ? `${formatCost(costs.perBuild)} per site build (${costs.builds} built)`
                : "Shown once a site comes back from the site engine"}
            </p>
          </StatCard>
        </div>

        <ActionError message={error} />

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ops-muted" />
            <Input
              ref={search}
              type="search"
              value={query}
              onChange={(e) => setView({ query: e.target.value, page: 1 })}
              onKeyDown={(e) => e.key === "Escape" && (setView({ query: "", page: 1 }), e.currentTarget.blur())}
              placeholder="Search business, category, city, phone or email"
              aria-label="Search prospects"
              className="pl-9 pr-10"
            />
            <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-ops-line px-1.5 text-[11px] text-ops-muted">
              /
            </kbd>
          </div>
          {(["skipped", "failed", "archived"] as const).map((s) =>
            counts[s] > 0 || filter === s ? (
              <Button key={s} variant={filter === s ? "default" : "outline"} size="sm" aria-pressed={filter === s} onClick={() => setFilter(filter === s ? "all" : s)}>
                {STATUS[s].label} <span className="tabular-nums opacity-70">{counts[s]}</span>
              </Button>
            ) : null,
          )}
        </div>

        {picked.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ops-ink/15 bg-ops-ink/[0.04] px-4 py-2.5 text-sm">
            <span className="font-medium text-ops-ink">
              {picked.length} selected
              <button type="button" onClick={() => setSelected(new Set())} className="ml-3 font-normal text-ops-muted hover:text-ops-ink hover:underline">
                Clear
              </button>
            </span>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(BULK) as BulkAction[]).map((action) => {
                const n = picked.filter(BULK[action].applies).length;
                const { label, icon: Icon } = BULK[action];
                return n ? (
                  <Button key={action} size="sm" variant="outline" disabled={busy !== null} onClick={() => bulk(action)}>
                    {busy === `bulk:${action}` ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
                    {label} {n}
                  </Button>
                ) : null;
              })}
              {picked.some((p) => p.status === "ready") && (
                <span className="self-center text-[13px] text-ops-muted">Emails are approved one by one, in Review.</span>
              )}
            </div>
          </div>
        )}

        <TableCard>
          {shown.length === 0 ? (
            <Empty>
              {query.trim() ? (
                <>
                  No prospects match &ldquo;{query.trim()}&rdquo;.{" "}
                  <button type="button" className="underline hover:text-ops-ink" onClick={() => setView({ query: "", page: 1 })}>
                    Clear search
                  </button>
                </>
              ) : (
                EMPTY_TEXT[prospects.length ? filter : "all"]
              )}
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-10">
                    <Check
                      label="Select all on this page"
                      checked={pageAll}
                      indeterminate={pageSome && !pageAll}
                      onChange={(on) => toggle(paged.rows.map((p) => p.id), on)}
                    />
                  </TableHead>
                  <TableHead>Business</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Rating</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Link</TableHead>
                  <TableHead>Updated</TableHead>
                  <TableHead className="text-right">
                    <span className="sr-only">Action</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paged.rows.map((p) => {
                  const status = statusOf(p);
                  const cost = formatCost(p.spent);
                  return (
                    <TableRow
                      key={p.id}
                      onClick={() => open(p.id)}
                      data-state={selected.has(p.id) ? "selected" : undefined}
                      className="cursor-pointer data-[state=selected]:bg-ops-ink/[0.03]"
                    >
                      <TableCell>
                        <Check label={`Select ${p.lead.name}`} checked={selected.has(p.id)} onChange={(on) => toggle([p.id], on)} />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <SiteThumb p={p} />
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                open(p.id);
                              }}
                              className="text-left font-medium text-ops-ink hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ops-ink/25"
                            >
                              {p.lead.name}
                            </button>
                            <div className="flex flex-wrap items-center gap-x-2 text-[13px] text-ops-muted">
                              {[p.lead.category, p.lead.city].filter(Boolean).join(" · ")}
                              <span className="rounded bg-ops-ink/[0.05] px-1.5 text-[11px] leading-5 text-ops-ink/60">
                                {SITE_TYPE[siteType(p.lead)]}
                              </span>
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()} className="cursor-default">
                        <ContactCell lead={p.lead} onCopy={copy} />
                      </TableCell>
                      <TableCell>
                        {p.lead.rating ? (
                          <span className="inline-flex items-center gap-1 whitespace-nowrap tabular-nums">
                            <Star aria-hidden className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            {p.lead.rating}
                            <span className="text-[13px] text-ops-muted">({p.lead.reviews_count || 0})</span>
                          </span>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={status.badge}>{status.label}</Badge>
                        {p.status === "generating" ? (
                          <BuildProgress p={p} typical={typical} />
                        ) : (
                          <div className="mt-1 flex flex-wrap gap-x-2 text-[13px] text-ops-muted empty:hidden">
                            <BuildTime p={p} />
                            {cost && (
                              <span className="tabular-nums" title={COST_HINT}>
                                · {cost}
                              </span>
                            )}
                          </div>
                        )}
                        {p.status === "failed" && p.error && (
                          <p className="mt-1 max-w-[260px] truncate text-[13px] text-[#B42318]" title={p.error}>
                            {p.error}
                          </p>
                        )}
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()} className="cursor-default">
                        <LinkSwitch p={p} busy={busy} onRun={(action) => void run(`${action}:${p.id}`, `/api/admin/outreach/${p.id}/${action}`)} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-ops-muted" title={new Date(p.updatedAt).toLocaleString()}>
                        {timeAgo(p.updatedAt)}
                      </TableCell>
                      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                        {p.status === "ready" ? (
                          <Button size="sm" onClick={() => open(p.id)}>
                            Review
                          </Button>
                        ) : p.status === "failed" || p.status === "skipped" || p.status === "archived" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy !== null}
                            onClick={() => {
                              const action = p.status === "failed" ? "rebuild" : "restore";
                              void run(`${action}:${p.id}`, `/api/admin/outreach/${p.id}/${action}`);
                            }}
                          >
                            {busy === `rebuild:${p.id}` || busy === `restore:${p.id}` ? (
                              <LoaderCircle className="h-4 w-4 animate-spin" />
                            ) : p.status === "failed" ? (
                              <RotateCw className="h-4 w-4" />
                            ) : (
                              <Undo2 className="h-4 w-4" />
                            )}
                            {p.status === "failed" ? "Rebuild" : "Restore"}
                          </Button>
                        ) : (
                          <Button size="sm" variant="outline" onClick={() => open(p.id)}>
                            View
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
          <TablePagination
            page={paged.page}
            pageCount={paged.pageCount}
            pageSize={pageSize}
            total={shown.length}
            start={paged.start}
            shown={paged.rows.length}
            label="prospects"
            onPageChange={(next) => setView({ page: next })}
            onPageSizeChange={(size) => setView({ pageSize: size, page: 1 })}
          />
        </TableCard>
      </Section>
    </div>
  );
}

/** A key pressed while typing in a field isn't a shortcut. */
export const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

function ProspectDetail({
  id,
  onBack,
  onOpen,
  prevId,
  nextId,
  position,
  ...props
}: PanelProps & {
  id: string;
  onBack: () => void;
  onOpen: (id: string) => void;
  prevId: string | null;
  nextId: string | null;
  /** Where this prospect is in the list it was opened from. */
  position: { index: number; total: number } | null;
}) {
  const { load, refresh } = useAdminData<{ prospect: Prospect; deployStuck: boolean; link: LinkState | null }>(
    `/api/admin/outreach/${id}`,
    props.onLogout,
    props.refreshToken,
  );
  const { busy, error, run } = useAction(props, refresh);
  const p = load.state === "ready" ? load.data.prospect : null;
  const deploying = Boolean(p?.publishedAt && !p.liveAt);
  const stuck = load.state === "ready" && load.data.deployStuck;
  const link = load.state === "ready" ? load.data.link : null;
  // Each load while the photo for the email is taken checks again; stops once it looks stuck (Refresh checks again).
  // A build or a revision is looked for every minute (the engine's poll limit).
  const building = p?.status === "generating" ? BUILD_POLL_MS : null;
  usePoll(building ?? (deploying && !stuck ? 10_000 : null), refresh);

  // The email form reports unsaved edits here too, so the back button can ask first.
  const dirtyRef = useRef(false);
  const { onDirtyChange } = props;
  const reportDirty = useCallback(
    (dirty: boolean) => {
      dirtyRef.current = dirty;
      onDirtyChange(dirty);
    },
    [onDirtyChange],
  );
  const leave = useCallback(
    (to?: string | null) => {
      if (to === null) return;
      if (dirtyRef.current && !window.confirm(DISCARD_MESSAGE)) return;
      if (to) onOpen(to);
      else onBack();
    },
    [onBack, onOpen],
  );

  // The theme editor, open over the page; its keys are its own.
  const [theming, setTheming] = useState(false);

  // J / K: the next and previous prospect in the list; Esc: back to the list. Not while typing in a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (theming || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      if (e.key === "j" || e.key === "J") leave(nextId);
      else if (e.key === "k" || e.key === "K") leave(prevId);
      else if (e.key === "Escape") leave();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [leave, nextId, prevId, theming]);

  const back = (
    <div className="flex items-center justify-between gap-3">
      <Button variant="ghost" size="sm" onClick={() => leave()} className="-ml-2.5" title="Back to the list (Esc)">
        <ArrowLeft className="h-4 w-4" />
        All prospects
      </Button>
      {position && position.total > 1 && (
        <div className="flex items-center gap-1 text-[13px] tabular-nums text-ops-muted">
          <Button variant="ghost" size="sm" disabled={!prevId} onClick={() => leave(prevId)} aria-label="Previous prospect" title="Previous (K)">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          {position.index + 1} of {position.total}
          <Button variant="ghost" size="sm" disabled={!nextId} onClick={() => leave(nextId)} aria-label="Next prospect" title="Next (J)">
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
  if (!p) {
    return (
      <div className="space-y-4">
        {back}
        {load.state === "error" ? (
          <ErrorBlock message={load.message} onRetry={refresh} />
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]" aria-busy="true">
            <Skeleton className="h-[480px] rounded-xl" />
            <Skeleton className="h-[480px] rounded-xl" />
          </div>
        )}
      </div>
    );
  }

  const action = (name: string, body?: unknown) => run(name, `/api/admin/outreach/${p.id}/${name}`, body);
  const { lead } = p;
  const live = Boolean(p.previewUrl && p.liveAt);
  const revising = isRevising(p);

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        {back}
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight text-ops-ink">{lead.name}</h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ops-muted">
              <Badge variant={statusOf(p).badge}>{statusOf(p).label}</Badge>
              <BuildTime p={p} />
              {p.spent && (
                <span className="inline-flex items-center gap-1 tabular-nums" title={COST_HINT}>
                  <CircleDollarSign aria-hidden className="h-3.5 w-3.5" />
                  {p.buildCost && `Last build ${formatCost(p.buildCost)}`}
                  {p.buildCost && p.spent.usd !== p.buildCost.usd && " · "}
                  {(!p.buildCost || p.spent.usd !== p.buildCost.usd) && `Total ${formatCost(p.spent)}`}
                </span>
              )}
              {lead.category && <span>{lead.category}</span>}
              {lead.address && (
                <span className="inline-flex items-center gap-1">
                  <MapPin aria-hidden className="h-3.5 w-3.5" />
                  {/* Google Maps addresses usually end with the city already. */}
                  {lead.city && !lead.address.includes(lead.city) ? `${lead.address}, ${lead.city}` : lead.address}
                </span>
              )}
              {lead.phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone aria-hidden className="h-3.5 w-3.5" />
                  {lead.phone}
                </span>
              )}
              {lead.rating && (
                <span className="inline-flex items-center gap-1">
                  <Star aria-hidden className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {lead.rating} ({lead.reviews_count || 0})
                </span>
              )}
              {lead.google_maps_url && (
                <a href={lead.google_maps_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-ops-ink">
                  Google Maps <ExternalLink aria-hidden className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            {p.status === "failed" && (
              <Button variant="outline" disabled={busy !== null} onClick={() => action("rebuild")}>
                {busy === "rebuild" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <RotateCw className="h-4 w-4" />}
                Rebuild
              </Button>
            )}
            {p.status === "skipped" || p.status === "archived" ? (
              <Button variant="outline" disabled={busy !== null} onClick={() => action("restore")}>
                <Undo2 className="h-4 w-4" />
                Restore
              </Button>
            ) : p.status !== "sent" && p.status !== "generating" ? (
              <Button variant="ghost" disabled={busy !== null} onClick={() => action("skip")}>
                <Ban className="h-4 w-4" />
                Skip
              </Button>
            ) : null}
            {canDelete(p) && (
              <Button
                variant="ghost"
                className="text-[#B42318] hover:bg-[#FEF3F2] hover:text-[#B42318]"
                disabled={busy !== null}
                onClick={async () => {
                  if (!confirmDelete([p])) return;
                  if (await run("delete", `/api/admin/outreach/${p.id}/delete`, undefined, { reload: false })) onBack();
                }}
              >
                {busy === "delete" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                Delete
              </Button>
            )}
          </div>
        </header>
      </div>

      <ActionError message={error} />
      {revising && (
        <Notice tone="info">
          Revising: &ldquo;{p.revisions!.at(-1)!.instruction}&rdquo;. The site below stays as it is until the change is
          published, usually within a few minutes (it moves along while this page is open on screen).
        </Notice>
      )}
      {p.error && <Notice tone={p.status === "failed" ? "error" : "warning"}>{p.error}</Notice>}
      {stuck && (
        <Notice tone="warning">
          The photo of this version for the email still hasn&apos;t come (published {timeAgo(p.publishedAt)}). In the
          previews repo&apos;s Actions tab, check that the last Screenshots run passed (Run workflow on Screenshots takes
          any missing photo), then click Refresh.
        </Notice>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="overflow-hidden rounded-xl border border-ops-line bg-white">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-ops-line px-5 py-3">
            <h3 className="text-[15px] font-medium text-ops-ink">Website preview</h3>
            <div className="flex gap-1">
              {live && p.status === "ready" && !p.sentAt && (
                <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => setTheming(true)} title="Colours, fonts and corners, without a rebuild">
                  <Palette className="h-3.5 w-3.5" /> Theme
                </Button>
              )}
              {live && (
                <Button variant="outline" size="sm" asChild>
                  <a href={p.previewUrl!} target="_blank" rel="noreferrer">
                    Open link <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </Button>
              )}
              {p.commitUrl && (
                <Button variant="ghost" size="sm" asChild>
                  <a href={p.commitUrl} target="_blank" rel="noreferrer" title="View the commit on GitHub">
                    <GitCommitHorizontal className="h-4 w-4" /> Commit
                  </a>
                </Button>
              )}
            </div>
          </header>
          {link && <LinkBar link={link} p={p} busy={busy} onAction={action} />}
          {live ? (
            <iframe
              title={`Website preview for ${lead.name}`}
              // The version query skips the browser's cache, so a new version shows up. A private link's page is
              // index.html: the link itself only redirects there.
              src={`${p.previewUrl}${isPrivateLink(p.previewUrl) ? "index.html" : ""}?v=${encodeURIComponent(p.publishedAt ?? "")}`}
              sandbox="allow-scripts allow-popups"
              className="block h-[70vh] min-h-[480px] w-full"
            />
          ) : (
            <SiteProgress p={p} />
          )}
          {live && p.status === "ready" && !p.sentAt && <ReviseForm busy={busy} onAction={action} />}
          {p.revisions?.length ? <RevisionHistory revisions={p.revisions} /> : null}
        </section>

        <section className="rounded-xl border border-ops-line bg-white">
          <header className="border-b border-ops-line px-5 py-3">
            <h3 className="text-[15px] font-medium text-ops-ink">{p.status === "sent" ? "Sent email" : "Outreach email"}</h3>
          </header>
          <div className="p-5">
            <EmailPanel p={p} busy={busy} onAction={action} onDirtyChange={reportDirty} />
          </div>
        </section>
      </div>
      {theming && (
        <SiteThemeEditor
          id={p.id}
          name={lead.name}
          csrfToken={props.csrfToken}
          onLogout={props.onLogout}
          onToast={props.onToast}
          onClose={(saved) => {
            setTheming(false);
            if (saved) refresh();
          }}
        />
      )}
    </div>
  );
}

/** Revise site: the reviewer's change in their own words; the site engine edits the published files. */
function ReviseForm({ busy, onAction }: { busy: string | null; onAction: (name: string, body?: unknown) => void }) {
  const [instruction, setInstruction] = useState("");
  const ready = instruction.trim().length >= 3;
  return (
    <form
      className="space-y-2 border-t border-ops-line px-5 py-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onAction("revise", { instruction });
      }}
    >
      <label htmlFor="revise-instruction" className="block text-[13px] font-medium text-ops-muted">
        Revise site
      </label>
      <p className="text-[12px] text-ops-muted">
        Layout presets (hero, header, grids, spacing, footer) and section order are in Theme.
      </p>
      <textarea
        id="revise-instruction"
        rows={3}
        maxLength={MAX_INSTRUCTION}
        placeholder="One change, in plain words. For example: shorten the hero headline and put the phone number in the header."
        className={cn(FIELD, "resize-y leading-relaxed")}
        value={instruction}
        onChange={(e) => setInstruction(e.target.value)}
        onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === "Enter" && e.currentTarget.form?.requestSubmit()}
        aria-describedby="revise-hint"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p id="revise-hint" className="text-[13px] text-ops-muted">
          The current version stays online until the revised one is ready.{" "}
          <span className="tabular-nums">
            {instruction.length.toLocaleString("en")}/{MAX_INSTRUCTION.toLocaleString("en")}
          </span>
        </p>
        <Button type="submit" variant="outline" disabled={busy !== null || !ready}>
          {busy === "revise" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <PencilLine className="h-4 w-4" />}
          Revise site
        </Button>
      </div>
    </form>
  );
}

/** The reviewer's changes to this site, newest first, with what the site engine did about each. */
function RevisionHistory({ revisions }: { revisions: NonNullable<Prospect["revisions"]> }) {
  const latest = revisions.at(-1)!;
  return (
    <details open={latest.state === "failed"} className="border-t border-ops-line px-5 py-3 text-sm">
      <summary className="cursor-pointer select-none text-[13px] font-medium text-ops-muted hover:text-ops-ink">
        Revisions ({revisions.length})
        {latest.state === "failed" && <span className="ml-2 text-[#B42318]">last one failed</span>}
      </summary>
      <ol className="mt-3 space-y-3">
        {[...revisions].reverse().map((r) => (
          <li key={r.requestedAt} className="space-y-0.5">
            <p className="text-ops-ink">&ldquo;{r.instruction}&rdquo;</p>
            <p className={cn("text-[13px]", r.state === "failed" ? "text-[#B42318]" : "text-ops-muted")}>
              {r.state === "running"
                ? `In progress, asked ${timeAgo(r.requestedAt)}`
                : `${r.state === "done" ? r.note : `${r.error} The site was left as it was.`} (${[timeAgo(r.finishedAt), formatCost(r.cost)].filter(Boolean).join(", ")})`}
            </p>
          </li>
        ))}
      </ol>
    </details>
  );
}

export type LinkState = { closed: "revoked" | "expired" | null; expiresAt: string | null; revokedAt: string | null };

const isPrivateLink = (url: string | null) => Boolean(url && /\/p\/[A-Za-z0-9_-]+\/$/.test(url));

/** Whether a prospect's preview link opens, from the state kept on the prospect (the list reads no previews). */
export function linkOf(p: Prospect, now = Date.now()): { on: boolean; kind: "github" | "private"; note: string } | null {
  if (!p.previewUrl || !p.publishedAt) return null;
  if (!isPrivateLink(p.previewUrl)) return { on: true, kind: "github", note: "Public (GitHub Pages)" };
  if (p.linkRevokedAt) return { on: false, kind: "private", note: "Taken down" };
  if (p.linkExpiresAt && Date.parse(p.linkExpiresAt) <= now) return { on: false, kind: "private", note: "Expired" };
  if (p.linkExpiresAt) {
    const days = Math.max(1, Math.ceil((Date.parse(p.linkExpiresAt) - now) / 86_400_000));
    return { on: true, kind: "private", note: `${days} day${days === 1 ? "" : "s"} left` };
  }
  return { on: true, kind: "private", note: "Open" };
}

/**
 * The list's on/off switch for the preview link. Off takes it down at once (a site still on GitHub Pages also moves
 * to a private link and its folder is deleted from the repo); on opens it again for 7 days once the email is out.
 */
function LinkSwitch({ p, busy, onRun }: { p: Prospect; busy: string | null; onRun: (action: string) => void }) {
  const link = linkOf(p);
  if (!link) return <span className="text-ops-muted">—</span>;
  const pending = busy !== null && busy.endsWith(`:${p.id}`) && /link/.test(busy);
  const toggle = () => {
    if (link.on) {
      const what =
        link.kind === "github"
          ? `Take down the public preview of ${p.lead.name}? It moves to a private link (off) and its folder is deleted from GitHub Pages.`
          : `Take down the preview of ${p.lead.name}? The link stops working at once, for everyone who has it.`;
      if (window.confirm(what)) onRun(link.kind === "github" ? "take-down-github-link" : "take-down-link");
    } else onRun("renew-link");
  };
  return (
    <div className="flex items-center gap-2 whitespace-nowrap">
      <button
        type="button"
        role="switch"
        aria-checked={link.on}
        aria-label={`Preview link of ${p.lead.name}`}
        title={link.on ? "Live: click to take it down" : "Off: click to open it for 7 days"}
        disabled={busy !== null}
        onClick={toggle}
        className={cn(
          "relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ops-ink/25 disabled:cursor-not-allowed disabled:opacity-50",
          link.on ? (link.kind === "github" ? "bg-amber-500" : "bg-emerald-600") : "bg-zinc-300",
        )}
      >
        <span
          className={cn(
            "inline-flex h-4 w-4 items-center justify-center rounded-full bg-white shadow transition-transform",
            link.on ? "translate-x-[18px]" : "translate-x-0.5",
          )}
        >
          {pending && <LoaderCircle aria-hidden className="h-3 w-3 animate-spin text-ops-muted" />}
        </span>
      </button>
      <span className={cn("text-[13px]", link.kind === "github" ? "text-amber-700" : "text-ops-muted")}>{link.note}</span>
    </div>
  );
}

/**
 * The private preview link: whether it opens, until when, and the buttons to take it down (a business that asked) or
 * open it for another 7 days (a lead that answered after it ran out). The link is only the business's to see.
 */
function LinkBar({
  link,
  p,
  busy,
  onAction,
}: {
  link: LinkState;
  p: Prospect;
  busy: string | null;
  onAction: (name: string) => void;
}) {
  const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const state =
    link.closed === "revoked"
      ? `Taken down ${day(link.revokedAt!)}: the link, its files and its photo answer 410.`
      : link.closed === "expired"
        ? `Expired ${day(link.expiresAt!)}. Renew it to send it to a lead who answered.`
        : link.expiresAt
          ? `Open until ${day(link.expiresAt)} (7 days after the email or the last renewal).`
          : "Open. It expires 7 days after the email goes out.";
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 border-b border-ops-line px-5 py-2.5 text-[13px]",
        link.closed ? "bg-[#FEF3F2] text-[#B42318]" : "bg-zinc-50 text-ops-muted",
      )}
    >
      <span className="inline-flex min-w-0 items-center gap-1.5">
        {link.closed ? <Link2Off aria-hidden className="h-3.5 w-3.5 shrink-0" /> : <Link2 aria-hidden className="h-3.5 w-3.5 shrink-0" />}
        <span>
          Private link (not indexed, banner &ldquo;Concept by Navegaid&rdquo;, no reviews). {state}
        </span>
      </span>
      <span className="flex gap-1">
        {!link.closed && (
          <Button variant="ghost" size="sm" disabled={busy !== null} onClick={() => navigator.clipboard?.writeText(p.previewUrl ?? "")}>
            Copy link
          </Button>
        )}
        {(link.closed || link.expiresAt) && (
          <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => onAction("renew-link")}>
            {busy === "renew-link" ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <RotateCw className="h-3.5 w-3.5" />}
            {link.closed ? "Renew for 7 days" : "Extend 7 days"}
          </Button>
        )}
        {link.closed !== "revoked" && (
          <Button
            variant="ghost"
            size="sm"
            className="text-[#B42318] hover:bg-[#FEF3F2] hover:text-[#B42318]"
            disabled={busy !== null}
            onClick={() => {
              if (window.confirm(`Take down the preview of ${p.lead.name}? The link stops working at once, for everyone who has it.`)) onAction("take-down-link");
            }}
          >
            {busy === "take-down-link" ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Link2Off className="h-3.5 w-3.5" />}
            Take down
          </Button>
        )}
      </span>
    </div>
  );
}

/** Where a site that isn't live yet is in the automation. */
function SiteProgress({ p }: { p: Prospect }) {
  const busy = p.status === "generating" || (p.status === "ready" && Boolean(p.publishedAt));
  const text =
    p.status === "generating"
      ? "The site engine is building the site (usually up to an hour; it moves along while this page is open on screen). This page updates when it arrives."
      : p.status === "ready" && p.publishedAt
        ? "Taking the photo of the site for the email. This usually takes 2-4 minutes."
        : p.status === "failed"
          ? "No site yet. Click Rebuild to try again."
          : p.status === "skipped"
            ? "This prospect was skipped."
            : p.status === "archived"
              ? "This prospect is in the archive. Restore brings it back."
            : "Queued. It goes to the site engine when a running build finishes; the queue moves while the prospect list is open on screen.";
  return (
    <div className="px-5 py-20 text-center text-sm text-ops-muted">
      {busy && <LoaderCircle aria-hidden className="mx-auto mb-3 h-6 w-6 animate-spin" />}
      {text}
    </div>
  );
}

function EmailPanel({
  p,
  busy,
  onAction,
  onDirtyChange,
}: {
  p: Prospect;
  busy: string | null;
  onAction: (name: string, body?: unknown) => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  if (p.status === "sent" && p.email) {
    return (
      <div className="space-y-3 text-sm">
        <p className="text-[13px] text-ops-muted">
          {p.saleshandyId
            ? `Queued in Saleshandy ${timeAgo(p.sentAt)} for ${p.email.to}. It goes out in the sequence's sending window; replies arrive in Saleshandy's Unified Inbox.`
            : `Sent ${timeAgo(p.sentAt)} to ${p.email.to}`}
        </p>
        {p.saleshandyId && p.previewUrl ? (
          <EmailPreview lead={p.lead} previewUrl={p.previewUrl} />
        ) : (
          <>
            <p className="font-medium text-ops-ink">{p.email.subject}</p>
            <pre className="whitespace-pre-wrap font-sans text-ops-ink/80">{p.email.body}</pre>
          </>
        )}
      </div>
    );
  }
  const revising = isRevising(p);
  if ((p.status !== "ready" && !revising) || !p.email) {
    return (
      <p className="text-sm text-ops-muted">
        {p.status === "skipped"
          ? "This prospect was skipped."
          : p.status === "archived"
            ? "This prospect is in the archive. Restore brings it back where it was."
            : "The email draft appears here once the site is built. You review and send it yourself."}
      </p>
    );
  }
  if (p.sentAt) {
    return (
      <div className="space-y-3 text-sm text-ops-ink/80">
        <p>
          A send started {timeAgo(p.sentAt)} and didn&apos;t finish. Check whether {p.email.to} is in the Saleshandy
          sequence (or, without Saleshandy, the mailbox&apos;s sent mail): if it went out, click Skip; if it didn&apos;t,
          allow sending again.
        </p>
        <Button variant="outline" disabled={busy !== null} onClick={() => onAction("unblock")}>
          Allow sending again
        </Button>
      </div>
    );
  }
  const blockedReason = revising
    ? "Saving and sending wait until the revised site is live. Your edits here are kept."
    : !p.previewUrl || !p.publishedAt
      ? "Waiting for the site to be published, so the link in the email works."
      : !p.liveAt
        ? "Waiting for the photo of the site the email shows (usually 2-4 minutes)."
        : null;
  return (
    // Reset only when the saved draft changes, not on background reloads (the Pages live check),
    // so a reviewer's unsaved edits survive.
    <EmailForm
      key={JSON.stringify(p.email)}
      initial={p.email}
      lead={p.lead}
      previewUrl={p.previewUrl}
      blockedReason={blockedReason}
      // A save while the revision is sent would win the compare-and-set and drop the revision's job note.
      locked={revising}
      busy={busy}
      onAction={onAction}
      onDirtyChange={onDirtyChange}
    />
  );
}

/** Where the email's images and footer links point (the same in the Saleshandy step). */
export const EMAIL_SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://www.navegaid.com";

/**
 * The HTML email exactly as Saleshandy's HTML step sends it to this prospect: the same template with the
 * prospect's name, Google rating and preview link where the step has {{Company}}, {{Personal Line 1}} and
 * {{Preview Link}}. Narrower than 600px, it shows the phone layout.
 */
function EmailPreview({ lead, previewUrl }: { lead: Lead; previewUrl: string | null }) {
  const email = useMemo(
    () =>
      outreachEmail({
        businessName: lead.name,
        personalLine: personalLine(lead),
        previewUrl: previewUrl ?? "",
        siteUrl: EMAIL_SITE_URL,
      }),
    [lead, previewUrl],
  );
  return (
    <div className="overflow-hidden rounded-lg border border-ops-line">
      <p className="border-b border-ops-line px-3 py-2 text-sm">
        <span className="text-ops-muted">Subject: </span>
        <span className="font-medium text-ops-ink">{email.subject}</span>
      </p>
      <iframe
        title={`Email preview for ${lead.name}`}
        srcDoc={email.html}
        // No scripts; links open in a new tab.
        sandbox="allow-popups allow-popups-to-escape-sandbox"
        className="block h-160 w-full bg-[#F0F1F5]"
      />
    </div>
  );
}

const TEST_TO_KEY = "ai-readiness-test-to";
/** The address after the last test's: name@x.com → name+2@x.com → name+3@x.com (Gmail delivers each to name@). */
const nextTestAddress = (last: string) =>
  last.replace(/^([^@+]+)(?:\+(\d+))?@/, (_, name: string, n?: string) => `${name}+${n ? Number(n) + 1 : 2}@`);

export function EmailForm({
  initial,
  lead,
  htmlPreview,
  previewUrl,
  blockedReason,
  locked,
  busy,
  onAction,
  onDirtyChange,
  testable = false,
}: {
  initial: EmailDraft;
  /** The site builder's prospect: shows the HTML email Saleshandy sends. Without it the plain text is the email. */
  lead?: Lead;
  /** Another panel's HTML email as Saleshandy sends it (AI readiness); like lead, the plain text becomes the fallback. */
  htmlPreview?: ReactNode;
  previewUrl: string | null;
  blockedReason: string | null;
  locked: boolean;
  busy: string | null;
  onAction: (name: string, body?: unknown) => void;
  onDirtyChange: (dirty: boolean) => void;
  /** AI readiness: Send test sends this draft to another address (yours) and leaves the prospect unsent. */
  testable?: boolean;
}) {
  const [draft, setDraft] = useState(initial);
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);

  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);

  // Closing the tab or reloading with unsaved edits asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const to = draft.to.trim();
  const reason =
    blockedReason ?? (previewUrl && !draft.body.includes(previewUrl) ? `The message must include this link: ${previewUrl}` : null);
  const label = "mb-1.5 block text-[13px] font-medium text-ops-muted";
  const text = (
    <>
      <label className="block">
        <span className={label}>Subject</span>
        <Input value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} />
      </label>
      <label className="block">
        <span className={label}>Message</span>
        <textarea
          rows={12}
          className={cn(FIELD, "resize-y leading-relaxed")}
          value={draft.body}
          onChange={(e) => setDraft({ ...draft, body: e.target.value })}
        />
      </label>
    </>
  );

  return (
    <div className="space-y-4">
      <label className="block">
        <span className={label}>To</span>
        <Input type="email" placeholder="owner@business.com" value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
      </label>
      {lead || htmlPreview ? (
        <>
          <div>
            <span className={label}>Email (as Saleshandy sends it)</span>
            {lead ? <EmailPreview lead={lead} previewUrl={previewUrl} /> : htmlPreview}
          </div>
          <details className="text-sm">
            <summary className="cursor-pointer select-none text-[13px] font-medium text-ops-muted hover:text-ops-ink">
              Plain-text version (only sent when Saleshandy isn&apos;t set up)
            </summary>
            <div className="mt-3 space-y-4">{text}</div>
          </details>
        </>
      ) : (
        text
      )}
      {reason && <p className="text-[13px] text-[#B54708]">{reason}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        {testable && (
          <Button
            variant="ghost"
            disabled={busy !== null || Boolean(reason)}
            onClick={() => {
              const last = window.localStorage.getItem(TEST_TO_KEY);
              const address = window
                .prompt(
                  `Send a test of this email to which address? The store stays unsent.${last ? " Saleshandy emails an address once, so the next one after your last test is filled in." : ""}`,
                  last ? nextTestAddress(last) : "",
                )
                ?.trim();
              if (!address) return;
              window.localStorage.setItem(TEST_TO_KEY, address);
              onAction("test", { ...draft, to: address });
            }}
          >
            {busy === "test" && <LoaderCircle className="h-4 w-4 animate-spin" />}
            Send test
          </Button>
        )}
        <Button variant="outline" disabled={busy !== null || locked} onClick={() => onAction("draft", draft)}>
          {busy === "draft" && <LoaderCircle className="h-4 w-4 animate-spin" />}
          Save draft
        </Button>
        <Button
          disabled={busy !== null || Boolean(reason) || !to}
          onClick={() => window.confirm(`Send this email to ${to}?`) && onAction("send", draft)}
        >
          {busy === "send" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          Approve &amp; send
        </Button>
      </div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  CircleCheck,
  CircleX,
  Download,
  Gauge,
  LockOpen,
  Mail,
  Megaphone,
  MessageSquare,
  Play,
  ScanSearch,
  Sparkles,
  Store,
  Trash2,
  Users,
} from "lucide-react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "./Skeleton";
import { StatCard } from "./StatCard";
import { PeriodSwitch } from "./PeriodSwitch";
import { formatDate, formatStatus } from "./types";

/* ------------------------------------------------------------------ *
 * Shared plumbing
 * ------------------------------------------------------------------ */

export type Load<T> = { state: "loading" } | { state: "error"; message: string } | { state: "ready"; data: T };

/** Loads `url`; refetches when it or `refreshToken` (the console's refresh button) changes. */
export function useAdminData<T>(url: string, onLogout: () => void, refreshToken: number) {
  const [load, setLoad] = useState<Load<T>>({ state: "loading" });

  const fetchData = useCallback(
    async (signal?: AbortSignal) => {
      setLoad((current) => (current.state === "ready" ? current : { state: "loading" }));
      try {
        const response = await fetch(url, { signal });
        if (response.status === 401) return onLogout();
        const data = (await response.json()) as T & { error?: string };
        if (!response.ok) throw new Error(data.error ?? "Could not load data.");
        setLoad({ state: "ready", data });
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoad({ state: "error", message: error instanceof Error ? error.message : "Could not load data." });
      }
    },
    [onLogout, url],
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchData(controller.signal);
    return () => controller.abort();
  }, [fetchData, refreshToken]);

  return { load, refresh: () => void fetchData() };
}

export function Section({ title, description, actions, children }: { title: string; description?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-ops-ink">{title}</h2>
          {description && <p className="mt-1 text-sm text-ops-muted">{description}</p>}
        </div>
        {actions}
      </header>
      {children}
    </section>
  );
}

export function TableCard({ children }: { children: ReactNode }) {
  return <div className="overflow-hidden rounded-xl border border-ops-line bg-white">{children}</div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="px-5 py-12 text-center text-sm text-ops-muted">{children}</p>;
}

export function LoadingBlock() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-[118px] rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-72 w-full rounded-xl" />
    </div>
  );
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-4 rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]">
      <span>
        <strong className="font-medium">Error:</strong> {message}
      </span>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}

const percent = (value: number | null) => (value === null ? "—" : `${Math.round(value * 100)}%`);

/** Spreadsheet-safe CSV: quoted cells, formula-leading characters neutralised. */
function downloadCsv(filename: string, rows: (string | number | boolean | null)[][]) {
  const cell = (value: string | number | boolean | null) => {
    const text = value === null ? "" : String(value);
    const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const blob = new Blob([rows.map((row) => row.map(cell).join(",")).join("\n")], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

const STATUS_BADGE: Record<string, BadgeProps["variant"]> = {
  complete: "sent",
  failed: "failed",
  processing: "pending",
  running: "pending",
  queued: "queued",
  ready: "queued",
  email_unlock_required: "default",
};

const STATUS_LABEL: Record<string, string> = {
  email_unlock_required: "sample done",
  processing: "processing",
  running: "running",
};

function StatusBadge({ status }: { status: string }) {
  return <Badge variant={STATUS_BADGE[status] ?? "default"}>{formatStatus(STATUS_LABEL[status] ?? status)}</Badge>;
}

/* ------------------------------------------------------------------ *
 * Product Optimizer
 * ------------------------------------------------------------------ */

interface OptimizerData {
  days: number;
  runs24h: { total: number; visitors: number; completed: number; failed: number; unlocked: number; unlockRate: number | null };
  leadStats: { total: number; journeyB: number; marketingOptIns: number; productsOptimized: number };
  jobs: {
    id: string;
    file: string;
    locale: string;
    status: string;
    totalProducts: number;
    catalogProducts: number;
    processedProducts: number;
    unlocked: boolean;
    email: string | null;
    overCap: boolean;
    error: string | null;
    visitor: string;
    createdAt: string;
  }[];
  leads: {
    id: string;
    email: string;
    catalogSize: number;
    journey: "A" | "B";
    productsOptimized: number;
    issues: number;
    marketingConsent: boolean;
    createdAt: string;
  }[];
}

const OPTIMIZER_PERIODS = [7, 30, 90, 365] as const;

export function OptimizerPanel({ onLogout, refreshToken }: { onLogout: () => void; refreshToken: number }) {
  const [days, setDays] = useState<(typeof OPTIMIZER_PERIODS)[number]>(30);
  const { load, refresh } = useAdminData<OptimizerData>(`/api/admin/product-optimizer?days=${days}`, onLogout, refreshToken);

  if (load.state === "loading") return <LoadingBlock />;
  if (load.state === "error") return <ErrorBlock message={load.message} onRetry={refresh} />;
  const { runs24h, leadStats, jobs, leads } = load.data;

  return (
    <div className="space-y-10">
      <Section
        title="Unlock leads"
        description="Visitors who gave an email to optimize past the free 100. Permanent record."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <PeriodSwitch value={days} options={OPTIMIZER_PERIODS} onChange={setDays} />
            <Button
              variant="outline"
              disabled={leads.length === 0}
              onClick={() =>
                downloadCsv(`product-optimizer-leads-${days}d.csv`, [
                  ["Date", "Email", "Catalog size", "Journey", "Products optimized", "Issues found", "Marketing consent"],
                  ...leads.map((lead) => [
                    lead.createdAt,
                    lead.email,
                    lead.catalogSize,
                    lead.journey,
                    lead.productsOptimized,
                    lead.issues,
                    lead.marketingConsent,
                  ]),
                ])
              }
            >
              <Download className="h-4 w-4" />
              CSV
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          <StatCard label="Leads" icon={Mail} value={leadStats.total} />
          <StatCard label="Over 300 products" icon={Store} value={leadStats.journeyB}>
            <p>Agency follow-up</p>
          </StatCard>
          <StatCard label="Marketing opt-ins" icon={Megaphone} value={leadStats.marketingOptIns} />
          <StatCard label="Products optimized" icon={Sparkles} value={leadStats.productsOptimized.toLocaleString("en-US")} />
        </div>
        <TableCard>
          {leads.length === 0 ? (
            <Empty>No unlock leads in this period.</Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Date</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead className="text-right">Catalog</TableHead>
                  <TableHead>Journey</TableHead>
                  <TableHead className="text-right">Issues</TableHead>
                  <TableHead>Marketing</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads.map((lead) => (
                  <TableRow key={lead.id}>
                    <TableCell className="whitespace-nowrap text-ops-muted">{formatDate(lead.createdAt)}</TableCell>
                    <TableCell>
                      <a className="hover:underline" href={`mailto:${lead.email}`}>
                        {lead.email}
                      </a>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{lead.catalogSize}</TableCell>
                    <TableCell>
                      {lead.journey === "B" ? <Badge variant="pending">B · agency</Badge> : <Badge variant="outline">A</Badge>}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{lead.issues}</TableCell>
                    <TableCell>{lead.marketingConsent ? "Yes" : "No"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TableCard>
      </Section>

      <Section title="Runs in the last 24 hours" description="Jobs are deleted after 24h; use this to spot failures and stuck runs.">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-5">
          <StatCard label="Runs" icon={Play} value={runs24h.total} />
          <StatCard label="Visitors" icon={Users} value={runs24h.visitors} />
          <StatCard label="Completed" icon={CircleCheck} value={runs24h.completed} />
          <StatCard label="Failed" icon={CircleX} value={runs24h.failed} />
          <StatCard label="Unlock rate" icon={LockOpen} value={percent(runs24h.unlockRate)}>
            <p>Of runs that hit the free cap</p>
          </StatCard>
        </div>
        <TableCard>
          {jobs.length === 0 ? (
            <Empty>No runs in the last 24 hours.</Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Started</TableHead>
                  <TableHead>File</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Progress</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Visitor</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs.map((job) => (
                  <TableRow key={job.id}>
                    <TableCell className="whitespace-nowrap text-ops-muted">{formatDate(job.createdAt)}</TableCell>
                    <TableCell className="max-w-[220px]">
                      <span className="block truncate" title={job.file}>
                        {job.file}
                      </span>
                      {job.error && (
                        <span className="mt-0.5 block truncate text-xs text-[#B42318]" title={job.error}>
                          {job.error}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={job.status} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right tabular-nums">
                      {job.processedProducts} / {job.totalProducts}
                      {job.overCap && <span className="ml-1 text-xs text-ops-muted">({job.catalogProducts} in file)</span>}
                    </TableCell>
                    <TableCell>{job.email ?? <span className="text-ops-muted">—</span>}</TableCell>
                    <TableCell className="font-mono text-xs text-ops-muted">{job.visitor}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TableCard>
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Store Audit
 * ------------------------------------------------------------------ */

interface AuditData {
  days: number;
  stats: {
    audits: number;
    stores: number;
    crawls: number;
    failed: number;
    incomplete: number;
    unlocked: number;
    unlockRate: number | null;
    averageScore: number | null;
    renderConfigured: boolean;
  };
  audits: {
    id: string;
    origin: string;
    status: string;
    score: number | null;
    eligible: boolean;
    critical: number;
    major: number;
    pages: number;
    source: "crawl" | "cache" | "joined";
    email: string | null;
    marketingConsent: boolean;
    locale: string;
    error: string | null;
    visitor: string;
    createdAt: string;
  }[];
}

const AUDIT_PERIODS = [7, 30] as const;

export function StoreAuditPanel({ onLogout, csrfToken, refreshToken }: { onLogout: () => void; csrfToken: string; refreshToken: number }) {
  const [days, setDays] = useState<(typeof AUDIT_PERIODS)[number]>(30);
  const [leadsOnly, setLeadsOnly] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const { load, refresh } = useAdminData<AuditData>(`/api/admin/store-audit?days=${days}`, onLogout, refreshToken);

  if (load.state === "loading") return <LoadingBlock />;
  if (load.state === "error") return <ErrorBlock message={load.message} onRetry={refresh} />;
  const { stats } = load.data;
  const audits = leadsOnly ? load.data.audits.filter((audit) => audit.email) : load.data.audits;
  const visibleSelected = audits.filter((audit) => selected.has(audit.id));
  const allSelected = audits.length > 0 && visibleSelected.length === audits.length;

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const deleteSelected = async () => {
    const ids = visibleSelected.map((audit) => audit.id);
    if (ids.length === 0) return;
    if (!window.confirm(`Permanently delete ${ids.length} audit(s)? Their reports and leads are removed too, plus any cached copies served from them. This can't be undone.`)) return;
    setDeleting(true);
    setDeleteError("");
    try {
      const response = await fetch("/api/admin/store-audit/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
        body: JSON.stringify({ ids }),
        credentials: "same-origin",
      });
      if (response.status === 401) return onLogout();
      const data = (await response.json().catch(() => ({}))) as { skipped?: number; error?: string };
      if (!response.ok) throw new Error(data.error ?? "Delete failed.");
      if (data.skipped) setDeleteError(`${data.skipped} running audit(s) were skipped. Delete them after they finish.`);
      setSelected(new Set());
      refresh();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Delete failed.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {!stats.renderConfigured && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-[#F2D58B] bg-[#FFF8E6] px-4 py-3 text-sm text-[#7A4B00]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <strong>PAGESPEED_API_KEY is not set.</strong> Console-error and load-time checks can&apos;t run, so every audit
            ends as &ldquo;Audit incomplete&rdquo; without a score. Add a valid key in Vercel to turn the score on.
          </p>
        </div>
      )}

      <Section
        title="Audits"
        description="Records are kept 30 days. Cached = served from a crawl under 24h old; joined = waited on a crawl in progress."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {visibleSelected.length > 0 && (
              <Button variant="outline" onClick={deleteSelected} disabled={deleting} className="text-[#B42318]">
                <Trash2 className="h-4 w-4" />
                {deleting ? "Deleting…" : `Delete ${visibleSelected.length}`}
              </Button>
            )}
            <label className="flex items-center gap-2 px-1 text-sm text-ops-muted">
              <input type="checkbox" checked={leadsOnly} onChange={(event) => setLeadsOnly(event.target.checked)} className="h-4 w-4 accent-ops-ink" />
              Leads only
            </label>
            <PeriodSwitch value={days} options={AUDIT_PERIODS} onChange={setDays} />
            <Button
              variant="outline"
              disabled={audits.length === 0}
              onClick={() =>
                downloadCsv(`store-audits-${days}d.csv`, [
                  ["Date", "Store", "Status", "Score", "Critical", "Major", "Pages", "Source", "Email", "Marketing consent"],
                  ...audits.map((audit) => [
                    audit.createdAt,
                    audit.origin,
                    audit.status,
                    audit.score,
                    audit.critical,
                    audit.major,
                    audit.pages,
                    audit.source,
                    audit.email,
                    audit.marketingConsent,
                  ]),
                ])
              }
            >
              <Download className="h-4 w-4" />
              CSV
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-5">
          <StatCard label="Audits" icon={ScanSearch} value={stats.audits}>
            <p>{stats.crawls} fresh crawls</p>
          </StatCard>
          <StatCard label="Stores" icon={Store} value={stats.stores} />
          <StatCard label="Leads" icon={Mail} value={stats.unlocked}>
            <p>{percent(stats.unlockRate)} of finished audits</p>
          </StatCard>
          <StatCard label="Average score" icon={Gauge} value={stats.averageScore ?? "—"}>
            <p>Fresh crawls with a score</p>
          </StatCard>
          <StatCard label="Failed / no score" icon={CircleX} value={`${stats.failed} / ${stats.incomplete}`} />
        </div>
        {deleteError && (
          <p role="alert" className="rounded-lg bg-[#FEF3F2] px-3 py-2 text-sm text-[#B42318]">
            {deleteError}
          </p>
        )}
        <TableCard>
          {audits.length === 0 ? (
            <Empty>{leadsOnly ? "No audits with an email in this period." : "No audits in this period."}</Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all audits"
                      checked={allSelected}
                      onChange={() => setSelected(allSelected ? new Set() : new Set(audits.map((audit) => audit.id)))}
                      className="h-4 w-4 accent-ops-ink"
                    />
                  </TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Store</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Score</TableHead>
                  <TableHead className="text-right">Crit / Major</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Email</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {audits.map((audit) => (
                  <TableRow key={audit.id} data-state={selected.has(audit.id) ? "selected" : undefined}>
                    <TableCell>
                      <input
                        type="checkbox"
                        aria-label={`Select audit of ${audit.origin} on ${formatDate(audit.createdAt)}`}
                        checked={selected.has(audit.id)}
                        onChange={() => toggle(audit.id)}
                        className="h-4 w-4 accent-ops-ink"
                      />
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-ops-muted">{formatDate(audit.createdAt)}</TableCell>
                    <TableCell className="max-w-[240px]">
                      <a
                        className="block truncate hover:underline"
                        href={audit.origin}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        title={audit.origin}
                      >
                        {audit.origin.replace(/^https?:\/\//, "")}
                      </a>
                      {audit.error && (
                        <span className="mt-0.5 block truncate text-xs text-[#B42318]" title={audit.error}>
                          {audit.error}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={audit.status} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {audit.score ?? <span className="text-ops-muted">{audit.status === "complete" ? "incomplete" : "—"}</span>}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right tabular-nums">
                      <span className={audit.critical > 0 ? "font-semibold text-[#B42318]" : ""}>{audit.critical}</span>
                      <span className="text-ops-muted"> / </span>
                      {audit.major}
                    </TableCell>
                    <TableCell className="text-ops-muted">{audit.source}</TableCell>
                    <TableCell>
                      {audit.email ? (
                        <a className="hover:underline" href={`mailto:${audit.email}`}>
                          {audit.email}
                        </a>
                      ) : (
                        <span className="text-ops-muted">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TableCard>
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Plugin uninstall feedback
 * ------------------------------------------------------------------ */

interface PluginFeedbackData {
  stats: { total: number; reasons: { reason: string; label: string; count: number }[] };
  feedback: {
    id: string;
    plugin: string;
    merchant: string | null;
    reason: string;
    reasonLabel: string;
    details: string;
    updatedAt: string;
  }[];
}

export function PluginFeedbackPanel({ onLogout, refreshToken }: { onLogout: () => void; refreshToken: number }) {
  const { load, refresh } = useAdminData<PluginFeedbackData>("/api/admin/plugin-feedback", onLogout, refreshToken);

  if (load.state === "loading") return <LoadingBlock />;
  if (load.state === "error") return <ErrorBlock message={load.message} onRetry={refresh} />;
  const { stats, feedback } = load.data;

  return (
    <Section
      title="Answers"
      description="One row per plugin and store; a store that answers again replaces its earlier answer."
    >
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        <StatCard label="Answers" icon={MessageSquare} value={stats.total} />
        {stats.reasons.map(({ reason, label, count }) => (
          <StatCard key={reason} label={label} value={count}>
            <p>{percent(stats.total > 0 ? count / stats.total : null)} of answers</p>
          </StatCard>
        ))}
      </div>
      <TableCard>
        {feedback.length === 0 ? (
          <Empty>No uninstall feedback yet.</Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Date</TableHead>
                <TableHead>Store</TableHead>
                <TableHead>Plugin</TableHead>
                <TableHead>Reason</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {feedback.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="whitespace-nowrap text-ops-muted">{formatDate(entry.updatedAt)}</TableCell>
                  <TableCell>
                    {entry.merchant ? (
                      <a
                        className="hover:underline"
                        href={`https://${entry.merchant}`}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                      >
                        {entry.merchant}
                      </a>
                    ) : (
                      <span className="text-ops-muted">Unknown store</span>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{entry.plugin}</TableCell>
                  <TableCell className="max-w-[360px]">
                    {entry.reasonLabel}
                    {entry.details && (
                      <span className="mt-0.5 block truncate text-xs text-ops-muted" title={entry.details}>
                        {entry.details}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableCard>
    </Section>
  );
}

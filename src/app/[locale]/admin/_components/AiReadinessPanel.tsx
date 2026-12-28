"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Ban, Clock, Copy, ExternalLink, Inbox, LoaderCircle, RotateCw, ScanSearch, Search, Send, Sheet as SheetIcon, Store, Trash2, Undo2 } from "lucide-react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils/cn";
import { aiEmailLanguage, aiPersonalLine, aiReadinessEmail, aiScore } from "@/lib/email-templates/monitorlyTemplate";
import type { Pitch, StoreProspect, StoreStatus } from "@/lib/outreach/aiReadiness";
import type { getAiSetupStatus } from "@/lib/outreach/config";
import { DoNotContactList } from "./AiDoNotContact";
import { Empty, ErrorBlock, LoadingBlock, Section, TableCard, type Load } from "./AppsPanels";
import {
  ActionError,
  DISCARD_MESSAGE,
  EMAIL_SITE_URL,
  EmailForm,
  FIELD,
  isTyping,
  mergeProspects,
  Notice,
  timeAgo,
  useAction,
  usePoll,
  type PanelProps,
} from "./OutreachPanel";
import { StatCard } from "./StatCard";

const STATUS: Record<StoreStatus, { label: string; badge: BadgeProps["variant"] }> = {
  new: { label: "Not scanned", badge: "default" },
  scanning: { label: "Scanning", badge: "pending" },
  ready: { label: "Awaiting approval", badge: "cta" },
  failed: { label: "Failed", badge: "failed" },
  sent: { label: "Sent", badge: "sent" },
  skipped: { label: "Skipped", badge: "archived" },
};
const STATUSES = Object.keys(STATUS) as StoreStatus[];

/** A sent store's badge says what Saleshandy saw since: a reply, a bounce, an opt-out. */
const OUTCOME: Record<NonNullable<StoreProspect["outcome"]>, { label: string; badge: BadgeProps["variant"] }> = {
  replied: { label: "Replied", badge: "cta" },
  bounced: { label: "Bounced", badge: "failed" },
  unsubscribed: { label: "Opted out", badge: "archived" },
};
const statusOf = (p: StoreProspect) => (p.status === "sent" && p.outcome ? OUTCOME[p.outcome] : STATUS[p.status]);
const DAY_MS = 24 * 60 * 60 * 1000;

// Came back (OTH-237): where a store that answered the email stands.
const STAGE: Record<Pitch["stage"], { label: string; badge: BadgeProps["variant"] }> = {
  new: { label: "New", badge: "cta" },
  contacted: { label: "Contacted", badge: "pending" },
  proposal_sent: { label: "Proposal sent", badge: "pending" },
  won: { label: "Won", badge: "sent" },
  lost: { label: "Lost", badge: "archived" },
};
const VIA: Record<Pitch["via"], string> = { reply: "Replied", booking: "Booked a call", search_console: "Shared Search Console", other: "Other" };
const INTEREST: Record<NonNullable<Pitch["interest"]>, string> = { fix: "The fix", seo: "Deeper SEO work", both: "Both" };
/** In Came back: it answered, and didn't bounce or opt out since. */
const cameBack = (p: StoreProspect): p is StoreProspect & { pitch: Pitch } =>
  Boolean(p.pitch) && p.outcome !== "bounced" && p.outcome !== "unsubscribed";
const shortDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "—");

// A scan takes 1 to 3 minutes; a refresh only reads what changed, so this is cheap.
const SCAN_POLL_MS = 15_000;

type ListData = { stores: StoreProspect[]; setup: ReturnType<typeof getAiSetupStatus>; dailyLimit: number; asOf: string; partial: boolean };

/** The sheet's address for the store, else none (the panel then shows the one the scan found). */
const sheetEmail = (p: StoreProspect) => p.fields.email?.trim() || p.fields.contact_email?.trim() || "";
const brandOf = (p: StoreProspect) => p.fields.brand?.trim() || p.fields.name?.trim() || p.domain;
const expired = (p: StoreProspect) => Boolean(p.reportExpiresAt && Date.parse(p.reportExpiresAt) < Date.now());

/**
 * The HTML email exactly as the AI readiness step for the store's language sends it: the same template with the
 * store's name, score, first personal line and report link where the step has {{Company}}, {{AI Score}},
 * {{Personal Line 1}} and {{Preview Link}}. Narrower than 600px, it shows the phone layout.
 */
function StoreEmailPreview({ p }: { p: StoreProspect }) {
  const email = useMemo(
    () =>
      aiReadinessEmail({
        storeName: brandOf(p),
        personalLine: aiPersonalLine(p.lines),
        reportUrl: p.reportUrl ?? "",
        score: p.score ?? aiScore(p.checksPassed),
        language: aiEmailLanguage(p.fields.country),
        siteUrl: EMAIL_SITE_URL,
      }),
    [p],
  );
  return (
    <div className="overflow-hidden rounded-lg border border-ops-line">
      {p.email && (
        <p className="border-b border-ops-line px-3 py-2 text-sm">
          <span className="text-ops-muted">Subject: </span>
          <span className="font-medium text-ops-ink">{p.email.subject}</span>
        </p>
      )}
      <iframe
        title={`Email preview for ${brandOf(p)}`}
        srcDoc={email.html}
        // No scripts; links open in a new tab.
        sandbox="allow-popups allow-popups-to-escape-sandbox"
        className="block h-160 w-full bg-[#F0F1F5]"
      />
    </div>
  );
}

/** Every word of the search somewhere in the store's name, domain, email, country, platform or niche. */
function matchesQuery(p: StoreProspect, query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const text = [brandOf(p), p.domain, sheetEmail(p), p.foundEmail, p.fields.country, p.fields.platform, p.fields.niche].join(" ").toLowerCase();
  return words.every((w) => text.includes(w));
}

/** The sheet's notes on the store for the reviewer: its outreach angle, weaknesses and checks before sending. */
function sheetNotes(p: StoreProspect): [string, string][] {
  return Object.entries(p.fields)
    .filter(([key, value]) => value.trim() && /^(outreach_angle|weakness|pain|notes)/.test(key))
    .map(([key, value]) => [
      key.startsWith("outreach_angle") ? "Outreach angle" : key.startsWith("notes") ? "Check before sending" : (key.charAt(0).toUpperCase() + key.slice(1)).replace(/_/g, " "),
      value.trim(),
    ]);
}

/**
 * The store list. The first load (and the console's refresh) reads every store; later ones ask only for what
 * changed since (`?since=`) and merge it. An answer overtaken by a later request is dropped: that one covers it.
 */
function useStoreList(onLogout: () => void, refreshToken: number) {
  const [load, setLoad] = useState<Load<ListData>>({ state: "loading" });
  const shown = useRef<ListData | null>(null);
  const latest = useRef(0);

  const fetchList = useCallback(
    async (full: boolean, signal?: AbortSignal) => {
      const request = ++latest.current;
      const base = full ? null : shown.current;
      if (full) setLoad({ state: "loading" });
      try {
        const url = base ? `/api/admin/ai-readiness?since=${encodeURIComponent(base.asOf)}` : "/api/admin/ai-readiness";
        const response = await fetch(url, { signal });
        if (response.status === 401) return onLogout();
        const data = (await response.json()) as ListData & { error?: string };
        if (!response.ok) throw new Error(data.error ?? "Could not load data.");
        if (request !== latest.current) return;
        const next = base && data.partial ? { ...data, stores: mergeProspects(base.stores, data.stores) } : data;
        shown.current = next;
        setLoad({ state: "ready", data: next });
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        if (request !== latest.current) return;
        setLoad({ state: "error", message: error instanceof Error ? error.message : "Could not load data." });
      }
    },
    [onLogout],
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchList(true, controller.signal);
    return () => controller.abort();
  }, [fetchList, refreshToken]);

  const refresh = useCallback(() => void fetchList(false), [fetchList]);
  return { load, refresh };
}

type View = "stores" | "pitched" | "dnc";
const VIEWS: [View, string][] = [
  ["stores", "Stores"],
  ["pitched", "Came back"],
  ["dnc", "Do not contact"],
];

/** Stores, the ones that came back after the email, and the do-not-contact list the skip rules read. */
function ViewSwitch({ view, onChange, pitched }: { view: View; onChange: (view: View) => void; pitched: number | null }) {
  return (
    <div role="group" aria-label="View" className="inline-flex max-w-full flex-wrap rounded-lg border border-ops-line bg-ops-paper/70 p-1">
      {VIEWS.map(([v, label]) => (
        <button
          key={v}
          type="button"
          aria-pressed={view === v}
          onClick={() => onChange(v)}
          className={cn(
            "rounded-md px-3 py-1 text-sm transition-[background-color,color,box-shadow] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ops-ink/25",
            view === v ? "bg-white font-medium text-ops-ink shadow-[0_1px_2px_rgba(24,24,27,0.08)]" : "text-ops-muted hover:text-ops-ink",
          )}
        >
          {label} {v === "pitched" && pitched !== null && <span className="tabular-nums text-ops-muted">{pitched}</span>}
        </button>
      ))}
    </div>
  );
}

/** Came back: every store that answered the email, so nobody falls through the cracks. */
function CameBackList({
  stores,
  busy,
  error,
  run,
  onOpen,
}: {
  stores: StoreProspect[];
  busy: string | null;
  error: string;
  run: (name: string, path: string, body?: unknown) => Promise<unknown>;
  onOpen: (id: string) => void;
}) {
  const list = stores.filter(cameBack).sort((a, b) => b.pitch.since.localeCompare(a.pitch.since));
  return (
    <Section
      title="Came back"
      description="Stores that answered the email: replied, booked a call or shared Search Console. Replies come in from Saleshandy by themselves; mark a booking or a Search Console share on the store. Opt-outs and bounces stay out."
      actions={
        <Button variant="outline" onClick={() => run("replies", "/api/admin/ai-readiness", { action: "replies" })} disabled={busy !== null}>
          {busy === "replies" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Inbox className="h-4 w-4" />}
          Check replies
        </Button>
      }
    >
      <ActionError message={error} />
      <TableCard>
        {list.length === 0 ? (
          <Empty>Nobody yet. A reply shows up here after Check replies (it also runs every morning); a booking or a Search Console share once you mark it on the store.</Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Store</TableHead>
                <TableHead>Sent</TableHead>
                <TableHead>Came back</TableHead>
                <TableHead>Interest</TableHead>
                <TableHead>Search Console</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Owner, next step</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <button
                      type="button"
                      onClick={() => onOpen(p.id)}
                      className="text-left font-medium text-ops-ink hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ops-ink/25"
                    >
                      {brandOf(p)}
                    </button>
                    <div className="text-[13px] text-ops-muted">{[p.domain, p.fields.batch?.trim()].filter(Boolean).join(" · ")}</div>
                    {p.email?.to && <div className="text-[13px] text-ops-muted">{p.email.to}</div>}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div>{shortDate(p.sentAt)}</div>
                    <div className="text-[13px] tabular-nums text-ops-muted">Score {p.score ?? aiScore(p.checksPassed) ?? "—"}</div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div>{VIA[p.pitch.via]}</div>
                    <div className="text-[13px] text-ops-muted">{timeAgo(p.pitch.since)}</div>
                  </TableCell>
                  <TableCell>{p.pitch.interest ? INTEREST[p.pitch.interest] : <span className="text-ops-muted">—</span>}</TableCell>
                  <TableCell>{p.pitch.gscReceived ? "Yes" : <span className="text-ops-muted">No</span>}</TableCell>
                  <TableCell>
                    <Badge variant={STAGE[p.pitch.stage].badge}>{STAGE[p.pitch.stage].label}</Badge>
                  </TableCell>
                  <TableCell className="max-w-72">
                    <div className={p.pitch.owner ? "text-ops-ink" : "text-ops-muted"}>{p.pitch.owner || "No owner"}</div>
                    {p.pitch.nextStep && <div className="line-clamp-2 text-[13px] text-ops-muted">{p.pitch.nextStep}</div>}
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

/** On a sent store: mark it as come back, or say where it stands. */
function PitchCard({
  p,
  busy,
  action,
  onDirtyChange,
}: {
  p: StoreProspect;
  busy: string | null;
  action: (name: string, body?: unknown) => Promise<unknown>;
  onDirtyChange: (dirty: boolean) => void;
}) {
  if (!p.pitch) {
    return (
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ops-line bg-white px-5 py-4">
        <p className="text-sm text-ops-muted">Came back after the email? Mark how, and the store moves to Came back.</p>
        <div className="flex flex-wrap gap-2">
          {(["booking", "search_console", "reply"] as const).map((via) => (
            <Button key={via} size="sm" variant="outline" disabled={busy !== null} onClick={() => action("pitch", { via })}>
              {VIA[via]}
            </Button>
          ))}
        </div>
      </section>
    );
  }
  // Remounts with the saved values after each save.
  return <PitchForm key={JSON.stringify(p.pitch)} pitch={p.pitch} busy={busy} onSave={(body) => action("pitch", body)} onDirtyChange={onDirtyChange} />;
}

type PitchDraft = Omit<Pitch, "since">;

function PitchForm({
  pitch,
  busy,
  onSave,
  onDirtyChange,
}: {
  pitch: Pitch;
  busy: string | null;
  onSave: (draft: PitchDraft) => Promise<unknown>;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [draft, setDraft] = useState<PitchDraft>(() => {
    // The server's schema takes everything but since.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { since, ...fields } = pitch;
    return fields;
  });
  const dirty = (Object.keys(draft) as (keyof PitchDraft)[]).some((k) => draft[k] !== pitch[k]);
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);
  const set = <K extends keyof PitchDraft>(key: K, value: PitchDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const label = "text-[13px] text-ops-muted";

  return (
    <section className="rounded-xl border border-ops-line bg-white">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-ops-line px-5 py-3">
        <h3 className="text-[15px] font-medium text-ops-ink">Came back</h3>
        <p className="text-[13px] text-ops-muted">
          {VIA[pitch.via]} {timeAgo(pitch.since)}
        </p>
      </header>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void onSave(draft);
        }}
        className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="space-y-1.5">
          <label htmlFor="pitch-stage" className={label}>
            Status
          </label>
          <select id="pitch-stage" value={draft.stage} onChange={(e) => set("stage", e.target.value as Pitch["stage"])} className={FIELD}>
            {(Object.keys(STAGE) as Pitch["stage"][]).map((s) => (
              <option key={s} value={s}>
                {STAGE[s].label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="pitch-via" className={label}>
            How it came back
          </label>
          <select id="pitch-via" value={draft.via} onChange={(e) => set("via", e.target.value as Pitch["via"])} className={FIELD}>
            {(Object.keys(VIA) as Pitch["via"][]).map((v) => (
              <option key={v} value={v}>
                {VIA[v]}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="pitch-interest" className={label}>
            Interest
          </label>
          <select
            id="pitch-interest"
            value={draft.interest ?? ""}
            onChange={(e) => set("interest", e.target.value === "" ? null : (e.target.value as NonNullable<Pitch["interest"]>))}
            className={FIELD}
          >
            <option value="">Not known yet</option>
            {(Object.keys(INTEREST) as NonNullable<Pitch["interest"]>[]).map((i) => (
              <option key={i} value={i}>
                {INTEREST[i]}
              </option>
            ))}
          </select>
        </div>
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-ops-ink">
          <input type="checkbox" checked={draft.gscReceived} onChange={(e) => set("gscReceived", e.target.checked)} className="h-4 w-4 accent-ops-ink" />
          Search Console access received
        </label>
        <div className="space-y-1.5">
          <label htmlFor="pitch-owner" className={label}>
            Owner
          </label>
          <input id="pitch-owner" maxLength={80} value={draft.owner} onChange={(e) => set("owner", e.target.value)} className={FIELD} />
        </div>
        <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
          <label htmlFor="pitch-next" className={label}>
            Next step
          </label>
          <textarea id="pitch-next" rows={2} maxLength={500} value={draft.nextStep} onChange={(e) => set("nextStep", e.target.value)} className={`${FIELD} resize-y`} />
        </div>
        <div className="sm:col-span-2 lg:col-span-4 lg:text-right">
          <Button type="submit" disabled={busy !== null || !dirty}>
            {busy === "pitch" && <LoaderCircle className="h-4 w-4 animate-spin" />}
            Save
          </Button>
        </div>
      </form>
    </section>
  );
}

/** Prospects sheet -> AI readiness engine -> report on navegaid.com -> a person reviews and sends the email. */
export function AiReadinessPanel(props: PanelProps) {
  const { load, refresh } = useStoreList(props.onLogout, props.refreshToken);
  const { busy, error, run } = useAction(props, refresh);
  const [openId, setOpenId] = useState<string | null>(null);
  const [filter, setFilter] = useState<StoreStatus | "all">("all");
  const [view, setView] = useState<View>("stores");
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const stores = load.state === "ready" ? load.data.stores : [];
  const counts = Object.fromEntries(STATUSES.map((s) => [s, stores.filter((p) => p.status === s).length])) as Record<StoreStatus, number>;
  usePoll(counts.scanning > 0 ? SCAN_POLL_MS : null, refresh);

  // "/" jumps to the search, as in the site builder's list.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      e.preventDefault();
      search.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const pitched = load.state === "ready" ? stores.filter(cameBack).length : null;
  const viewSwitch = <ViewSwitch view={view} onChange={setView} pitched={pitched} />;
  if (view === "dnc") {
    return (
      <div className="space-y-6">
        {viewSwitch}
        <DoNotContactList {...props} />
      </div>
    );
  }
  if (load.state === "loading") return <LoadingBlock />;
  if (load.state === "error") return <ErrorBlock message={load.message} onRetry={refresh} />;

  const open = openId ? stores.find((p) => p.id === openId) : undefined;
  if (open) {
    return <StoreDetail {...props} p={open} busy={busy} error={error} run={run} onBack={() => setOpenId(null)} />;
  }

  if (view === "pitched") {
    return (
      <div className="space-y-6">
        {viewSwitch}
        <CameBackList stores={stores} busy={busy} error={error} run={run} onOpen={setOpenId} />
      </div>
    );
  }

  const missing = load.data.setup.filter((s) => !s.ok);
  // ponytail: the optional Google keys (Came back's bookings and Search Console shares) aren't asked for here; they're
  // set up later, steps in docs/outreach.md. Everything else missing still shows.
  const blocking = missing.filter((s) => s.name !== "Bookings and Search Console shares (Google)");
  const sheetReady = !missing.some((s) => s.name === "Spreadsheet");
  const engineReady = !missing.some((s) => s.name === "AI readiness engine");
  // All leaves out skipped stores (nothing to do there; they're under Skipped), except when searching.
  const active = stores.filter((p) => p.status !== "skipped");
  const pool = filter !== "all" ? stores.filter((p) => p.status === filter) : query.trim() ? stores : active;
  const shown = pool.filter((p) => matchesQuery(p, query));
  // As of the list's last load (asOf), so rendering stays pure.
  const sentLastDay = stores.filter((p) => p.sentAt && Date.parse(load.data.asOf) - Date.parse(p.sentAt) < DAY_MS).length;

  return (
    <div className="space-y-6">
      {viewSwitch}
      {blocking.length > 0 && (
        <Notice tone="warning">
          <strong className="font-medium">Not set up yet:</strong> {blocking.map((s) => `${s.name} (${s.env})`).join(" · ")}. Until
          these env vars are set in Vercel, the steps that need them stay off. Setup steps: docs/outreach.md.
        </Notice>
      )}
      {counts.scanning > 0 && (
        <Notice tone="info">
          Scanning {counts.scanning} store{counts.scanning === 1 ? "" : "s"}. Each takes 1 to 3 minutes; the list updates by itself.
        </Notice>
      )}

      <Section
        title="Stores"
        description="Online stores from the prospects spreadsheet, checked the way AI shopping assistants read them"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => run("sync", "/api/admin/ai-readiness", { action: "sync" })}
              disabled={busy !== null || !sheetReady}
              title={sheetReady ? undefined : "Connect the spreadsheet first (AI_SHEET_URL, AI_SHEET_SECRET)"}
            >
              {busy === "sync" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <SheetIcon className="h-4 w-4" />}
              Sync spreadsheet
            </Button>
            <Button
              onClick={() => run("scan", "/api/admin/ai-readiness", { action: "scan" })}
              disabled={busy !== null || !engineReady || counts.new === 0}
              title={engineReady ? undefined : "Connect the engine first (AI_ENGINE_URL, AI_ENGINE_SECRET)"}
            >
              {busy === "scan" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ScanSearch className="h-4 w-4" />}
              Scan next
            </Button>
            <Button
              variant="outline"
              onClick={() => run("replies", "/api/admin/ai-readiness", { action: "replies" })}
              disabled={busy !== null || counts.sent === 0}
              title="Reads back from Saleshandy who replied, bounced or unsubscribed (also runs every morning)"
            >
              {busy === "replies" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Inbox className="h-4 w-4" />}
              Check replies
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          <StatCard label="All stores" icon={Store} value={active.length} onClick={() => setFilter("all")}>
            {counts.skipped > 0 && <p>{counts.skipped} skipped, not emailed</p>}
          </StatCard>
          <StatCard label="To scan" icon={ScanSearch} value={counts.new + counts.failed} onClick={() => setFilter("new")}>
            {counts.failed > 0 && <p>{counts.failed} failed: open one to see why, or Rescan</p>}
          </StatCard>
          <StatCard label="Awaiting approval" icon={Clock} value={counts.ready} onClick={() => setFilter("ready")} />
          <StatCard label="Sent" icon={Send} value={counts.sent} onClick={() => setFilter("sent")}>
            <p>
              {sentLastDay} of {load.data.dailyLimit} in the last 24 hours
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
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && (setQuery(""), e.currentTarget.blur())}
              placeholder="Search store, domain, email, country or niche"
              aria-label="Search stores"
              className="pl-9 pr-10"
            />
            <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-ops-line px-1.5 text-[11px] text-ops-muted">
              /
            </kbd>
          </div>
          <div role="group" aria-label="Status" className="inline-flex max-w-full flex-wrap rounded-lg border border-ops-line bg-ops-paper/70 p-1">
            {(["all", ...STATUSES] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={filter === s}
                onClick={() => setFilter(s)}
                className={cn(
                  "rounded-md px-3 py-1 text-sm transition-[background-color,color,box-shadow] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ops-ink/25",
                  filter === s ? "bg-white font-medium text-ops-ink shadow-[0_1px_2px_rgba(24,24,27,0.08)]" : "text-ops-muted hover:text-ops-ink",
                )}
              >
                {s === "all" ? "All" : STATUS[s].label} <span className="tabular-nums text-ops-muted">{s === "all" ? active.length : counts[s]}</span>
              </button>
            ))}
          </div>
        </div>

        <TableCard>
          {shown.length === 0 ? (
            <Empty>
              {query.trim() ? (
                <>
                  No stores match &ldquo;{query.trim()}&rdquo;.{" "}
                  <button type="button" className="underline hover:text-ops-ink" onClick={() => setQuery("")}>
                    Clear the search
                  </button>
                </>
              ) : stores.length ? (
                "No stores with this status."
              ) : (
                "No stores yet. Click Sync spreadsheet to import the prospects sheet."
              )}
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Store</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Checks</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Updated</TableHead>
                  <TableHead className="text-right">
                    <span className="sr-only">Action</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => setOpenId(p.id)}
                        className="text-left font-medium text-ops-ink hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ops-ink/25"
                      >
                        {brandOf(p)}
                      </button>
                      <div className="text-[13px] text-ops-muted">{[p.domain, p.fields.country?.trim()].filter(Boolean).join(" · ")}</div>
                    </TableCell>
                    <TableCell>
                      {sheetEmail(p) ? (
                        <span className="text-ops-ink/80">{sheetEmail(p)}</span>
                      ) : p.foundEmail ? (
                        <>
                          <div className="text-ops-ink/80">{p.foundEmail}</div>
                          <div className="text-[13px] text-ops-muted">found on the store&apos;s site</div>
                        </>
                      ) : (
                        <span className="text-[13px] text-ops-muted">
                          {p.status === "new" || p.status === "scanning" ? "the scan looks for one" : "no email"}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="tabular-nums">{p.checksPassed ?? "—"}</TableCell>
                    <TableCell>
                      <Badge variant={statusOf(p).badge}>{statusOf(p).label}</Badge>
                      {p.status === "skipped" && p.skipReason && <div className="mt-1 max-w-64 text-[13px] text-ops-muted">{p.skipReason}</div>}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-ops-muted">{timeAgo(p.updatedAt)}</TableCell>
                    <TableCell className="text-right">
                      {p.status === "ready" ? (
                        <Button size="sm" onClick={() => setOpenId(p.id)}>
                          Review
                        </Button>
                      ) : p.status === "scanning" ? (
                        <LoaderCircle aria-label="Scanning" className="ml-auto h-4 w-4 animate-spin text-ops-muted" />
                      ) : p.status === "new" || p.status === "failed" ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy !== null || !engineReady}
                          onClick={() => run(`scan:${p.id}`, `/api/admin/ai-readiness/${p.id}/scan`)}
                        >
                          <RotateCw className="h-4 w-4" />
                          {p.status === "failed" ? "Rescan" : "Scan"}
                        </Button>
                      ) : p.status === "skipped" ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy !== null}
                          onClick={() => run(`restore:${p.id}`, `/api/admin/ai-readiness/${p.id}/restore`)}
                        >
                          <Undo2 className="h-4 w-4" />
                          Restore
                        </Button>
                      ) : (
                        <Button size="sm" variant="ghost" onClick={() => setOpenId(p.id)}>
                          View
                        </Button>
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

function StoreDetail({
  p,
  onToast,
  busy,
  error,
  run,
  onBack,
  onDirtyChange,
}: PanelProps & {
  p: StoreProspect;
  busy: string | null;
  error: string;
  run: (name: string, path: string, body?: unknown) => Promise<unknown>;
  onBack: () => void;
}) {
  // The email form reports unsaved edits here too, so the back button can ask first.
  const dirtyRef = useRef(false);
  const reportDirty = useCallback(
    (dirty: boolean) => {
      dirtyRef.current = dirty;
      onDirtyChange(dirty);
    },
    [onDirtyChange],
  );
  const action = (name: string, body?: unknown) => run(name, `/api/admin/ai-readiness/${p.id}/${name}`, body);
  const copyLink = (url: string) =>
    navigator.clipboard
      .writeText(url)
      .then(() => onToast("Report link copied."))
      .catch(() => onToast("Couldn't copy. Open the report and copy its address instead."));
  const notes = sheetNotes(p);
  const fromSite = Boolean(p.email && !sheetEmail(p) && p.foundEmail && p.email.to === p.foundEmail);
  const canScan = p.status === "new" || p.status === "failed" || (p.status === "ready" && !p.sentAt);

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Button variant="ghost" size="sm" onClick={() => (!dirtyRef.current || window.confirm(DISCARD_MESSAGE)) && onBack()} className="-ml-2.5">
          <ArrowLeft className="h-4 w-4" />
          All stores
        </Button>
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight text-ops-ink">{brandOf(p)}</h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ops-muted">
              <Badge variant={statusOf(p).badge}>{statusOf(p).label}</Badge>
              <a href={`https://${p.domain}/`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-ops-ink">
                {p.domain} <ExternalLink aria-hidden className="h-3 w-3" />
              </a>
              {[p.fields.country, p.fields.platform, p.fields.niche].map((v) => v?.trim()).filter(Boolean).map((v) => (
                <span key={v}>{v}</span>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {canScan && (
              <Button variant="outline" disabled={busy !== null} onClick={() => action("scan")}>
                {busy === "scan" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <RotateCw className="h-4 w-4" />}
                {p.status === "new" ? "Scan" : "Rescan"}
              </Button>
            )}
            {p.reportToken && p.status !== "scanning" && (
              <Button
                variant="ghost"
                disabled={busy !== null}
                onClick={() => window.confirm(`Take ${brandOf(p)}'s report offline for good? Its link will answer Not found.`) && action("takedown")}
              >
                <Trash2 className="h-4 w-4" />
                Take down report
              </Button>
            )}
            {p.status === "sent" && p.outcome !== "unsubscribed" && (
              <Button
                variant="ghost"
                disabled={busy !== null}
                onClick={() =>
                  window.confirm(`${brandOf(p)} asked not to be emailed? ${p.domain} goes on the do-not-contact list.`) && action("optout")
                }
              >
                <Ban className="h-4 w-4" />
                Opted out
              </Button>
            )}
            {p.status === "skipped" ? (
              <Button variant="outline" disabled={busy !== null} onClick={() => action("restore")}>
                <Undo2 className="h-4 w-4" />
                Restore
              </Button>
            ) : p.status !== "sent" && p.status !== "scanning" ? (
              <Button variant="ghost" disabled={busy !== null} onClick={() => action("skip")}>
                <Ban className="h-4 w-4" />
                Skip
              </Button>
            ) : null}
          </div>
        </header>
      </div>

      <ActionError message={error} />
      {p.status === "scanning" && <Notice tone="info">Scanning the store. It takes 1 to 3 minutes; this page updates by itself.</Notice>}
      {p.error && <Notice tone={p.status === "failed" ? "error" : "warning"}>{p.error}</Notice>}
      {p.status === "skipped" && p.skipReason && (
        <Notice tone="warning">
          Skipped by a skip rule: {p.skipReason}. Restore works once the rule no longer applies (Do not contact, or AI_NO_EMAIL_COUNTRIES).
        </Notice>
      )}
      {p.status === "sent" && p.outcome !== "bounced" && p.outcome !== "unsubscribed" && (
        <PitchCard p={p} busy={busy} action={action} onDirtyChange={reportDirty} />
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="rounded-xl border border-ops-line bg-white">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-ops-line px-5 py-3">
            <h3 className="text-[15px] font-medium text-ops-ink">AI readiness report</h3>
            {p.reportUrl && !expired(p) && (
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => copyLink(p.reportUrl!)}>
                  <Copy className="h-3.5 w-3.5" />
                  Copy link
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <a href={p.reportUrl} target="_blank" rel="noreferrer">
                    Open report <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </Button>
              </div>
            )}
          </header>
          <div className="space-y-6 p-5 text-sm">
            {p.scannedAt && p.reportToken ? (
              <>
                <dl className="grid grid-cols-3 gap-4">
                  {[
                    ["Checks passed", p.checksPassed ?? "—"],
                    ["Scanned", timeAgo(p.scannedAt)],
                    ["Link expires", p.reportExpiresAt ? new Date(p.reportExpiresAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—"],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-[13px] text-ops-muted">{label}</dt>
                      <dd className={cn("mt-0.5 text-[17px] font-medium tabular-nums text-ops-ink", label === "Link expires" && expired(p) && "text-[#B42318]")}>
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
                {p.lines.length > 0 && (
                  <div>
                    <h4 className="mb-2 text-[13px] font-medium text-ops-muted">What the scan found (in the email)</h4>
                    <ul className="space-y-2 text-ops-ink/80">
                      {p.lines.map((line) => (
                        <li key={line} className="leading-relaxed">
                          {line}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            ) : (
              <p className="py-10 text-center text-ops-muted">
                {p.status === "scanning"
                  ? "The engine is reading the store the way an AI shopping assistant does."
                  : p.status === "failed"
                    ? "No report yet. Click Rescan to try again."
                    : p.status === "skipped"
                      ? "No report online."
                      : "Not scanned yet. Click Scan, or Scan next in the list to go down the sheet."}
              </p>
            )}
            {notes.length > 0 && (
              <div>
                <h4 className="mb-2 text-[13px] font-medium text-ops-muted">From the spreadsheet</h4>
                <dl className="space-y-2">
                  {notes.map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-[13px] text-ops-muted">{label}</dt>
                      <dd className="leading-relaxed text-ops-ink/80">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-ops-line bg-white">
          <header className="border-b border-ops-line px-5 py-3">
            <h3 className="text-[15px] font-medium text-ops-ink">{p.status === "sent" ? "Sent email" : "Outreach email"}</h3>
          </header>
          <div className="space-y-4 p-5">
            {p.status === "sent" && p.email ? (
              <div className="space-y-3 text-sm">
                <p className="text-[13px] text-ops-muted">
                  {p.saleshandyId
                    ? `Queued in Saleshandy ${timeAgo(p.sentAt)} for ${p.email.to}. Replies arrive in Saleshandy's Unified Inbox.`
                    : `Sent ${timeAgo(p.sentAt)} to ${p.email.to}`}
                  {p.outcome &&
                    ` ${OUTCOME[p.outcome].label} ${timeAgo(p.outcomeAt ?? null)}${p.outcome === "replied" ? "" : ": on the do-not-contact list, never emailed again"}.`}
                </p>
                {p.saleshandyId && p.reportUrl ? (
                  <StoreEmailPreview p={p} />
                ) : (
                  <>
                    <p className="font-medium text-ops-ink">{p.email.subject}</p>
                    <pre className="whitespace-pre-wrap font-sans text-ops-ink/80">{p.email.body}</pre>
                  </>
                )}
              </div>
            ) : p.status !== "ready" || !p.email ? (
              <p className="text-sm text-ops-muted">
                {p.status === "skipped" ? "This store was skipped." : "The email draft appears here once the store is scanned. You review and send it yourself."}
              </p>
            ) : p.sentAt ? (
              <div className="space-y-3 text-sm text-ops-ink/80">
                <p>
                  A send started {timeAgo(p.sentAt)} and didn&apos;t finish. Check whether {p.email.to} is in the Saleshandy sequence (or,
                  without Saleshandy, the mailbox&apos;s sent mail): if it went out, click Skip; if it didn&apos;t, allow sending again.
                </p>
                <Button variant="outline" disabled={busy !== null} onClick={() => action("unblock")}>
                  Allow sending again
                </Button>
              </div>
            ) : (
              <>
                {fromSite && (
                  <Notice tone="warning">
                    The sheet has no email for this store, so To is the address found on {p.domain}&apos;s own pages. Check it reaches the
                    owner before sending.
                  </Notice>
                )}
                <EmailForm
                  // Reset only when the saved draft changes, so unsaved edits survive the list's refreshes.
                  key={JSON.stringify(p.email)}
                  initial={p.email}
                  // As the site builder's: Saleshandy sends the HTML step, the plain text only goes out over SMTP.
                  htmlPreview={<StoreEmailPreview p={p} />}
                  previewUrl={p.reportUrl}
                  blockedReason={expired(p) ? "The report has expired. Click Rescan for a new one; the link stays the same." : null}
                  locked={false}
                  busy={busy}
                  onAction={action}
                  onDirtyChange={reportDirty}
                  testable
                />
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

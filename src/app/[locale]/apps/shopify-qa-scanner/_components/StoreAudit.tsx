"use client";

import Link from "next/link";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, CalendarCheck, Check, History, Loader, Mail, RefreshCw, X } from "lucide-react";
import { z } from "zod";
import type { DetailedCheck } from "@/lib/audit/details";
import { STORE_AUDIT_TOKEN_HEADER, type StoreAuditJobPublic } from "@/lib/store-audit/types";
import { MONITORLY_APP_STORE_URL } from "../../links";
import type { AuditCopy, AuditLocale } from "../copy";
import type { LandingCopy } from "../landing-copy";
import { workspaceCopy } from "../_workspace/copy";
import { baseCheck, findingDisplayId, hostOf, scanLabel, type AiState, type WsCheck, type WsReport } from "../_workspace/model";
import { Workspace } from "../_workspace/Workspace";
import { Landing } from "./Landing";
import { Scanning } from "./Scanning";
import styles from "./report.module.css";

type View = "idle" | "running" | "report" | "error";
type Session = { id: string; token: string; origin: string; savedAt: number };
type ApiError = { error?: string; code?: string; limit?: number; retryAt?: number };

/** Locked report: glide to the email field, then focus it without a second jump. */
function focusUnlock() {
  const field = document.getElementById("sqa-unlock-email");
  field?.scrollIntoView({ behavior: "smooth", block: "center" });
  field?.focus({ preventScroll: true });
}

/** Rate-limit errors say the limit and when to retry, in the visitor's own clock. */
function admissionMessage(data: ApiError, copy: AuditCopy, locale: AuditLocale): string {
  const template = data.code === "burst" ? copy.errors.burstAt : data.code === "daily" ? copy.errors.dailyAt : undefined;
  if (template && data.limit && data.retryAt) {
    const minutes = Math.max(1, Math.ceil((data.retryAt - Date.now()) / 60_000));
    const time = new Intl.DateTimeFormat(locale, data.code === "daily" ? { dateStyle: "medium", timeStyle: "short" } : { timeStyle: "short" }).format(data.retryAt);
    return template.replace("{limit}", String(data.limit)).replace("{minutes}", String(minutes)).replace("{time}", time);
  }
  return copy.errors[data.code ?? "generic"] ?? copy.errors.generic;
}

const MONITORLY_URL = `${MONITORLY_APP_STORE_URL}?utm_source=navegaid&utm_medium=sqa_report`;
const STORAGE_KEY = "navegaid:store-audit:last";
const POLL_MS = 2000;
const SESSION_DAYS = 30;

// localStorage is visitor-controlled: validate before trusting it.
const sessionSchema = z.object({
  id: z.uuid(),
  token: z.string().min(20).max(200),
  origin: z.string().max(300),
  savedAt: z.number(),
});

function readSession(): Session | null {
  try {
    const parsed = sessionSchema.safeParse(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null"));
    if (!parsed.success) return null;
    if (Date.now() - parsed.data.savedAt > SESSION_DAYS * 86_400_000) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function writeSession(session: Session | null) {
  try {
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage blocked: the audit still works, it just can't be reopened later.
  }
}

const isAbort = (reason: unknown) => reason instanceof DOMException && reason.name === "AbortError";
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** GTM conversion events (GTM-PWF4XPXS). Parameters never carry the store domain or an email. */
function track(event: string, params: Record<string, string | boolean> = {}) {
  window.dataLayer = window.dataLayer ?? [];
  window.dataLayer.push({ event, ...params });
}

/** Campaign tags: GTM loads after hydration, so they must outlive the URL clean-up below or the visit counts as direct. */
const CAMPAIGN_PARAM = /^(utm_[a-z]+|gclid|fbclid)$/;

/**
 * The address bar shows only the audit ID (?audit=…): a stable report URL for analytics and a
 * bookmark that reopens on the device holding the token. The token itself never stays in the URL,
 * where browser history, screen shares and GTM's history listener would pick it up.
 */
function showSessionUrl(session: Session | null) {
  const { pathname, search } = window.location;
  const params = new URLSearchParams([...new URLSearchParams(search)].filter(([key]) => CAMPAIGN_PARAM.test(key)));
  if (session) params.set("audit", session.id);
  const query = params.toString();
  window.history.replaceState(null, "", query ? `${pathname}?${query}` : pathname);
}

type BookPlacement = "score" | "next_steps";
type QuoteState = "idle" | "sending" | "sent" | "error";

function aiState(job: StoreAuditJobPublic): AiState {
  switch (job.observationsStatus) {
    case "queued":
    case "running":
      return { kind: "pending" };
    case "failed":
      return { kind: "failed", reason: job.observationsError ?? "" };
    case "complete":
      return { kind: "complete", findings: job.aiFindings ?? [] };
    default:
      return { kind: "idle" };
  }
}

/** Public job → workspace view model. Locked jobs carry counts only; nothing is hidden client-side. */
function toWorkspace(job: StoreAuditJobPublic, copy: AuditCopy): WsReport | null {
  const summary = job.summary;
  if (!summary || !job.finishedAt) return null;
  const unlocked = job.unlocked && Boolean(job.details);
  const rows: readonly (DetailedCheck | NonNullable<StoreAuditJobPublic["checks"]>[number])[] = unlocked ? job.details! : job.checks ?? [];
  const checks: WsCheck[] = rows.map((row) => {
    const detailed = "findings" in row ? row : null;
    return {
      ...baseCheck(copy, row),
      fix: detailed?.fix ?? null,
      findingsTotal: detailed?.findingsTotal ?? row.failed,
      lifecycle: null,
      findings: (detailed?.findings ?? []).map((finding) => ({
        key: finding.key,
        displayId: findingDisplayId(row.category, finding.key),
        docId: null,
        checkId: row.checkId,
        category: row.category,
        title: finding.title,
        detail: finding.detail,
        severity: finding.severity,
        evidence: finding.evidence,
        lifecycle: null,
        firstSeenAt: finding.evidence[0]?.observedAt ?? null,
        lastSeenAt: finding.evidence[0]?.observedAt ?? null,
        resolvedAt: null,
        dismissed: false,
        dismissalReason: null,
      })),
    };
  });
  const host = hostOf(job.origin);
  return {
    storeName: host,
    host,
    finishedAt: job.finishedAt,
    scanLabel: scanLabel(job.id, job.finishedAt),
    durationMs: null,
    targetLabel: copy.reportTarget,
    score: summary.score.value,
    scoreReason: summary.score.reason,
    severityCounts: summary.severityCounts,
    pagesInspected: summary.coverage.pagesInspected,
    brokenLinks: summary.publicCounts.brokenDestinations,
    missingDescriptions: summary.publicCounts.inspectedPagesMissingDescription,
    consoleErrors: summary.publicCounts.consoleErrorSignatures,
    checks,
    unlocked,
    compare: null,
    history: null,
    ai: unlocked ? aiState(job) : { kind: "locked" },
  };
}

export function StoreAudit({ locale, copy, landing }: { locale: AuditLocale; copy: AuditCopy; landing: LandingCopy }) {
  const [view, setView] = useState<View>("idle");
  const [domain, setDomain] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [saved, setSaved] = useState<Session | null>(null);
  const [job, setJob] = useState<StoreAuditJobPublic | null>(null);
  const [errorCode, setErrorCode] = useState("generic");
  const [deliveredTo, setDeliveredTo] = useState("");
  const [unlockNudge, setUnlockNudge] = useState(false);
  const [aiError, setAiError] = useState("");
  // Tied to the audit it was sent for, so a new or reopened audit starts with a fresh button.
  const [quote, setQuote] = useState<{ id: string; state: QuoteState } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  // Completion is counted once, for scans started on this page (not reopened links).
  const startedRef = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const ws = workspaceCopy[locale];

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;
    return () => controller.abort();
  }, []);

  const fail = useCallback((code: string) => {
    setErrorCode(code);
    setView("error");
  }, []);

  const readJob = useCallback(async (current: Session, signal?: AbortSignal) => {
    const response = await fetch(`/api/store-audit/jobs/${current.id}`, { headers: { [STORE_AUDIT_TOKEN_HEADER]: current.token }, signal });
    const data = (await response.json().catch(() => ({}))) as StoreAuditJobPublic & ApiError;
    return { response, data };
  }, []);

  /** Poll until the crawl settles. One loop at a time; aborted on unmount. Polls also resume stalled work server-side. */
  const follow = useCallback(async (current: Session) => {
    const signal = abortRef.current?.signal;
    try {
      for (;;) {
        const { response, data } = await readJob(current, signal);
        if (response.status === 404) {
          writeSession(null);
          setSaved(null);
          showSessionUrl(null);
          return fail("expired");
        }
        if (!response.ok || !data.status) return fail("generic");
        setJob(data);
        if (data.origin && data.origin !== current.origin) {
          const updated = { ...current, origin: data.origin };
          writeSession(updated);
          setSession(updated);
        }
        if (data.status === "complete") {
          if (startedRef.current === current.id) {
            startedRef.current = null;
            track("sqa_audit_completed", { score_state: data.summary?.score.eligible ? "scored" : "incomplete" });
          }
          return setView("report");
        }
        if (data.status === "failed") return fail("failed");
        setView("running");
        await wait(POLL_MS);
      }
    } catch (reason) {
      if (!isAbort(reason)) fail("generic");
    }
  }, [fail, readJob]);

  // Entry points: an emailed link (?audit=…#token=…) opens directly, and so does a bookmarked ?audit=…
  // on the device that holds its token; otherwise the last audit on this device is offered.
  // Kept in a ref so a StrictMode re-run finds the same link after the URL is cleaned.
  const linkRef = useRef<Session | null>(null);
  useEffect(() => {
    if (!linkRef.current) {
      const id = new URLSearchParams(window.location.search).get("audit");
      const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
      if (id && token) {
        const parsed = sessionSchema.safeParse({ id, token, origin: "", savedAt: Date.now() });
        if (parsed.success) {
          linkRef.current = parsed.data;
          writeSession(parsed.data);
        }
      } else if (id) {
        const stored = readSession();
        if (stored?.id === id) linkRef.current = stored;
      }
      if (id) showSessionUrl(linkRef.current);
    }
    if (linkRef.current) {
      setSession(linkRef.current);
      setView("running");
      void follow(linkRef.current);
      return;
    }
    setSaved(readSession());
  }, [follow]);

  const start = async (event?: FormEvent, value = domain) => {
    event?.preventDefault();
    if (submitting) return;
    // Validate in place rather than disabling the button: a disabled primary action explains nothing.
    if (value.trim().length < 3) {
      setFormError(copy.errors.invalid);
      inputRef.current?.focus();
      return;
    }
    setSubmitting(true);
    setFormError("");
    try {
      const response = await fetch("/api/store-audit/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: value, locale }),
        signal: abortRef.current?.signal,
      });
      const data = (await response.json().catch(() => ({}))) as StoreAuditJobPublic & ApiError & { token?: string };
      if (!response.ok || !data.token) {
        // Admission problems are fixable in place: keep the visitor on the form.
        setFormError(admissionMessage(data, copy, locale));
        inputRef.current?.focus();
        return;
      }
      const current = { id: data.id, token: data.token, origin: data.origin, savedAt: Date.now() };
      writeSession(current);
      setSession(current);
      setSaved(null);
      setJob(data);
      setDeliveredTo("");
      setUnlockNudge(false);
      setAiError("");
      track("sqa_audit_started", { cached: data.status === "complete" });
      if (data.status === "complete") {
        track("sqa_audit_completed", { score_state: data.summary?.score.eligible ? "scored" : "incomplete" });
        setView("report");
      } else {
        startedRef.current = current.id;
        setView("running");
        void follow(current);
      }
    } catch (reason) {
      if (!isAbort(reason)) setFormError(copy.errors.generic);
    } finally {
      setSubmitting(false);
    }
  };

  // The scanner form in a blog post lands here with ?store=…: run that audit straight away.
  // An ?audit= link wins. Kept in a ref so a StrictMode re-run still finds it after the URL is cleaned.
  const storeRef = useRef<string | null>(null);
  const startFromLink = useEffectEvent((store: string) => {
    setDomain(store);
    void start(undefined, store);
  });
  useEffect(() => {
    storeRef.current ??= new URLSearchParams(window.location.search).get("store");
    if (!storeRef.current || linkRef.current) return;
    showSessionUrl(null);
    startFromLink(storeRef.current);
  }, []);

  const reset = () => {
    setView("idle");
    setJob(null);
    setSession(null);
    showSessionUrl(null);
    setDeliveredTo("");
    setUnlockNudge(false);
    setAiError("");
    setFormError("");
    setSaved(readSession());
  };

  const reopen = () => {
    if (!saved) return;
    setSession(saved);
    setView("running");
    void follow(saved);
  };

  // Optional AI review: separate job, polled until it settles.
  const requestAi = async () => {
    if (!session) return;
    setAiError("");
    try {
      const response = await fetch(`/api/store-audit/jobs/${session.id}/observations`, {
        method: "POST",
        headers: { [STORE_AUDIT_TOKEN_HEADER]: session.token },
      });
      const data = (await response.json().catch(() => ({}))) as StoreAuditJobPublic & ApiError;
      if (!response.ok || !data.status) throw new Error(data.error ?? copy.errors.generic);
      setJob(data);
    } catch (reason) {
      setAiError(reason instanceof Error ? reason.message : copy.errors.generic);
    }
  };

  const reviewPending = job?.observationsStatus === "queued" || job?.observationsStatus === "running";
  useEffect(() => {
    if (!reviewPending || !session) return;
    const controller = new AbortController();
    const timer = window.setInterval(async () => {
      try {
        const { response, data } = await readJob(session, controller.signal);
        if (response.ok && data.status) return setJob(data);
        // Expired or removed: stop polling instead of retrying a 404 forever.
        if (response.status >= 400 && response.status < 500) {
          window.clearInterval(timer);
          setJob((current) => current && { ...current, observationsStatus: "failed", observationsError: data.error ?? copy.errors.generic });
        }
      } catch (reason) {
        if (!isAbort(reason)) setAiError(copy.errors.generic);
      }
    }, POLL_MS * 2);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [reviewPending, session, readJob, copy.errors.generic]);

  useEffect(() => {
    if (view !== "idle") window.scrollTo({ top: 0, behavior: "smooth" });
  }, [view]);

  useEffect(() => {
    if (session && (view === "running" || view === "report")) showSessionUrl(session);
  }, [session, view]);

  const report = useMemo(() => (job && view === "report" ? toWorkspace(job, copy) : null), [job, view, copy]);
  const host = hostOf(job?.origin || session?.origin || domain.trim());

  if (view === "running") {
    return <Scanning copy={landing} stage={job?.stage ?? "queued"} pagesInspected={job?.pagesInspected ?? 0} pageBudget={job?.pageBudget ?? 40} host={host} />;
  }

  if (view === "error") {
    return (
      <main className={styles.errorPage} role="alert">
        <h1>{copy.errorTitle}</h1>
        <p>{copy.errors[errorCode] ?? copy.errors.generic}</p>
        <button type="button" className={styles.retry} onClick={reset}>
          <RefreshCw aria-hidden="true" />
          {copy.retry}
        </button>
      </main>
    );
  }

  if (view === "report" && report && session) {
    const exportReport = () => {
      // The server renders the printable report; the token rides in the fragment, never in a query or Referer.
      window.open(`/${locale}/apps/shopify-qa-scanner/reports/${encodeURIComponent(session.id)}#token=${encodeURIComponent(session.token)}`, "_blank", "noopener");
    };
    // Domain and scan ID ride in the fragment: the booking page shows them, analytics never receives them.
    const bookHref = `/${locale}/booking?source=sqa-report#${new URLSearchParams({ store: report.host, scan: report.scanLabel })}`;
    const quoteState = quote?.id === session.id ? quote.state : "idle";
    // The unlock email is the address the quote goes to, so a locked report sends the visitor to the gate first.
    const requestQuote = async (placement: BookPlacement) => {
      track("sqa_quote_request", { placement, unlocked: report.unlocked });
      if (!report.unlocked) {
        focusUnlock();
        return;
      }
      if (quoteState === "sending" || quoteState === "sent") return;
      const { id, token } = session;
      setQuote({ id, state: "sending" });
      const response = await fetch(`/api/store-audit/jobs/${id}/quote`, {
        method: "POST",
        headers: { [STORE_AUDIT_TOKEN_HEADER]: token },
      }).catch(() => null);
      setQuote({ id, state: response?.ok ? "sent" : "error" });
    };
    const book = (placement: BookPlacement) => (
      <BookReview
        copy={copy}
        href={bookHref}
        proofHref={`/${locale}/case-studies/diagnostic-tools-store-seo`}
        inline={placement === "next_steps"}
        onClick={() => track("sqa_book_call_click", { placement })}
        quote={quoteState}
        quoteEmail={deliveredTo}
        onQuote={() => void requestQuote(placement)}
      />
    );
    return (
      <main className={styles.reportPage}>
        <div className={styles.reportInner}>
          {job?.cacheAgeSeconds !== undefined && (
            <p className={styles.cached}>{copy.cachedNote.replace("{age}", formatAge(job.cacheAgeSeconds, locale))}</p>
          )}
          {job?.summary?.platform === "other" && <p className={styles.platformNote}>{copy.notShopifyNote}</p>}
          {deliveredTo && (
            <p className={styles.sent} role="status"><Check aria-hidden="true" />{copy.sentTo.replace("{email}", deliveredTo)}</p>
          )}
          <Workspace
            report={report}
            copy={ws}
            locale={locale}
            onRunScan={reset}
            onExport={report.unlocked ? exportReport : () => {
              setUnlockNudge(true);
              focusUnlock();
            }}
            onRequestAi={requestAi}
            aiError={aiError}
            nextStepsAction={book("next_steps")}
            trendSlot={
              <>
                {!report.unlocked && book("score")}
                <article className={styles.monitor}>
                  <History aria-hidden="true" />
                  <div>
                    <h2>{copy.monitorTitle}</h2>
                    <p>{copy.monitorBody}</p>
                  </div>
                  <div className={styles.monitorActions}>
                    <a
                      href={MONITORLY_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.monitorLink}
                      onClick={() => track("sqa_monitorly_click", { unlocked: report.unlocked })}
                    >
                      {copy.monitorCta}
                      <ArrowUpRight aria-hidden="true" />
                    </a>
                    <button type="button" className={styles.monitorButton} onClick={reset}>{copy.another}</button>
                  </div>
                </article>
              </>
            }
            lockedOverlay={
              <UnlockGate
                copy={copy}
                nudge={unlockNudge}
                landing={landing}
                locale={locale}
                session={session}
                onUnlocked={(next, email, marketing) => {
                  setJob(next);
                  setDeliveredTo(email);
                  track("sqa_report_unlocked", { marketing_opt_in: marketing });
                }}
              />
            }
            links={{ support: `/${locale}/contact`, privacy: `/${locale}/privacy`, methodology: `/${locale}/apps/shopify-qa-scanner#sqa-catalogue` }}
            problemsFirst
          />
        </div>
      </main>
    );
  }

  return (
    <Landing
      copy={landing}
      locale={locale}
      domain={domain}
      onDomainChange={(value) => {
        setDomain(value);
        if (formError) setFormError("");
      }}
      onSubmit={start}
      submitting={submitting}
      formError={formError}
      inputRef={inputRef}
      resume={saved ? {
        host: hostOf(saved.origin) || "…",
        onOpen: reopen,
        onForget: () => {
          writeSession(null);
          setSaved(null);
        },
      } : null}
    />
  );
}

function formatAge(seconds: number, locale: AuditLocale) {
  const hours = Math.floor(seconds / 3600);
  const [value, unit] = hours >= 1 ? [hours, "hour"] : [Math.max(1, Math.round(seconds / 60)), "minute"];
  return new Intl.NumberFormat(locale, { style: "unit", unit, unitDisplay: "long" }).format(value);
}

function BookReview({ copy, href, proofHref, inline, onClick, quote, quoteEmail, onQuote }: {
  copy: AuditCopy;
  href: string;
  proofHref: string;
  inline: boolean;
  onClick: () => void;
  quote: QuoteState;
  /** Empty when the report was unlocked on an earlier visit. */
  quoteEmail: string;
  onQuote: () => void;
}) {
  const Heading = inline ? "h3" : "h2";
  return (
    <div className={inline ? styles.bookInline : styles.book}>
      <div>
        <Heading>{copy.bookTitle}</Heading>
        <p>{copy.bookBody}</p>
        <p className={styles.bookProof}><Link href={proofHref}>{copy.bookProof}</Link></p>
      </div>
      <div className={styles.bookActions}>
        {quote === "sent" ? (
          <p className={styles.quoteSent} role="status">
            <Check aria-hidden="true" />
            {copy.quoteSent.replace("{email}", quoteEmail || copy.quoteYourEmail)}
          </p>
        ) : (
          <button type="button" className={styles.bookLink} disabled={quote === "sending"} onClick={onQuote}>
            {quote === "sending" ? <Loader className={styles.spin} aria-hidden="true" /> : <Mail aria-hidden="true" />}
            {copy.quoteCta}
          </button>
        )}
        {quote === "error" && <p className={styles.quoteError} role="alert">{copy.errors.generic}</p>}
        {/* Client-side navigation: a full page load cut off sqa_book_call_click in GTM Preview (2026-10-30). */}
        <Link href={href} className={styles.bookCall} onClick={onClick}>
          <CalendarCheck aria-hidden="true" />
          {copy.bookCta}
        </Link>
      </div>
    </div>
  );
}

function UnlockGate({ copy, landing, locale, session, nudge, onUnlocked }: {
  copy: AuditCopy;
  /** Export was clicked while locked: say why the page jumped here. */
  nudge: boolean;
  landing: LandingCopy;
  locale: AuditLocale;
  session: Session;
  onUnlocked: (job: StoreAuditJobPublic, email: string, marketing: boolean) => void;
}) {
  const [email, setEmail] = useState("");
  const [marketing, setMarketing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const emailRef = useRef<HTMLInputElement>(null);

  const submit = async () => {
    if (busy || !emailRef.current?.reportValidity()) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/store-audit/jobs/${session.id}/unlock`, {
        method: "POST",
        headers: { "Content-Type": "application/json", [STORE_AUDIT_TOKEN_HEADER]: session.token },
        // Submitting the form is the request to receive the report (stated in the privacy note below).
        body: JSON.stringify({ email, deliveryConsent: true, marketingConsent: marketing }),
      });
      const data = (await response.json().catch(() => ({}))) as StoreAuditJobPublic & ApiError;
      if (!response.ok || !data.status) throw new Error(data.error ?? copy.errors.generic);
      onUnlocked(data, email.trim(), marketing);
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : copy.errors.generic);
      setBusy(false);
    }
  };

  // Deliberately not a <form>: GTM's form listeners (gtm.formInteract / gtm.formSubmit) attach the
  // form element, typed email included, to dataLayer, and React shares GTM's document listener,
  // so stopPropagation cannot keep them out. Validation and Enter-to-send stay native.
  return (
    <div className={styles.gate} role="form" aria-labelledby="sqa-gate-title">
      <span className={styles.gateBadge}>{landing.unlock.badge}</span>
      <h2 id="sqa-gate-title">{landing.unlock.title}</h2>
      <p>{landing.unlock.description}</p>
      <ul className={styles.gateList}>
        {copy.gateList.map((line) => <li key={line}><Check aria-hidden="true" />{line}</li>)}
      </ul>
      {/* Tied to the field (aria-describedby): focus lands there in the same click, so a live region would go unheard. */}
      {nudge && <p id="sqa-unlock-nudge" className={styles.gateNudge}>{copy.unlockToExport}</p>}
      <label className={styles.srOnly} htmlFor="sqa-unlock-email">{copy.email}</label>
      <div className={styles.gateField}>
        <Mail aria-hidden="true" />
        <input
          ref={emailRef}
          id="sqa-unlock-email"
          aria-describedby={nudge ? "sqa-unlock-nudge" : undefined}
          type="email"
          required
          maxLength={254}
          autoComplete="email"
          enterKeyHint="send"
          placeholder={landing.unlock.placeholder}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            void submit();
          }}
        />
        <button type="button" disabled={busy} onClick={() => void submit()}>
          {busy && <Loader className={styles.spin} aria-hidden="true" />}
          {busy ? copy.unlocking : landing.unlock.cta}
        </button>
      </div>
      <label className={styles.consent}>
        <input type="checkbox" checked={marketing} onChange={(event) => setMarketing(event.target.checked)} />
        <span><em className={styles.optional}>{copy.optional}</em> {copy.marketingConsent}</span>
      </label>
      {message && <p className={styles.gateError} role="alert"><X aria-hidden="true" />{message}</p>}
      <small className={styles.privacy}>
        {copy.privacy} <a href={`/${locale}/privacy`}>{copy.privacyLink}</a>
      </small>
    </div>
  );
}

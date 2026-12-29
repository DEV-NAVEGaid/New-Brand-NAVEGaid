"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Clock,
  FileCheck2,
  FileSpreadsheet,
  FileWarning,
  Loader,
  Lock,
  RefreshCw,
  RotateCcw,
  Upload,
  XCircle,
} from "lucide-react";
import DitherGlyph from "@/components/ui/DitherGlyph";
import DitherOrbit from "./DitherOrbit";
import { z } from "zod";
import { useGSAP } from "@gsap/react";
import { gsap, ScrollTrigger } from "@/lib/utils/animation";
import {
  ANONYMOUS_SAMPLE_PRODUCTS,
  CSV_SIZE_LIMIT,
  CSV_SIZE_LIMIT_MB,
  EMAIL_UNLOCK_MAX_PRODUCTS,
  OPTIMIZER_NOTES,
  type OptimizerJobPublic,
  type OptimizerNote,
  type OptimizerProductResult,
} from "@/lib/product-optimizer/types";
import { type OptimizerCopy, type OptimizerFeature, type OptimizerLocale } from "../copy";
import { enter } from "@/lib/utils/enter";
import { FAQAccordion } from "@/components/shared/FAQAccordion";
import styles from "./ProductOptimizer.module.css";

type View = "idle" | "overLimit" | "processing" | "results" | "error";
type Phase = "uploading" | "parsing" | "optimizing" | "done";
type Session = { id: string; token: string };
type Notice = "daily" | "burst" | "size" | "invalid" | null;
type ApiError = { error?: string; code?: string };
type OverLimit = { file: File; count: number };
type Quota = { runsLeft: number; runsPerDay: number };
type StoredRun = Session & { file: string; savedAt: number; email?: string };

// Jobs live 24h server-side (see the cleanup cron); the browser keeps a
// pointer so a reload or a closed tab doesn't lose a finished run.
const RUN_STORAGE_KEY = "navegaid:product-optimizer:last";
// Runs saved before notes became codes hold English text; those are skipped.
const isOptimizerNote = (note: string): note is OptimizerNote =>
  (OPTIMIZER_NOTES as readonly string[]).includes(note);
const RUN_TTL_MS = 24 * 60 * 60 * 1000;
// Visitor-controlled storage: validated before use.
const storedRunSchema = z.object({
  id: z.uuid(),
  token: z.string().min(20).max(200),
  file: z.string().max(200),
  savedAt: z.number(),
  email: z.string().max(254).optional(),
});

function readRun(): StoredRun | null {
  try {
    const parsed = storedRunSchema.safeParse(JSON.parse(localStorage.getItem(RUN_STORAGE_KEY) ?? "null"));
    return parsed.success && Date.now() - parsed.data.savedAt < RUN_TTL_MS ? parsed.data : null;
  } catch {
    return null;
  }
}

function writeRun(run: StoredRun | null) {
  try {
    if (run) localStorage.setItem(RUN_STORAGE_KEY, JSON.stringify(run));
    else localStorage.removeItem(RUN_STORAGE_KEY);
  } catch {
    // Storage blocked: the run still works, it just can't be reopened later.
  }
}

// "failed" is deliberately absent: a failed job resumes on the next tick, and
// a batch that still fails surfaces through the tick's error response.
const TERMINAL_STATUSES = new Set<OptimizerJobPublic["status"]>([
  "complete",
  "email_unlock_required",
]);

const FIELD_KEYS = ["title", "descriptionHtml", "seoTitle", "seoDescription"] as const;

// Lease polls wait this long before asking the API again, so a tick never
// spins while another worker (the post-unlock batch) owns the job.
const BUSY_RETRY_MS = 5000;
// Gateway failures without progress in between before the run counts as dead.
const MAX_GATEWAY_FAILURES = 5;

// Platform errors (Vercel 413, gateway timeouts) arrive as plain text/HTML;
// an empty body lets callers fall back to their own message.
function readJson<T>(response: Response): Promise<T & ApiError> {
  return response.json().catch(() => ({})) as Promise<T & ApiError>;
}

function authHeaders(token: string) {
  return { "x-optimizer-token": token };
}

function fill(template: string, vars: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ""));
}

function isAbort(reason: unknown): boolean {
  return reason instanceof DOMException && reason.name === "AbortError";
}

// `**x**` runs in copy render bold; odd split indexes are the marked runs.
function rich(text: string) {
  return text.split(/\*\*(.+?)\*\*/g).map((part, index) => (index % 2 ? <b key={index}>{part}</b> : part));
}

function plain(value: string) {
  return value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() || "—";
}

function localeNumber(value: number, locale: OptimizerLocale) {
  return new Intl.NumberFormat(locale).format(value);
}

// Supplier CSV → auto-clean → import-ready, as dither dot glyphs: top to bottom
// along the desktop orbit, left to right in the cluster. The raw export reads
// muted grey, the clean file glows.
const ORBIT_STEPS = [
  { icon: FileSpreadsheet, tone: "light", strokeWidth: 1.75 },
  { icon: RefreshCw, tone: "mint", strokeWidth: 2.25 },
  { icon: FileCheck2, tone: "mint", strokeWidth: 1.75, active: true },
] as const;
// DPO, this optimizer as a Shopify app, on the Shopify App Store.
const APP_STORE_URL = "https://apps.shopify.com/dropshipping-product-optimizer";

// Free runs reset at midnight UTC (see rateLimit.ts), shown as "5h 12m".
function untilUtcMidnight() {
  const now = new Date();
  const minutes = Math.ceil(
    (Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1) - now.getTime()) / 60000,
  );
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

function formatClock(seconds: number) {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const remainder = total % 60;
  return `${minutes}:${remainder.toString().padStart(2, "0")}`;
}

function saveDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function ProductOptimizer({
  locale,
  copy,
}: {
  locale: OptimizerLocale;
  copy: OptimizerCopy;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const lastFileRef = useRef<File | null>(null);
  const [view, setView] = useState<View>("idle");
  const [phase, setPhase] = useState<Phase>("uploading");
  const [dragging, setDragging] = useState(false);
  const [roundPrices, setRoundPrices] = useState(false);
  const [error, setError] = useState("");
  const [limitNotice, setLimitNotice] = useState<Notice>(null);
  const [overLimit, setOverLimit] = useState<OverLimit | null>(null);
  const [deliveredTo, setDeliveredTo] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [job, setJob] = useState<OptimizerJobPublic | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [startedAt, setStartedAt] = useState<number>(0);
  const [now, setNow] = useState<number>(() => Date.now());
  const [tickSamples, setTickSamples] = useState<{ ms: number; rows: number }[]>([]);
  const [savedRun, setSavedRun] = useState<StoredRun | null>(null);
  const [downloaded, setDownloaded] = useState(false);

  // Read after mount: localStorage does not exist during the server render.
  useEffect(() => setSavedRun(readRun()), []);

  // Aborted on unmount so an in-flight tick loop stops fetching after navigation.
  // Dev Strict Mode and Fast Refresh unmount too, so an abort is never an error.
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;
    return () => controller.abort();
  }, []);

  const fail = useCallback(
    (reason: unknown) => {
      if (isAbort(reason) || abortRef.current?.signal.aborted) return;
      setError(reason instanceof Error ? reason.message : copy.error);
      setView("error");
    },
    [copy.error],
  );

  useEffect(() => {
    if (view !== "processing") return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [view]);

  const [quota, setQuota] = useState<Quota | null>(null);
  // Best effort: the strip simply hides when the count is unavailable.
  const loadQuota = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch("/api/product-optimizer/quota", { signal: signal ?? abortRef.current?.signal });
      const data = (await response.json()) as Partial<Quota>;
      if (response.ok && Number.isInteger(data.runsLeft) && Number.isInteger(data.runsPerDay)) {
        setQuota({ runsLeft: data.runsLeft as number, runsPerDay: data.runsPerDay as number });
      }
    } catch (reason) {
      if (!isAbort(reason)) setQuota(null);
    }
  }, []);
  // Own controller: the shared one is replaced on the Strict Mode remount.
  useEffect(() => {
    const controller = new AbortController();
    void loadQuota(controller.signal);
    return () => controller.abort();
  }, [loadQuota]);

  const loadJob = useCallback(
    async (current: Session) => {
      const response = await fetch(`/api/product-optimizer/jobs/${current.id}`, {
        headers: authHeaders(current.token),
        signal: abortRef.current?.signal,
      });
      const data = await readJson<OptimizerJobPublic>(response);
      if (!response.ok || !data.status) throw new Error(data.error ?? copy.error);
      setJob(data);
      return data;
    },
    [copy.error],
  );

  const runTicks = useCallback(
    async (current: Session) => {
      let data = await loadJob(current);
      let gatewayFailures = 0;
      while (!TERMINAL_STATUSES.has(data.status)) {
        setPhase("optimizing");
        const prevProcessed = data.processedProducts;
        const tickStart = Date.now();
        const tickResponse = await fetch(`/api/product-optimizer/jobs/${current.id}/tick`, {
          method: "POST",
          headers: authHeaders(current.token),
          signal: abortRef.current?.signal,
        }).catch((reason: unknown) => {
          if (isAbort(reason)) throw reason;
          return null;
        });
        const tick: ApiError = tickResponse ? await readJson<object>(tickResponse) : {};
        const busy = tickResponse?.status === 409 && tick.code === "busy";
        // Our route always answers in JSON with an `error`. A dropped connection
        // or a plain-text 502 came from the gateway, which can give up on a long
        // batch that keeps running and holding the lease: wait it out like busy.
        const gatewayFailed = !tickResponse?.ok && !busy && !tick.error;
        if (gatewayFailed) gatewayFailures += 1;
        if (gatewayFailures > MAX_GATEWAY_FAILURES) throw new Error(copy.error);
        if (busy || gatewayFailed) {
          const { promise, resolve } = Promise.withResolvers<void>();
          setTimeout(resolve, BUSY_RETRY_MS);
          await promise;
          data = await loadJob(current);
          // Only progress proves the batch behind a gateway failure is alive; "busy"
          // alone may be the lease of a run that died, and would retry forever.
          if (data.processedProducts > prevProcessed) gatewayFailures = 0;
          continue;
        }
        if (!tickResponse?.ok) throw new Error(tick.error ?? copy.error);
        gatewayFailures = 0;
        const tickMs = Date.now() - tickStart;
        data = await loadJob(current);
        const rows = data.processedProducts - prevProcessed;
        if (rows > 0) setTickSamples((samples) => [...samples.slice(-7), { ms: tickMs, rows }]);
      }
      setPhase("done");
    },
    [copy.error, loadJob],
  );

  const upload = useCallback(
    async (file: File, catalogProducts?: number) => {
      // Pre-flight in the browser: files the API is guaranteed to reject never
      // leave the device, and the visitor gets a specific next step.
      const reject = (notice: Notice, message: string) => {
        lastFileRef.current = null;
        setSession(null);
        setJob(null);
        setLimitNotice(notice);
        setError(message);
        setView("error");
      };
      const tooLarge = fill(copy.fileTooLarge, { mb: CSV_SIZE_LIMIT_MB, size: (file.size / 1048576).toFixed(1) });

      if (!file.name.toLowerCase().endsWith(".csv")) return reject("invalid", copy.invalidFile);
      // Counted before the size check: an oversized export of a big catalog
      // belongs in the over-limit panel, whose trimmed run usually fits.
      let productCount: number;
      try {
        const text = await file.text();
        // 0 bytes, or only a BOM and blank lines: say empty, not "not an export".
        if (!text.trim()) return reject("invalid", copy.emptyFile);
        const { parseShopifyCsv } = await import("@/lib/csv/shopifyCsv");
        productCount = parseShopifyCsv(text).products.length;
      } catch {
        // The parser explains in English ("not a Shopify product export"); this page's copy says the same.
        return reject("invalid", copy.invalidFile);
      }
      // A header with no product rows is just as empty.
      if (productCount === 0) return reject("invalid", copy.emptyFile);
      if (productCount > EMAIL_UNLOCK_MAX_PRODUCTS) {
        lastFileRef.current = null;
        setSession(null);
        setJob(null);
        setError("");
        setLimitNotice(null);
        setOverLimit({ file, count: productCount });
        setView("overLimit");
        return;
      }
      if (file.size > CSV_SIZE_LIMIT) return reject("size", tooLarge);

      lastFileRef.current = file;
      setOverLimit(null);
      setError("");
      setLimitNotice(null);
      setView("processing");
      setPhase("uploading");
      setStartedAt(Date.now());
      setTickSamples([]);
      setJob(null);
      setSession(null);
      setDeliveredTo("");
      setDownloaded(false);
      setModalOpen(false);
      try {
        const form = new FormData();
        form.set("file", file);
        form.set("locale", locale);
        form.set("roundPrices", String(roundPrices));
        if (catalogProducts) form.set("catalogProducts", String(catalogProducts));
        const createdResponse = await fetch("/api/product-optimizer/jobs", {
          method: "POST",
          body: form,
          signal: abortRef.current?.signal,
        });
        const created = await readJson<OptimizerJobPublic & { token: string }>(createdResponse);
        if (!createdResponse.ok) {
          if (createdResponse.status === 429) {
            void loadQuota();
            setLimitNotice(created.code === "burst" ? "burst" : "daily");
          } else if (createdResponse.status === 413) {
            setLimitNotice("size");
            setError(tooLarge);
          } else {
            // A 400 is a file the route cannot use; anything else is ours and worth a retry.
            // The route answers in English, so the visitor gets this page's copy instead.
            const invalid = createdResponse.status === 400;
            setLimitNotice(invalid ? "invalid" : null);
            setError(invalid ? copy.invalidFile : copy.error);
          }
          setView("error");
          return;
        }
        const current = { id: created.id, token: created.token };
        setSession(current);
        writeRun({ ...current, file: file.name, savedAt: Date.now() });
        setSavedRun(null);
        void loadQuota();
        setJob(created);

        setPhase("parsing");
        await runTicks(current);
        setView("results");
      } catch (reason) {
        fail(reason);
      }
    },
    [copy, fail, loadQuota, locale, roundPrices, runTicks],
  );

  // Over-limit "try it" path: the first N products become a regular upload,
  // so the free sample and email unlock apply unchanged.
  const optimizeFirst = useCallback(async () => {
    if (!overLimit) return;
    try {
      const { parseShopifyCsv, sliceShopifyCsv } = await import("@/lib/csv/shopifyCsv");
      const trimmed = sliceShopifyCsv(parseShopifyCsv(await overLimit.file.text()), EMAIL_UNLOCK_MAX_PRODUCTS);
      await upload(new File([trimmed], overLimit.file.name, { type: "text/csv" }), overLimit.count);
    } catch (reason) {
      fail(reason);
    }
  }, [fail, overLimit, upload]);

  const resumeAfterUnlock = useCallback(() => {
    if (!session) return;
    setModalOpen(false);
    setError("");
    setView("processing");
    setPhase("parsing");
    void runTicks(session)
      .then(() => setView("results"))
      .catch(fail);
  }, [fail, runTicks, session]);

  const retry = useCallback(() => {
    if (!session) {
      const file = lastFileRef.current;
      if (file) void upload(file);
      else inputRef.current?.click();
      return;
    }
    setError("");
    setLimitNotice(null);
    setView("processing");
    setPhase("parsing");
    void runTicks(session)
      .then(() => setView("results"))
      .catch(fail);
  }, [fail, runTicks, session, upload]);

  const download = useCallback(async () => {
    if (!session) return;

    try {
      const response = await fetch(`/api/product-optimizer/jobs/${session.id}/download`, {
        headers: authHeaders(session.token),
        signal: abortRef.current?.signal,
      });
      if (!response.ok) throw new Error((await readJson<object>(response)).error ?? copy.error);
      const disposition = response.headers.get("content-disposition") ?? "";
      const filename = disposition.match(/filename="([^"]+)"/)?.[1] ?? "products-cleaned.csv";
      saveDownload(await response.blob(), filename);
      setDownloaded(true);
    } catch (reason) {
      fail(reason);
    }
  }, [copy.error, fail, session]);

  useEffect(() => {
    const target =
      view === "processing"
        ? "optimizer-processing"
        : view === "error"
          ? "optimizer-error"
          : view === "overLimit"
            ? "optimizer-over-limit"
            : null;
    if (target) document.getElementById(target)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [view]);

  const onDrop = (event: React.DragEvent) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) void upload(file);
  };

  const reset = () => {
    setView("idle");
    setError("");
    setLimitNotice(null);
    setOverLimit(null);
    setDeliveredTo("");
    setSession(null);
    setJob(null);
    setDownloaded(false);
    lastFileRef.current = null;
    setSavedRun(readRun());
  };

  // Reopen the last run from this device. A job past its 24h is gone
  // server-side, so a failed load forgets the pointer.
  const resumeSaved = () => {
    const run = savedRun;
    if (!run) return;
    const current = { id: run.id, token: run.token };
    setSavedRun(null);
    setSession(current);
    setDeliveredTo(run.email ?? "");
    setError("");
    setLimitNotice(null);
    setView("processing");
    setPhase("parsing");
    setStartedAt(Date.now());
    setTickSamples([]);
    void runTicks(current)
      .then(() => setView("results"))
      .catch((reason) => {
        writeRun(null);
        fail(reason);
      });
  };

  const isLanding = view === "idle" || view === "overLimit";
  const isStatus = view === "processing" || view === "error";

  return (
    <main className={styles.page}>
      <section
        className={`${styles.hero} ${
          isLanding ? styles.heroLanding : isStatus ? styles.heroStatus : styles.heroResults
        }`}
      >
        <div className={styles.decorClip} aria-hidden="true">
          {/* The rings as a dither dot field; on the desktop landing it also draws the arc
              and pulse that the three step nodes below sit on (r 351, centred just past the
              hero's right edge). */}
          <DitherOrbit className={styles.decor} compact={!isLanding} orbit={isLanding} />
          <span className={styles.orbit}>
            {ORBIT_STEPS.map((step, index) => (
              <span className={`${styles.orbitNode} ${styles[`orbitNode${index}`]}`} key={index}>
                <span className={styles.orbitDot}>
                  <DitherGlyph {...step} cells={index === 1 ? 20 : 24} className={styles.orbitGlyph} />
                </span>
              </span>
            ))}
          </span>
        </div>

        <div className={styles.heroInner}>
          <div className={styles.heroCopy}>
            <p className={`enter-up ${styles.brand}`} style={enter(0)}>
              <Image className={styles.brandLogo} src="/logos/shopify-partner-web-development-logo.svg" alt="" width={18} height={20} unoptimized loading="eager" />
              {copy.eyebrow}
            </p>
            <h1 className={`enter-up ${styles.title}`} style={enter(90)}>{copy.title}</h1>
            <p className={`enter-up ${styles.sub}`} style={enter(180)}>
              {copy.subtitle} <strong>{copy.browserHighlight}</strong>
            </p>
            <p className={`enter-up ${styles.subLanding}`} style={enter(180)}>
              {fill(copy.subtitleLanding, { sample: localeNumber(ANONYMOUS_SAMPLE_PRODUCTS, locale) })}
              <br />
              <strong>{copy.browserHighlightLanding}</strong>
            </p>
            <div className={`enter-up ${styles.cluster}`} style={enter(270)} aria-hidden="true">
              {ORBIT_STEPS.map((step, index) => (
                <span className={`${styles.clusterDot} ${index === 1 ? styles.clusterSync : styles.clusterSmall}`} key={index}>
                  <DitherGlyph {...step} cells={18} className={styles.clusterGlyph} />
                </span>
              ))}
            </div>
            {isLanding && savedRun && (
              <div className={styles.resume} role="region" aria-label={copy.resumeTitle}>
                <RotateCcw className={styles.resumeIcon} aria-hidden="true" />
                <p className={styles.resumeText}>
                  <b>{copy.resumeTitle}</b>
                  <span>{fill(copy.resumeBody, { file: savedRun.file })}</span>
                </p>
                <div className={styles.resumeActions}>
                  <button type="button" className={styles.resumeOpen} onClick={resumeSaved}>
                    {copy.resumeOpen}
                  </button>
                  <button
                    type="button"
                    className={styles.resumeForget}
                    onClick={() => {
                      writeRun(null);
                      setSavedRun(null);
                    }}
                  >
                    {copy.resumeForget}
                  </button>
                </div>
              </div>
            )}
          </div>

          {!isStatus && (
            <div className={styles.uploadColumn}>
              {/* Before the upload card: a chosen file starts running straight away. */}
              <label className={`enter-up ${styles.priceOption}`} style={enter(270)}>
                <input
                  type="checkbox"
                  className={styles.checkbox}
                  checked={roundPrices}
                  onChange={(event) => setRoundPrices(event.target.checked)}
                  aria-describedby="round-prices-hint"
                />
                <span>
                  <b>{copy.roundPrices}</b>
                  <small id="round-prices-hint">{copy.roundPricesHint}</small>
                </span>
              </label>
              <button
                className={`enter-up ${styles.dropzone} ${dragging ? styles.dragging : ""}`}
                style={enter(270)}
                type="button"
                onClick={() => inputRef.current?.click()}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                aria-label={copy.upload}
              >
                <Image
                  className={`${styles.uploadArt} ${styles.artDesktop}`}
                  src="/product-optimizer/upload-desktop.webp"
                  alt=""
                  width={162}
                  height={157}
                  priority
                />
                <Image
                  className={`${styles.uploadArt} ${styles.artTablet}`}
                  src="/product-optimizer/upload-tablet.webp"
                  alt=""
                  width={130}
                  height={125}
                  loading="eager"
                />
                <Image
                  className={`${styles.uploadArt} ${styles.artMobile}`}
                  src="/product-optimizer/upload.webp"
                  alt=""
                  width={110}
                  height={106}
                  loading="eager"
                />
                <b className={styles.uploadTitle}>{copy.upload}</b>
                <span className={styles.uploadText}>
                  {copy.drop} <em>{copy.select}</em>.<br className={styles.supportBreak} /> {copy.support}
                </span>
                <span className={styles.quota}>
                  <span className={styles.quotaTiers}>
                    <span>
                      <Check aria-hidden="true" />
                      {fill(copy.quotaFree, { sample: localeNumber(ANONYMOUS_SAMPLE_PRODUCTS, locale) })}
                    </span>
                    <span>
                      <Lock aria-hidden="true" />
                      {fill(copy.quotaEmail, { cap: localeNumber(EMAIL_UNLOCK_MAX_PRODUCTS, locale) })}
                    </span>
                  </span>
                  {quota && (
                    <span className={quota.runsLeft > 0 ? styles.quotaRuns : styles.quotaRunsOut}>
                      <Clock aria-hidden="true" />
                      {quota.runsLeft > 0
                        ? fill(copy.quotaRuns, { left: quota.runsLeft, total: quota.runsPerDay })
                        : fill(copy.quotaRunsOut, { time: untilUtcMidnight() })}
                    </span>
                  )}
                </span>
              </button>
            </div>
          )}

          <input
            ref={inputRef}
            className={styles.fileInput}
            type="file"
            accept=".csv,text/csv"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.currentTarget.value = "";
              if (file) void upload(file);
            }}
          />
        </div>
      </section>

      {view === "processing" && (
        <div className={styles.stateStage}>
          <Processing
            copy={copy}
            job={job}
            locale={locale}
            phase={phase}
            startedAt={startedAt}
            now={now}
            tickSamples={tickSamples}
          />
        </div>
      )}
      {view === "error" && (
        <div className={styles.stateStage}>
          <ErrorPanel
            copy={copy}
            message={error}
            limitNotice={limitNotice}
            retry={retry}
            onReset={() => {
              reset();
              inputRef.current?.click();
            }}
            onDismiss={reset}
          />
        </div>
      )}
      {view === "results" && job?.results && (
        <Results
          copy={copy}
          job={job}
          locale={locale}
          onDownload={() => void download()}
          downloaded={downloaded}
          deliveredTo={deliveredTo}
          onUnlock={() => setModalOpen(true)}
        />
      )}
      {view === "overLimit" && overLimit && (
        <OverLimitPanel copy={copy} locale={locale} overLimit={overLimit} onTry={() => void optimizeFirst()} />
      )}
      {isLanding && <FeatureGrid copy={copy} locale={locale} afterPanel={view === "overLimit"} />}
      {isLanding && (
        <section className={styles.features} aria-labelledby="optimizer-faq">
          <h2 id="optimizer-faq" className={styles.featuresTitle}>{copy.faq.title}</h2>
          <FAQAccordion items={copy.faq.items} className="mt-6 max-w-3xl" />
        </section>
      )}
      {modalOpen && session && (
        <UnlockGate
          copy={copy}
          locale={locale}
          session={session}
          remaining={job ? job.totalProducts - job.processedProducts : 0}
          onClose={() => setModalOpen(false)}
          onUnlocked={(email) => {
            setDeliveredTo(email);
            const stored = readRun();
            if (stored?.id === session.id) writeRun({ ...stored, email });
            resumeAfterUnlock();
          }}
        />
      )}
    </main>
  );
}

function Processing({
  copy,
  job,
  locale,
  phase,
  startedAt,
  now,
  tickSamples,
}: {
  copy: OptimizerCopy;
  job: OptimizerJobPublic | null;
  locale: OptimizerLocale;
  phase: Phase;
  startedAt: number;
  now: number;
  tickSamples: { ms: number; rows: number }[];
}) {
  const total = job?.totalProducts ?? 0;
  const processed = job?.processedProducts ?? 0;
  // Progress is measured against the run's processing target, not the raw
  // catalog size: the free sample stops at 100, unlock resumes up to 300.
  const target =
    job?.unlocked
      ? Math.min(total, EMAIL_UNLOCK_MAX_PRODUCTS)
      : Math.min(total, ANONYMOUS_SAMPLE_PRODUCTS);
  const percent =
    target > 0
      ? Math.min(100, Math.max(2, Math.round((processed / target) * 100)))
      : phase === "uploading"
        ? 4
        : phase === "parsing"
          ? 10
          : 100;

  // Pooled rate over recent batches: weighting by rows keeps the small, cold
  // first batch (4 rows) from dominating once larger batches land.
  const sampledRows = tickSamples.reduce((sum, sample) => sum + sample.rows, 0);
  const avgMsPerRow = sampledRows > 0
    ? tickSamples.reduce((sum, sample) => sum + sample.ms, 0) / sampledRows
    : 0;

  const remainingProducts = Math.max(0, target - processed);
  const remainingMs = phase === "optimizing" ? avgMsPerRow * remainingProducts : 0;

  const elapsedSec = startedAt > 0 ? Math.max(0, (now - startedAt) / 1000) : 0;
  const remainingSec = remainingMs / 1000;

  const currentHandle =
    job?.results && job.results.length > 0
      ? job.results[job.results.length - 1].handle
      : undefined;

  const steps = [
    { id: "uploading", label: copy.phaseUploading },
    { id: "parsing", label: copy.phaseParsing },
    { id: "optimizing", label: copy.phaseOptimizing },
    { id: "building", label: copy.phaseBuilding },
  ];

  const currentIndex = phase === "done" ? steps.length : steps.findIndex((step) => step.id === phase);
  const showPercent = phase !== "done" ? `${percent}%` : "100%";

  return (
    <section
      id="optimizer-processing"
      className={`${styles.processing} ${phase === "done" ? styles.processingDone : ""}`}
      aria-busy={phase !== "done"}
    >
      <header className={styles.processingHead}>
        <h2 aria-live="polite">
          {phase === "done" ? copy.phaseDone : copy.processing}
        </h2>
        {phase === "optimizing" && target > 0 && (
          <span className={styles.processingCount}>
            <i className={styles.processingTier}>{job?.unlocked ? copy.tierEmail : copy.tierFree}</i>
            {localeNumber(processed, locale)} / {localeNumber(target, locale)} {copy.processed}
          </span>
        )}
      </header>

      <ol className={styles.stepList}>
        {steps.map((step, index) => {
          const status =
            index < currentIndex
              ? "done"
              : index === currentIndex
                ? phase === "done"
                  ? "done"
                  : "current"
                : "pending";
          return (
            <li
              key={step.id}
              className={`${styles.step} ${styles[`step_${status}`] ?? ""}`}
              aria-current={status === "current" ? "step" : undefined}
            >
              <span className={styles.stepBadge} aria-hidden="true">
                {status === "done" && <Check />}
                {status === "current" && <Loader className={styles.stepSpin} />}
                {status === "pending" && <span className={styles.stepEmpty} />}
              </span>
              <span className={styles.stepLabel}>{step.label}</span>
            </li>
          );
        })}
      </ol>

      <div
        className={styles.progress}
        role="progressbar"
        aria-label={copy.processing}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <span style={{ width: `${percent}%` }} />
      </div>

      <div className={styles.processingFoot}>
        <div className={styles.processingTimes}>
          <span>
            <b>{copy.elapsed}</b> {formatClock(elapsedSec)}
          </span>
          <span>
            <b>{copy.remaining}</b>{" "}
            {phase === "done" ? "0:00" : avgMsPerRow > 0 ? formatClock(remainingSec) : "—"}
          </span>
        </div>
        {phase === "optimizing" && currentHandle && (
          <span className={styles.processingNow}>
            <i>{copy.lastOptimized}</i> <b>&ldquo;{currentHandle}&rdquo;</b>
          </span>
        )}
        <span className={styles.processingPercent}>{showPercent}</span>
      </div>
    </section>
  );
}

function ErrorPanel({
  copy,
  message,
  limitNotice,
  retry,
  onReset,
  onDismiss,
}: {
  copy: OptimizerCopy;
  message: string;
  limitNotice: Notice;
  retry: () => void;
  onReset: () => void;
  onDismiss: () => void;
}) {
  const rateLimited = limitNotice === "daily" || limitNotice === "burst";
  const { title, body, hint, Icon } = (limitNotice && {
    daily: { title: copy.dailyLimitTitle, body: copy.dailyLimitReached, hint: copy.dailyLimitHint, Icon: Clock },
    burst: { title: copy.burstTitle, body: copy.burstLimitReached, hint: copy.burstLimitHint, Icon: Clock },
    size: { title: copy.fileTooLargeTitle, body: message, hint: copy.fileTooLargeHint, Icon: FileWarning },
    invalid: { title: copy.invalidFileTitle, body: message, hint: copy.invalidFileHint, Icon: FileWarning },
  }[limitNotice]) || { title: copy.errorTitle, body: message || copy.error, hint: copy.errorHint, Icon: XCircle };
  const uploadAnother = (className: string) => (
    <button className={className} type="button" onClick={onReset}>
      <Upload aria-hidden="true" />
      {copy.tryAnother}
    </button>
  );
  return (
    <section id="optimizer-error" className={styles.errorPanel} role="alert">
      <span className={limitNotice ? styles.limitBadge : styles.errorBadge} aria-hidden="true">
        <Icon />
      </span>
      <header>
        <h2>{title}</h2>
        <p>{body}</p>
      </header>
      <p className={styles.errorHint}>{hint}</p>
      <div className={styles.errorActions}>
        {rateLimited ? (
          <button className={styles.errorReset} type="button" onClick={onDismiss}>
            {copy.gotIt}
          </button>
        ) : limitNotice === "size" || limitNotice === "invalid" ? (
          // Retrying the same file cannot succeed, so the only action is a new file.
          uploadAnother(styles.errorRetry)
        ) : (
          <>
            <button className={styles.errorRetry} type="button" onClick={retry}>
              <RefreshCw aria-hidden="true" />
              {copy.retry}
            </button>
            {uploadAnother(styles.errorReset)}
          </>
        )}
      </div>
    </section>
  );
}

function OverLimitPanel({
  copy,
  locale,
  overLimit,
  onTry,
}: {
  copy: OptimizerCopy;
  locale: OptimizerLocale;
  overLimit: OverLimit;
  onTry: () => void;
}) {
  const vars = {
    max: localeNumber(EMAIL_UNLOCK_MAX_PRODUCTS, locale),
    count: localeNumber(overLimit.count, locale),
  };
  return (
    <section id="optimizer-over-limit" className={styles.limitSection} aria-labelledby="over-limit-title">
      <div className={styles.limitPanel}>
        <header className={styles.limitHead}>
          <h2 id="over-limit-title">{copy.overLimitTitle}</h2>
          <p>{rich(fill(copy.overLimitBody, vars))}</p>
        </header>
        <div className={styles.limitRow}>
          <div className={styles.limitMeta}>
            <Image src="/product-optimizer/limit-lock.svg" alt="" width={48} height={48} unoptimized />
            <span>
              <b>{overLimit.file.name}</b>
              <small className={styles.limitMetaStrong}>{fill(copy.overLimitFullMeta, vars)}</small>
            </span>
          </div>
          <p className={styles.limitCopy}>
            <b>{fill(copy.overLimitFullTitle, vars)}</b>
            <span>{copy.overLimitFullBody}</span>
          </p>
          <a className={styles.limitPrimary} href={`/${locale}/contact`}>
            {copy.overLimitTalk}
          </a>
        </div>
        <div className={styles.limitRow}>
          <div className={styles.limitMeta}>
            <Image src="/product-optimizer/limit-file.svg" alt="" width={48} height={48} unoptimized />
            <span>
              <b>{overLimit.file.name}</b>
              <small>{fill(copy.overLimitTryMeta, vars)}</small>
            </span>
          </div>
          <p className={styles.limitCopy}>
            <b>{copy.overLimitTryTitle}</b>
            <span>{fill(copy.overLimitTryBody, vars)}</span>
          </p>
          <button className={styles.limitSecondary} type="button" onClick={onTry}>
            {fill(copy.overLimitTry, vars)}
          </button>
        </div>
      </div>
    </section>
  );
}

// The card illustrations, rasterised into dither dots: width/height give the box's
// aspect ratio, cells the dot columns (about one per 6px at the desktop width).
const FEATURE_ART: Record<OptimizerFeature["image"], { src: string; width: number; height: number; cells: number }> = {
  compare: { src: "/product-optimizer/feature-compare-v2-828w.webp", width: 416, height: 238, cells: 104 },
  seo: { src: "/product-optimizer/feature-seo-v2-828w.webp", width: 423, height: 189, cells: 106 },
  flow: { src: "/product-optimizer/feature-flow-v2-828w.webp", width: 427, height: 199, cells: 108 },
  variants: { src: "/product-optimizer/feature-variants-v2-828w.webp", width: 648, height: 484, cells: 108 },
};

function FeatureGrid({
  copy,
  locale,
  afterPanel,
}: {
  copy: OptimizerCopy;
  locale: OptimizerLocale;
  afterPanel: boolean;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const [hotFeature, setHotFeature] = useState<OptimizerFeature["image"] | null>(null);

  // Cards rise in as they enter; each illustration drifts against the scroll
  // for depth. Reduced-motion visitors get the static layout.
  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        // Hidden only once the trigger fires, so cards stay visible if it never does.
        ScrollTrigger.batch("[data-feature-card]", {
          start: "top 96%",
          once: true,
          onEnter: (cards) =>
            gsap.from(cards, { autoAlpha: 0, y: 48, duration: 0.8, ease: "power3.out", stagger: 0.1 }),
        });
        gsap.utils.toArray<HTMLElement>("[data-feature-art]").forEach((art) => {
          gsap.fromTo(
            art,
            { yPercent: 8 },
            {
              yPercent: -4,
              ease: "none",
              scrollTrigger: { trigger: art, start: "top bottom", end: "bottom top", scrub: true },
            },
          );
        });
      });
      return () => media.revert();
    },
    { scope: sectionRef },
  );

  return (
    <section
      ref={sectionRef}
      className={`${styles.section} ${styles.features} ${afterPanel ? styles.featuresAfterPanel : ""}`}
    >
      {/* Under the uploader, not above it: the free tool needs no install, the app is optional. */}
      <div className={styles.appStoreRow}>
        <p>{copy.appStoreLead}</p>
        <a className={styles.appStore} href={APP_STORE_URL} target="_blank" rel="noopener noreferrer">
          <span className={styles.appStoreIcon}>
            <Image src="/prodspin-pictures/shopify-black-icon.webp" alt="" width={16} height={16} loading="eager" />
          </span>
          {copy.appStoreCta}
          <ArrowUpRight aria-hidden="true" />
        </a>
      </div>
      <div className={styles.divider} aria-hidden="true">
        <Image className={styles.dividerLine} src="/product-optimizer/divider-line.svg" alt="" width={108} height={8} unoptimized loading="eager" />
        <span>{copy.divider}</span>
        <Image
          className={`${styles.dividerLine} ${styles.dividerFlip}`}
          src="/product-optimizer/divider-line.svg"
          alt=""
          width={108}
          height={8}
          unoptimized
          loading="eager"
        />
      </div>
      <h2 className={styles.featuresTitle}>{copy.featuresTitle}</h2>
      <p className={styles.featuresIntro}>
        {fill(copy.featuresIntro, { sample: localeNumber(ANONYMOUS_SAMPLE_PRODUCTS, locale) })}
      </p>
      <div className={styles.featureGrid}>
        {copy.features.map((feature) => {
          const art = FEATURE_ART[feature.image];
          return (
            <article
              className={`${styles.featureCard} ${styles[`feature_${feature.image}`]}`}
              key={feature.image}
              data-feature-card
              onPointerEnter={() => setHotFeature(feature.image)}
              onPointerLeave={() => setHotFeature((hot) => (hot === feature.image ? null : hot))}
            >
              <div className={styles.featureText}>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </div>
              {/* The illustration redrawn as a dither dot field; it lights up while the card is hovered. */}
              <div className={styles.featureArt} style={{ aspectRatio: `${art.width} / ${art.height}` }} data-feature-art>
                <DitherGlyph src={art.src} cells={art.cells} tone="forest" inkFloor={0.12} inkGamma={0.6} active={hotFeature === feature.image} className="absolute inset-0" />
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

/**
 * Where the visitor stands on the 100 free → 300 with email → our team ladder:
 * how many products are done, how many are left, and the one next step.
 */
function Allowance({
  copy,
  job,
  locale,
  deliveredTo,
  onUnlock,
}: {
  copy: OptimizerCopy;
  job: OptimizerJobPublic;
  locale: OptimizerLocale;
  deliveredTo: string;
  onUnlock: () => void;
}) {
  const n = (value: number) => localeNumber(value, locale);
  // ≤100 is served in full; bigger catalogs stop at the free sample until an
  // email unlocks up to the cap (A), or are trimmed to the cap first (B).
  const sampled = job.status === "email_unlock_required";
  const journeyB = job.catalogProducts > job.totalProducts;
  const free = Math.min(job.totalProducts, ANONYMOUS_SAMPLE_PRODUCTS);
  const left = job.catalogProducts - job.processedProducts;
  const vars = {
    sample: n(ANONYMOUS_SAMPLE_PRODUCTS),
    cap: n(EMAIL_UNLOCK_MAX_PRODUCTS),
    max: n(job.totalProducts),
    count: n(job.catalogProducts),
    done: n(job.processedProducts),
    left: n(left),
    remaining: n(job.totalProducts - job.processedProducts),
    email: deliveredTo,
  };
  const tiers = [
    { key: "free", label: copy.tierFree, size: free, done: Math.min(job.processedProducts, free) },
    { key: "email", label: copy.tierEmail, size: job.totalProducts - free, done: Math.max(0, job.processedProducts - free) },
    { key: "team", label: copy.tierTeam, size: job.catalogProducts - job.totalProducts, done: 0 },
  ].filter((tier) => tier.size > 0);
  const message = sampled
    ? journeyB
      ? copy.sampleTextUnlockB
      : copy.sampleTextUnlock
    : journeyB
      ? copy.agencyText
      : deliveredTo
        ? copy.sentTo
        : copy.allFree;

  return (
    <div className={`${styles.allowance} ${journeyB ? styles.allowanceTeam : ""}`}>
      <div className={styles.allowanceHead}>
        <p className={styles.allowanceTitle}>{rich(fill(copy.meterDone, vars))}</p>
        <span className={left > 0 ? styles.allowanceLeft : styles.allowanceClear}>
          {left > 0 ? fill(copy.meterLeft, vars) : copy.meterClear}
        </span>
      </div>
      <div className={styles.meter} aria-hidden="true">
        {tiers.map((tier) => (
          <span className={styles.meterTrack} key={tier.key} data-tier={tier.key} style={{ flexGrow: tier.size }}>
            <span className={styles.meterFill} style={{ width: `${(tier.done / tier.size) * 100}%` }} />
          </span>
        ))}
      </div>
      <ul className={styles.meterLegend}>
        {tiers.map((tier) => (
          <li key={tier.key} data-tier={tier.key}>
            {tier.done === tier.size ? <Check aria-hidden="true" /> : <Lock aria-hidden="true" />}
            <b>{tier.label}</b> {tier.key === "free" ? n(tier.size) : `+${n(tier.size)}`}
          </li>
        ))}
      </ul>
      <p className={styles.allowanceText} role="status">
        {deliveredTo && !sampled && journeyB && <>{fill(copy.sentTo, vars)} </>}
        {fill(message, vars)}
      </p>
      {(sampled || journeyB) && (
        <div className={styles.allowanceActions}>
          {journeyB && (
            <a className={styles.limitCta} href={`/${locale}/contact`}>
              {copy.talk}
            </a>
          )}
          {sampled && (
            <button
              className={journeyB ? `${styles.limitCta} ${styles.limitCtaQuiet}` : styles.limitCta}
              type="button"
              onClick={onUnlock}
            >
              {fill(copy.unlockCta, vars)}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Results({
  copy,
  job,
  locale,
  deliveredTo,
  downloaded,
  onDownload,
  onUnlock,
}: {
  copy: OptimizerCopy;
  job: OptimizerJobPublic;
  locale: OptimizerLocale;
  deliveredTo: string;
  downloaded: boolean;
  onDownload: () => void;
  onUnlock: () => void;
}) {
  const stats = [
    { value: job.diagnostics.messyVariantLabels, label: copy.stats[0] },
    { value: job.diagnostics.shipsFromOptions, label: copy.stats[1] },
    { value: job.diagnostics.missingSeoDescriptions, label: copy.stats[2] },
    { value: job.diagnostics.unidentifiedOptionCodes, label: copy.stats[3] },
    // Only an issue for visitors who asked for .99 prices.
    ...(job.roundPrices ? [{ value: job.diagnostics.unroundedPrices, label: copy.stats[4] }] : []),
    { value: job.diagnostics.duplicateVariants, label: copy.stats[5] },
  ];
  const issues = stats.reduce((sum, { value }) => sum + value, 0);
  return (
    <section className={styles.results}>
      <h2 className={styles.resultsHeading}>
        {copy.foundLead}
        <strong>
          {localeNumber(issues, locale)} {copy.issues}
        </strong>
        {fill(copy.foundTail, { total: localeNumber(job.totalProducts, locale) })}
      </h2>
      <p className={styles.resultsIntro}>{copy.resultIntro}</p>

      <Allowance copy={copy} job={job} locale={locale} deliveredTo={deliveredTo} onUnlock={onUnlock} />

      <div className={styles.stats}>
        {stats.map(({ value, label }, index) => (
          <div className={styles.statCell} key={label}>
            {index > 0 && <span className={styles.statRule} aria-hidden="true" />}
            <article className={styles.stat}>
              <b>{localeNumber(value, locale)}</b>
              <span>{label}</span>
            </article>
          </div>
        ))}
      </div>

      <div className={styles.resultsHead}>
        <b className={styles.resultsLabel}>{copy.fixes}</b>
        <span className={styles.resultsCount}>
          {fill(copy.showing, {
            shown: localeNumber(job.results?.length ?? 0, locale),
            total: localeNumber(job.totalProducts, locale),
          })}
        </span>
      </div>

      <div className={styles.rows}>
        {job.results?.map((result, index) => (
          <ResultRow key={result.handle} result={result} copy={copy} initial={index === 0} />
        ))}
      </div>

      <button className={styles.download} type="button" onClick={onDownload}>
        {job.status === "email_unlock_required"
          ? fill(copy.downloadSample, { count: localeNumber(job.processedProducts, locale) })
          : copy.download}
      </button>

      <section
        className={`${styles.importGuide} ${downloaded ? styles.importGuideActive : ""}`}
        aria-labelledby="import-guide-title"
      >
        {downloaded && (
          <p className={styles.importDone} role="status">
            <Check aria-hidden="true" />
            {copy.importDone}
          </p>
        )}
        <h3 id="import-guide-title">{copy.importTitle}</h3>
        <ol>
          {copy.importSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p className={styles.importBackup}>{copy.importBackup}</p>
      </section>
    </section>
  );
}

function ResultRow({
  result,
  copy,
  initial,
}: {
  result: OptimizerProductResult;
  copy: OptimizerCopy;
  initial: boolean;
}) {
  const [open, setOpen] = useState(initial);
  const badge =
    result.fixCount === 0
      ? copy.noChanges
      : result.fixCount === 1
        ? copy.oneFix
        : `${result.fixCount} ${copy.manyFixes}`;
  return (
    <article className={`${styles.row} ${open ? styles.rowOpen : ""}`}>
      <button
        type="button"
        className={styles.rowHeader}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        <span className={styles.rowTitle}>
          <i className={styles.rowChevron} aria-hidden="true">
            {open ? "▼" : "▶"}
          </i>
          {result.before.title}
        </span>
        <span className={styles.rowBadge}>{badge}</span>
      </button>
      {open && (
        <div className={styles.rowBody}>
          <div className={styles.diffColumn}>
            <span className={`${styles.pill} ${styles.pillBefore}`}>
              <Image src="/product-optimizer/close-circle.svg" alt="" width={24} height={24} unoptimized />
              {copy.before}
            </span>
            {FIELD_KEYS.map((field, index) => (
              <div className={styles.field} key={field}>
                <span className={styles.fieldLabel}>{copy.fields[index]}</span>
                <p
                  className={
                    result.before[field] !== result.after[field] ? styles.fieldBefore : styles.fieldSame
                  }
                >
                  {plain(result.before[field])}
                </p>
              </div>
            ))}
          </div>
          <div className={styles.diffColumn}>
            <span className={`${styles.pill} ${styles.pillAfter}`}>
              <Image src="/product-optimizer/check-circle.svg" alt="" width={24} height={24} unoptimized />
              {copy.after}
            </span>
            {FIELD_KEYS.map((field, index) => (
              <div className={styles.field} key={field}>
                <span className={styles.fieldLabel}>{copy.fields[index]}</span>
                <p className={styles.fieldAfter}>{plain(result.after[field])}</p>
              </div>
            ))}
            {result.notes.filter(isOptimizerNote).map((note) => (
              <span className={styles.note} key={note}>
                ✓ {copy.notes[note]}
              </span>
            ))}
            {result.error && <span className={styles.rowError}>✕ {copy.rowError}</span>}
          </div>
        </div>
      )}
    </article>
  );
}

function UnlockGate({
  copy,
  locale,
  session,
  remaining,
  onClose,
  onUnlocked,
}: {
  copy: OptimizerCopy;
  locale: OptimizerLocale;
  session: Session;
  remaining: number;
  onClose: () => void;
  onUnlocked: (email: string) => void;
}) {
  const [email, setEmail] = useState("");
  const [delivery, setDelivery] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [limited, setLimited] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  // showModal() gives Escape-to-close, a focus trap and an inert page for free.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/product-optimizer/jobs/${session.id}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-optimizer-token": session.token },
        body: JSON.stringify({
          email,
          deliveryConsent: delivery,
          marketingConsent: marketing,
        }),
      });
      const data = await readJson<object>(response);
      if (!response.ok) {
        if (response.status === 429) {
          setLimited(true);
          setBusy(false);
          return;
        }
        throw new Error(data.error ?? copy.error);
      }
      onUnlocked(email.trim());
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : copy.error);
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="email-gate-title"
      onClose={onClose}
      onMouseDown={(event) => {
        // A press on the dialog element itself (not its content) is the backdrop.
        if (event.target === event.currentTarget) dialogRef.current?.close();
      }}
    >
      <section className={styles.modal}>
        <div className={styles.modalHead}>
          <div className={styles.modalHeading}>
            <h2 id="email-gate-title">{copy.modalTitle}</h2>
            <p>
              <span>{copy.modalIntroLead}</span> <b>{copy.modalIntroBody}</b>{" "}
              <span>{copy.modalIntroTail}</span>
            </p>
          </div>
          <button className={styles.modalClose} onClick={onClose} aria-label={copy.close} type="button">
            <Image src="/product-optimizer/modal-close.svg" alt="" width={14} height={14} unoptimized />
          </button>
        </div>

        {limited ? (
          <div className={styles.modalLimit} role="status">
            <span className={styles.limitBadge} aria-hidden="true">
              <Clock />
            </span>
            <h3>{copy.unlockDailyLimitTitle}</h3>
            <p>{copy.unlockDailyLimit}</p>
            <p className={styles.errorHint}>{copy.unlockDailyLimitHint}</p>
            <button className={styles.errorReset} type="button" onClick={onClose}>
              {copy.gotIt}
            </button>
          </div>
        ) : (
          <form className={styles.modalForm} onSubmit={send}>
            <label className={styles.inputGroup}>
              <span className={styles.inputLabel}>{copy.email}</span>
              <input
                className={styles.input}
                required
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={copy.emailPlaceholder}
                autoComplete="email"
              />
            </label>

            <div className={styles.checkboxes}>
              <label className={styles.checkRow}>
                <span className={`${styles.checkBadge} ${styles.badgeRequired}`}>{copy.required}</span>
                <span className={styles.checkContent}>
                  <input
                    className={styles.checkbox}
                    required
                    type="checkbox"
                    checked={delivery}
                    onChange={(event) => setDelivery(event.target.checked)}
                  />
                  <span className={styles.checkLabel}>{copy.deliveryConsent}</span>
                </span>
              </label>
              <label className={styles.checkRow}>
                <span className={`${styles.checkBadge} ${styles.badgeOptional}`}>{copy.optional}</span>
                <span className={styles.checkContent}>
                  <input
                    className={styles.checkbox}
                    type="checkbox"
                    checked={marketing}
                    onChange={(event) => setMarketing(event.target.checked)}
                  />
                  <span className={`${styles.checkLabel} ${styles.checkLabelMuted}`}>
                    {copy.marketingConsent}
                  </span>
                </span>
              </label>
            </div>

            {remaining > 0 && (
              <p className={styles.modalUnlocks}>
                <Lock aria-hidden="true" />
                {fill(copy.modalUnlocks, {
                  remaining: localeNumber(remaining, locale),
                  cap: localeNumber(EMAIL_UNLOCK_MAX_PRODUCTS, locale),
                })}
              </p>
            )}
            <button className={styles.cta} disabled={busy} type="submit">
              {busy ? "…" : copy.send}
            </button>
          </form>
        )}

        {message && (
          <p className={styles.formMessage} role="status">
            {message}
          </p>
        )}

        <small className={styles.modalFoot}>
          {copy.privacy}{" "}
          <a href={`/${locale}/privacy`}>{copy.privacyLink}</a>
        </small>
      </section>
    </dialog>
  );
}

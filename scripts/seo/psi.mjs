/**
 * Core Web Vitals collection for the NAVEGAID SEO audit.
 *
 * Lab data: PageSpeed Insights (Lighthouse) — one run per URL per strategy.
 * Field data: Chrome UX Report (CrUX) 28-day rolling p75, which is what Google
 * actually ranks on. CrUX reports no data for thin-traffic URLs; that is
 * recorded as `no-data`, not as a failure.
 *
 * A note on what Lighthouse no longer returns: the `largest-contentful-paint-element`
 * audit that named the LCP node is gone from the current response — it was replaced
 * by the `lcp-*-insight` audits, and the payload contains no element snippets at all.
 * The LCP diagnosis therefore comes from the opportunities list rather than from a
 * named element; do not add an "LCP Element" column that can only ever be empty.
 *
 * Usage: node scripts/seo/psi.mjs [--only=<substring>] [--fresh]
 *
 * A filtered run writes a filtered CSV; re-run without --only to regenerate the
 * complete file from the cache.
 *
 * Both APIs are slow (PSI 10-25 s per URL per strategy), so every result is
 * cached in docs/seo/.psi-cache.json. Use --fresh after a deployment to
 * re-measure without deleting the previous cache or changing the URL inventory.
 */

import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";

import { writeCsv } from "./lib/csv.mjs";
import { loadEnv, requireEnv } from "./lib/env.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..", "..");
const URLS_FILE = join(ROOT, "docs", "seo", "urls.txt");
const OUT_FILE = join(ROOT, "docs", "seo", "core-web-vitals.csv");
const CRUX_FILE = join(ROOT, "docs", "seo", "crux-field.csv");
const CACHE_FILE = join(ROOT, "docs", "seo", ".psi-cache.json");

const PSI_ENDPOINT = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";
const CRUX_ENDPOINT = "https://chromeuxreport.googleapis.com/v1/records:queryRecord";
const CATEGORIES = ["performance", "accessibility", "best-practices", "seo"];
const STRATEGIES = ["mobile", "desktop"];
const FORM_FACTORS = { PHONE: "mobile", DESKTOP: "desktop" };
const RETRY_DELAYS_MS = [2000, 8000, 20000];
const REQUEST_INTERVAL_MS = 1000;
const SLOW_MS = 200;

/** Bump this whenever the request shape changes (metric names, categories,
 * strategies). A cached row from an older shape would otherwise be served back
 * as if it were current — which is exactly how a stale `time_to_byte` row
 * survived a fix to the metric list. */
const CACHE_VERSION = 2;

/** CrUX metric names, not BigQuery column names: TTFB is only exposed as the
 * `experimental_time_to_first_byte` metric. One invalid name rejects the whole
 * request, so these strings are verified against the live API. */
const CRUX_METRICS = [
  "largest_contentful_paint",
  "interaction_to_next_paint",
  "cumulative_layout_shift",
  "first_contentful_paint",
  "experimental_time_to_first_byte",
];

const PSI_HEADER = [
  "URL", "Strategy", "Performance Score", "Accessibility Score",
  "Best Practices Score", "SEO Score", "FCP (s)", "LCP (s)", "TBT (ms)", "CLS",
  "Speed Index (s)", "TTFB (ms)", "Top Opportunities", "Status",
  "Error", "Failing Audits",
];

const CRUX_HEADER = [
  "URL", "Form Factor", "LCP p75 (s)", "INP p75 (ms)", "CLS p75", "FCP p75 (s)",
  "TTFB p75 (ms)", "Collection Period", "LCP Good %", "LCP Needs Improvement %",
  "LCP Poor %", "Status",
];

function readUrls(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
}

function parseArgs(argv) {
  const args = { only: null, fresh: false };
  for (const arg of argv) {
    if (arg === "--fresh") args.fresh = true;
    const match = arg.match(/^--only=(.*)$/s);
    if (match) args.only = match[1];
  }
  return args;
}

const seconds = (ms) => (Number.isFinite(ms) ? (ms / 1000).toFixed(2) : "");
const score = (value) => (Number.isFinite(value) ? String(Math.round(value * 100)) : "");

function metric(audits, id) {
  return audits?.[id]?.numericValue;
}

function topOpportunities(lighthouse) {
  const refs = lighthouse?.categories?.performance?.auditRefs ?? [];
  return refs
    .filter((ref) => (lighthouse.audits?.[ref.id]?.details?.overallSavingsMs ?? 0) > SLOW_MS)
    .map((ref) => lighthouse.audits[ref.id].title)
    .join(", ");
}

/** Audit titles that scored below 1 inside each scored category, so a low
 * category score can name what actually failed. */
function failingAudits(lighthouse) {
  const parts = [];
  for (const category of ["performance", "accessibility", "seo", "best-practices"]) {
    const refs = lighthouse?.categories?.[category]?.auditRefs ?? [];
    const failing = refs
      .map((ref) => lighthouse.audits?.[ref.id])
      .filter((audit) => audit && Number.isFinite(audit.score) && audit.score < 1)
      .map((audit) => audit.title)
      .slice(0, 8);
    if (failing.length) parts.push(`${category}: ${failing.join(", ")}`);
  }
  return parts.join("; ");
}

function psiRow(url, strategy, lighthouse) {
  const audits = lighthouse.audits ?? {};
  return {
    URL: url,
    Strategy: strategy,
    "Performance Score": score(lighthouse.categories?.performance?.score),
    "Accessibility Score": score(lighthouse.categories?.accessibility?.score),
    "Best Practices Score": score(lighthouse.categories?.["best-practices"]?.score),
    "SEO Score": score(lighthouse.categories?.seo?.score),
    "FCP (s)": seconds(metric(audits, "first-contentful-paint")),
    "LCP (s)": seconds(metric(audits, "largest-contentful-paint")),
    "TBT (ms)": Number.isFinite(metric(audits, "total-blocking-time"))
      ? String(Math.round(metric(audits, "total-blocking-time")))
      : "",
    CLS: Number.isFinite(metric(audits, "cumulative-layout-shift"))
      ? metric(audits, "cumulative-layout-shift").toFixed(3)
      : "",
    "Speed Index (s)": seconds(metric(audits, "speed-index")),
    "TTFB (ms)": Number.isFinite(metric(audits, "server-response-time"))
      ? String(Math.round(metric(audits, "server-response-time")))
      : "",
    "Top Opportunities": topOpportunities(lighthouse),
    Status: "ok",
    Error: "",
    "Failing Audits": failingAudits(lighthouse),
  };
}

const blankRow = (header) => Object.fromEntries(header.map((column) => [column, ""]));

function psiErrorRow(url, strategy, message) {
  return {
    ...blankRow(PSI_HEADER),
    URL: url,
    Strategy: strategy,
    Status: "error",
    Error: message,
  };
}

/** `Status` is "no-data" when CrUX simply has no record, or `error: <msg>` when
 * the API itself failed — the two are different problems for the reader. */
function cruxStatusRow(url, formFactor, status) {
  return {
    ...blankRow(CRUX_HEADER),
    URL: url,
    "Form Factor": FORM_FACTORS[formFactor] ?? formFactor,
    Status: status,
  };
}

async function fetchJson(url, init) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(120_000) });
  const body = await res.json().catch(() => null);
  return { status: res.status, body };
}

/** Retries only what is worth retrying: quota pressure and server faults. */
async function withRetry(label, run) {
  let last = { status: 0, body: null };
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    if (attempt > 0) await sleep(RETRY_DELAYS_MS[attempt - 1]);
    try {
      last = await run();
    } catch (err) {
      last = { status: 0, body: { error: { message: err.message } } };
    }
    if (last.status !== 429 && last.status !== 0 && last.status < 500) return last;
    console.log(
      `    retry ${attempt + 1}/${RETRY_DELAYS_MS.length} for ${label} (${last.status === 0 ? "no response" : `HTTP ${last.status}`})`,
    );
  }
  return last;
}

function apiMessage(body) {
  return body?.error?.message ?? body?.error ?? "";
}

async function collectPsi(key, url, strategy) {
  const endpoint = new URL(PSI_ENDPOINT);
  endpoint.searchParams.set("url", url);
  endpoint.searchParams.set("strategy", strategy);
  endpoint.searchParams.set("key", key);
  for (const category of CATEGORIES) endpoint.searchParams.append("category", category);

  const { status, body } = await withRetry(`${strategy} ${url}`, () =>
    fetchJson(endpoint.toString()),
  );

  if (status === 200 && body?.lighthouseResult) return psiRow(url, strategy, body.lighthouseResult);
  return psiErrorRow(url, strategy, apiMessage(body) || `HTTP ${status}`);
}

function histogramShare(metricRecord, index) {
  const density = metricRecord?.histogram?.[index]?.density;
  return Number.isFinite(density) ? (density * 100).toFixed(1) : "";
}

/** CrUX returns collectionPeriod dates as `{year, month, day}` objects. */
function cruxDate(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  const { year, month, day } = value;
  if (!year || !month || !day) return "";
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function cruxRow(url, formFactor, record) {
  const metrics = record.metrics ?? {};
  const msToSeconds = (value) => (Number.isFinite(value) ? (value / 1000).toFixed(2) : "");
  return {
    URL: url,
    "Form Factor": FORM_FACTORS[formFactor] ?? formFactor,
    "LCP p75 (s)": msToSeconds(metrics.largest_contentful_paint?.percentiles?.p75),
    "INP p75 (ms)": Number.isFinite(metrics.interaction_to_next_paint?.percentiles?.p75)
      ? String(Math.round(metrics.interaction_to_next_paint.percentiles.p75))
      : "",
    "CLS p75": Number.isFinite(metrics.cumulative_layout_shift?.percentiles?.p75)
      ? metrics.cumulative_layout_shift.percentiles.p75.toFixed(3)
      : "",
    "FCP p75 (s)": msToSeconds(metrics.first_contentful_paint?.percentiles?.p75),
    "TTFB p75 (ms)": Number.isFinite(metrics.experimental_time_to_first_byte?.percentiles?.p75)
      ? String(Math.round(metrics.experimental_time_to_first_byte.percentiles.p75))
      : "",
    "Collection Period": record.collectionPeriod
      ? `${cruxDate(record.collectionPeriod.firstDate)} → ${cruxDate(record.collectionPeriod.lastDate)}`
      : "",
    "LCP Good %": histogramShare(metrics.largest_contentful_paint, 0),
    "LCP Needs Improvement %": histogramShare(metrics.largest_contentful_paint, 1),
    "LCP Poor %": histogramShare(metrics.largest_contentful_paint, 2),
    Status: "ok",
  };
}

async function collectCrux(key, url, formFactor) {
  const endpoint = `${CRUX_ENDPOINT}?key=${encodeURIComponent(key)}`;
  const body = JSON.stringify({
    url,
    formFactor,
    metrics: CRUX_METRICS,
  });

  const result = await withRetry(`${formFactor} ${url}`, () =>
    fetchJson(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body }),
  );

  if (result.status === 200 && result.body?.record) {
    return cruxRow(url, formFactor, result.body.record);
  }
  // Not an error: the URL simply has too little traffic for field data.
  if (result.status === 404) return cruxStatusRow(url, formFactor, "no-data");
  return cruxStatusRow(url, formFactor, `error: ${apiMessage(result.body) || `HTTP ${result.status}`}`);
}

async function loadCache() {
  try {
    const raw = JSON.parse(await readFile(CACHE_FILE, "utf8"));
    const current = {};
    let stale = 0;
    for (const [key, value] of Object.entries(raw)) {
      if (key.startsWith(`${CACHE_VERSION}|`)) current[key] = value;
      else stale++;
    }
    if (stale) {
      console.warn(`  dropped ${stale} cache entr(ies) written by an older request shape`);
    }
    return current;
  } catch (err) {
    // A missing cache is normal (first run); an unreadable one must be visible,
    // because silently starting over means re-measuring everything.
    if (err.code !== "ENOENT") {
      console.warn(`  ignoring unreadable cache ${CACHE_FILE} (${err.message})`);
    }
    return {};
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  loadEnv();
  requireEnv(["PAGESPEED_API_KEY"]);
  const key = process.env.PAGESPEED_API_KEY;

  let urls = readUrls(await readFile(URLS_FILE, "utf8")).filter(
    (url) => !/\/(en|de)\/admin$/.test(url),
  );
  if (args.only) urls = urls.filter((url) => url.includes(args.only));
  if (!urls.length) {
    console.error("No URLs selected — check docs/seo/urls.txt and --only.");
    process.exit(1);
  }

  const cache = await loadCache();
  console.log(`Collecting lab + field data for ${urls.length} URLs x ${STRATEGIES.length} strategies`);
  console.log(`Cache: ${CACHE_FILE} (${Object.keys(cache).length} entries)\n`);

  const psiRows = [];
  const cruxRows = [];

  for (const url of urls) {
    for (const strategy of STRATEGIES) {
      const cacheKey = `${CACHE_VERSION}|psi|${url}|${strategy}`;
      if (!args.fresh && cache[cacheKey]) {
        psiRows.push(cache[cacheKey]);
        console.log(`  cached  ${strategy} ${url}`);
        continue;
      }
      const row = await collectPsi(key, url, strategy);
      // Error rows stay out of the cache: caching them would freeze a quota 429
      // or a bad API key into core-web-vitals.csv and serve it back as "cached"
      // on every later run, so fixing the key would not change the data.
      if (row.Status === "ok") {
        cache[cacheKey] = row;
        await writeFile(CACHE_FILE, JSON.stringify(cache, null, 2), "utf8");
      }
      psiRows.push(row);
      console.log(`  ${row.Status === "ok" ? row["Performance Score"] : row.Status} ${strategy} ${url}`);
      await sleep(REQUEST_INTERVAL_MS);
    }
  }

  for (const url of urls) {
    for (const formFactor of Object.keys(FORM_FACTORS)) {
      const cacheKey = `${CACHE_VERSION}|crux|${url}|${formFactor}`;
      if (!args.fresh && cache[cacheKey]) {
        cruxRows.push(cache[cacheKey]);
        continue;
      }
      const row = await collectCrux(key, url, formFactor);
      // `no-data` is a real CrUX answer for a thin-traffic URL and is cached;
      // a failed API call is not.
      if (!String(row.Status).startsWith("error")) {
        cache[cacheKey] = row;
        await writeFile(CACHE_FILE, JSON.stringify(cache, null, 2), "utf8");
      }
      cruxRows.push(row);
      await sleep(REQUEST_INTERVAL_MS);
    }
    const mobile = cruxRows.find((row) => row.URL === url && row["Form Factor"] === "mobile");
    console.log(`  crux    ${url} → ${mobile?.Status ?? "?"}`);
  }

  await writeCsv(OUT_FILE, PSI_HEADER, psiRows.map((row) => PSI_HEADER.map((c) => row[c])));
  await writeCsv(CRUX_FILE, CRUX_HEADER, cruxRows.map((row) => CRUX_HEADER.map((c) => row[c])));

  const failures = psiRows.filter((row) => row.Status !== "ok").length;
  const noFieldData = cruxRows.filter((row) => row.Status === "no-data").length;
  console.log(`\nWrote ${OUT_FILE} (${psiRows.length} rows, ${failures} errors)`);
  console.log(`Wrote ${CRUX_FILE} (${cruxRows.length} rows, ${noFieldData} without field data)`);
}

export { psiRow, cruxRow, psiErrorRow, cruxStatusRow, PSI_HEADER, CRUX_HEADER };

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

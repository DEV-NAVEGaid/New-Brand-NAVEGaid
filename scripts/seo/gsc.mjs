/**
 * Google Search Console pull for the NAVEGAID SEO audit.
 *
 * Two data sets, both read-only:
 *   1. Search Analytics over a 90-day window that ends 3 days before the run
 *      (Search Console data lags ~2-3 days) — the only real query/impression
 *      source in this pipeline.
 *   2. URL Inspection for every URL in the inventory — verdict, coverage state
 *      and the canonical Google actually chose.
 *
 * There is no Mobile Usability API: Google retired that report in December 2023.
 * Mobile findings come from the Lighthouse mobile run in psi.mjs instead.
 *
 * Without credentials in .env.local the script fails fast with the setup steps.
 *
 * Usage: node scripts/seo/gsc.mjs [--days=90]
 */

import { readFile } from "node:fs/promises";
import { dirname, isAbsolute, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { JWT } from "google-auth-library";

import { writeCsv } from "./lib/csv.mjs";
import { DECAY_HEADER, decayRows } from "./lib/decay.mjs";
import { loadEnv, requireEnv } from "./lib/env.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..", "..");
const URLS_FILE = join(ROOT, "docs", "seo", "urls.txt");
const QUERIES_FILE = join(ROOT, "docs", "seo", "gsc-queries.csv");
const PAGES_FILE = join(ROOT, "docs", "seo", "gsc-pages.csv");
const INSPECTION_FILE = join(ROOT, "docs", "seo", "gsc-inspection.csv");
const DECAY_FILE = join(ROOT, "docs", "seo", "decay.csv");
const DECAY_DAYS = 28;

const API = "https://searchconsole.googleapis.com";
const SCOPES = ["https://www.googleapis.com/auth/webmasters.readonly"];
const ROW_LIMIT = 25000;
const DATA_LAG_DAYS = 3;

const QUERIES_HEADER = ["Query", "Page", "Clicks", "Impressions", "CTR", "Position", "Start Date", "End Date"];
const PAGES_HEADER = ["Page", "Clicks", "Impressions", "CTR", "Position", "Start Date", "End Date"];
const INSPECTION_HEADER = [
  "URL", "Verdict", "Coverage State", "Indexing State", "Robots Txt State",
  "Page Fetch State", "Last Crawl Time", "Crawled As", "Google Canonical",
  "User Canonical", "Sitemaps",
];

function parseArgs(argv) {
  const args = { days: 90 };
  for (const arg of argv) {
    const match = arg.match(/^--days=(\d+)$/);
    if (match) args.days = Number(match[1]);
  }
  return args;
}

function isoDate(date) {
  return date.toISOString().slice(0, 10);
}

const ctr = (value) => (Number.isFinite(value) ? value.toFixed(4) : "");
const position = (value) => (Number.isFinite(value) ? value.toFixed(1) : "");

/** Search Analytics returns one row per dimension combination; `keys` follows
 * the requested `dimensions` order, so [page, query] maps to keys[0], keys[1]. */
function queryRow(row, window) {
  return [
    row.keys?.[1] ?? "", row.keys?.[0] ?? "", row.clicks ?? 0, row.impressions ?? 0,
    ctr(row.ctr), position(row.position), window.startDate, window.endDate,
  ];
}

function pageRow(row, window) {
  return [
    row.keys?.[0] ?? "", row.clicks ?? 0, row.impressions ?? 0,
    ctr(row.ctr), position(row.position), window.startDate, window.endDate,
  ];
}

/** `urlInspection.index:inspect` nests everything under inspectionResult. */
function inspectionRow(url, inspectionResult) {
  const result = inspectionResult?.indexStatusResult ?? {};
  return [
    url, result.verdict ?? "", result.coverageState ?? "", result.indexingState ?? "",
    result.robotsTxtState ?? "", result.pageFetchState ?? "", result.lastCrawlTime ?? "",
    result.crawledAs ?? "", result.googleCanonical ?? "", result.userCanonical ?? "",
    (result.sitemaps ?? []).join("; "),
  ];
}

function windowFor(days) {
  const end = new Date();
  end.setUTCDate(end.getUTCDate() - DATA_LAG_DAYS);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - (days - 1));
  return { startDate: isoDate(start), endDate: isoDate(end) };
}

function readUrls(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
}

/** Coverage states are only comparable when every row comes back in one
 * language: the report matches on their English tokens ("Excluded", "Blocked"),
 * and a mixed-language column cannot be pivoted. */
const INSPECTION_LANGUAGE = "en";
const INSPECTION_CONCURRENCY = 4;

async function main() {
  const args = parseArgs(process.argv.slice(2));
  loadEnv();
  requireEnv(["GSC_SERVICE_ACCOUNT_PATH", "GSC_PROPERTY"]);

  const property = process.env.GSC_PROPERTY;
  // The documented value is relative (./secrets/gsc-service-account.json), which
  // must resolve against the repo root rather than whatever cwd npm was invoked
  // from — .env.local itself is already loaded by absolute path.
  const keyPath = isAbsolute(process.env.GSC_SERVICE_ACCOUNT_PATH)
    ? process.env.GSC_SERVICE_ACCOUNT_PATH
    : join(ROOT, process.env.GSC_SERVICE_ACCOUNT_PATH);

  let credentials;
  try {
    credentials = JSON.parse(await readFile(keyPath, "utf8"));
  } catch (err) {
    console.error(`Cannot read service-account key at ${keyPath}: ${err.message}`);
    console.error("Create a service-account JSON key and point GSC_SERVICE_ACCOUNT_PATH at it.");
    process.exit(1);
  }

  const auth = new JWT({
    email: credentials.client_email,
    key: credentials.private_key,
    scopes: SCOPES,
  });
  const headers = async () => ({
    authorization: `Bearer ${(await auth.getAccessToken()).token}`,
    "content-type": "application/json",
  });

  const window = windowFor(args.days);
  console.log(`Property: ${property}`);
  console.log(`Service account: ${credentials.client_email}`);
  console.log(`Windows: ${window.startDate} → ${window.endDate}\n`);

  // Claiming a property the service account cannot see returns an empty site
  // list; surfacing that here beats a 403 halfway through the run.
  const sitesRes = await fetch(`${API}/webmasters/v3/sites`, { headers: await headers() });
  const sites = (await sitesRes.json())?.siteEntry ?? [];
  if (!sites.some((site) => site.siteUrl === property)) {
    console.error(
      [
        `The service account cannot see ${property}.`,
        `Visible properties: ${sites.map((site) => site.siteUrl).join(", ") || "(none)"}`,
        "In Search Console → Settings → Users and permissions, add",
        `${credentials.client_email} with Full permission, then re-run.`,
      ].join("\n"),
    );
    process.exit(1);
  }

  /** Search Analytics caps one response at 25 000 rows and reports nothing when
   * a result set is larger, so page until a short page comes back: a silently
   * truncated gsc-queries.csv would skew every query-derived finding. */
  async function searchAnalytics(body) {
    const all = [];
    for (let startRow = 0; ; startRow += ROW_LIMIT) {
      const res = await fetch(
        `${API}/webmasters/v3/sites/${encodeURIComponent(property)}/searchAnalytics/query`,
        { method: "POST", headers: await headers(), body: JSON.stringify({ ...body, startRow }) },
      );
      const json = await res.json();
      if (!res.ok) throw new Error(`searchAnalytics ${res.status}: ${JSON.stringify(json)}`);
      const rows = json.rows ?? [];
      all.push(...rows);
      if (rows.length < ROW_LIMIT) return all;
    }
  }

  const base = { startDate: window.startDate, endDate: window.endDate, rowLimit: ROW_LIMIT, dataState: "final" };

  const queryRows = await searchAnalytics({ ...base, dimensions: ["page", "query"], type: "web" });
  const pageRows = await searchAnalytics({ ...base, dimensions: ["page"], type: "web" });

  await writeCsv(QUERIES_FILE, QUERIES_HEADER, queryRows.map((row) => queryRow(row, window)));
  await writeCsv(PAGES_FILE, PAGES_HEADER, pageRows.map((row) => pageRow(row, window)));
  console.log(`Search Analytics: ${queryRows.length} query rows, ${pageRows.length} page rows`);

  // Content decay: latest 28 days against the 28 days before, per page.
  const recent = windowFor(DECAY_DAYS);
  const earlierEnd = new Date(`${recent.startDate}T00:00:00Z`);
  earlierEnd.setUTCDate(earlierEnd.getUTCDate() - 1);
  const earlierStart = new Date(earlierEnd);
  earlierStart.setUTCDate(earlierStart.getUTCDate() - (DECAY_DAYS - 1));
  const pagesIn = (w) => searchAnalytics({ ...base, ...w, dimensions: ["page"], type: "web" });
  const decay = decayRows(
    await pagesIn(recent),
    await pagesIn({ startDate: isoDate(earlierStart), endDate: isoDate(earlierEnd) }),
  );
  await writeCsv(DECAY_FILE, DECAY_HEADER, decay);
  console.log(`Decay: ${decay.filter((row) => row[8]).length} of ${decay.length} pages flagged`);

  const urls = readUrls(await readFile(URLS_FILE, "utf8"));
  const inspectionRows = new Array(urls.length);

  // The inspection endpoint takes ~10 s per URL; bounded concurrency keeps the
  // run at ~2 min instead of ~9 without approaching the 2,000/day quota.
  // A failure here is recorded on the row rather than thrown: one transient 429
  // must not discard the other 57 inspections.
  async function inspect(index) {
    const url = urls[index];
    try {
      const res = await fetch(`${API}/v1/urlInspection/index:inspect`, {
        method: "POST",
        headers: await headers(),
        body: JSON.stringify({
          inspectionUrl: url,
          siteUrl: property,
          languageCode: INSPECTION_LANGUAGE,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          `HTTP ${res.status}: ${JSON.stringify(json)}` +
            (res.status === 403 ? " (the service account lacks property access)" : ""),
        );
      }
      inspectionRows[index] = inspectionRow(url, json.inspectionResult);
      console.log(`  ${json.inspectionResult?.indexStatusResult?.verdict ?? "?"} ${url}`);
    } catch (err) {
      inspectionRows[index] = [url, "ERROR", err.message, "", "", "", "", "", "", "", ""];
      console.error(`  ERROR ${url} — ${err.message}`);
    }
  }

  let cursor = 0;
  const workers = Array.from({ length: Math.min(INSPECTION_CONCURRENCY, urls.length) }, async () => {
    while (cursor < urls.length) await inspect(cursor++);
  });
  await Promise.all(workers);

  await writeCsv(INSPECTION_FILE, INSPECTION_HEADER, inspectionRows);
  console.log(`\nWrote ${QUERIES_FILE}`);
  console.log(`Wrote ${PAGES_FILE}`);
  console.log(`Wrote ${DECAY_FILE}`);
  console.log(`Wrote ${INSPECTION_FILE} (${inspectionRows.length} rows)`);

  const failed = inspectionRows.filter((row) => row[1] === "ERROR").length;
  if (failed) {
    console.error(
      `${failed} of ${inspectionRows.length} URL Inspection call(s) failed — their rows carry ` +
        `ERROR in the Verdict column and are excluded from the report's index findings.`,
    );
    // Total failure means there is no index data at all, which the report would
    // otherwise read as "nothing to report". Stop the seo:audit chain instead.
    if (failed === inspectionRows.length) process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

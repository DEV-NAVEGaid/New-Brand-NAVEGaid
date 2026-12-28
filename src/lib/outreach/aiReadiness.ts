import { randomBytes } from "node:crypto";
import { z } from "zod";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { requestScan } from "./aiEngine";
import { config } from "./config";
import { addDnc, dncHit, dncText, dncValue, loadDnc, mailProblem, storeDomain, type DncEntry } from "./doNotContact";
import { bookings, googleReady, searchConsoleSites, type Booking } from "./google";
import { normalizeHeader } from "./leads";
import { EMAIL_RE, parseDraft, POSTAL_ADDRESS, sendSmtp, toDraft } from "./outreach";
import { enrollments, errorMessage, prospectOutcome, queueEmail, saleshandyProblem, saleshandyReady, SaleshandyUnsure, type SaleshandyOutcome } from "./saleshandy";
import { readSheet, updateSheet, type SheetUpdate } from "./sheet";
import { ConflictError, type EmailDraft } from "./store";
import { findStoreBugs } from "./storeBugs";
import { aiEmailLanguage, aiPersonalLine, aiReadinessEmail, aiScore, aiScoreField } from "@/lib/email-templates/monitorlyTemplate";

/**
 * Outreach > AI readiness. Stores come from the prospects spreadsheet (AI_SHEET_URL; this admin writes back only
 * the SHEET columns below). Each store's state is a Firestore doc in ai_readiness_prospects, one per domain.
 * "Scan" asks the separate AI readiness engine (aiEngine.ts), whose report is kept in ai_readiness_reports and served
 * on this site at /ai-report/<token>. A person reviews the email and sends it. Every write is a compare-and-set on
 * updatedAt inside a transaction, as in store.ts.
 */
export type StoreStatus =
  | "new" // in the spreadsheet, not scanned yet
  | "scanning"
  | "ready" // report on /ai-report/<token>, email drafted: a person reviews and sends
  | "failed" // the engine couldn't scan it (robots.txt, too few checks, no answer): Rescan
  | "sent"
  | "skipped";

export interface StoreProspect {
  id: string;
  domain: string; // which store this is: its host without www, so a moved or edited row stays the same prospect
  fields: Record<string, string>; // the row's columns as of the last Sync (normalised headers)
  order: number; // its row in the sheet, which is ranked: Scan next goes top down
  status: StoreStatus;
  scanStartedAt: string | null;
  scannedAt: string | null;
  reportToken: string | null; // kept across rescans, so a link already sent stays valid
  reportUrl: string | null; // derived from reportToken, never stored
  reportExpiresAt: string | null;
  checksPassed: string | null; // "8/12"
  score?: number | null; // the report's 0-100 score, shown in the email; missing on scans from before 30 Nov
  lines: string[]; // the engine's personal lines, in the report's language
  foundEmail: string | null; // an address on the store's own pages, for rows without one
  email: EmailDraft | null;
  error: string | null;
  sentAt: string | null; // set before the email goes out, so a second click can't send it again
  saleshandyId: string | null;
  skipReason?: string | null; // why a skip rule (OTH-233) skipped it; null when a person did
  outcome?: SaleshandyOutcome | null; // after sending: what Saleshandy saw (checkReplies), or an opt-out marked by hand
  outcomeAt?: string | null;
  views?: ReportViews | null; // what the store did with its report since the email (recordReportView)
  single?: boolean; // added from a single check (addCheckedStore): not in the sheet, rescanned as any site
  site?: boolean; // a single check of a website that isn't a shop: the email's shop wording doesn't fit it
  pitch?: Pitch | null; // it came back after the email (OTH-237): set by a reply, or by hand for a booking or Search Console
  updatedAt: string;
}

/** Visits to a sent store's report, and clicks on its two buttons (Book a free call, Get a fix quote). */
export interface ReportViews {
  opens: number;
  firstAt: string;
  lastAt: string;
  book: number;
  quote: number;
}
export const REPORT_EVENTS = ["open", "book", "quote"] as const;
export type ReportEvent = (typeof REPORT_EVENTS)[number];

/** Came back (OTH-237): a store that answered the email, and where the deal stands. */
const PITCH_STAGES = ["new", "contacted", "proposal_sent", "won", "lost"] as const;
const CAME_BACK = ["reply", "booking", "search_console", "other"] as const;
const INTERESTS = ["fix", "seo", "both"] as const;

export interface Pitch {
  stage: (typeof PITCH_STAGES)[number];
  via: (typeof CAME_BACK)[number]; // how it first came back
  interest: (typeof INTERESTS)[number] | null; // the fix, deeper SEO work, or both
  gscReceived: boolean; // Search Console access shared
  owner: string;
  nextStep: string;
  since: string; // when it came back
}

/** A report as served on /ai-report/<token>: the engine's page and the CSP it was written for. */
interface StoredReport {
  html: string;
  csp: string;
  prospectId: string;
  expiresAt: string;
  createdAt: string;
}

type Stored = Omit<StoreProspect, "id" | "reportUrl">;
type Patch = Partial<Omit<StoreProspect, "id" | "domain" | "reportUrl" | "updatedAt">>;

const DAY_MS = 24 * 60 * 60 * 1000;
// Replies come within days of the last follow-up (day 7), so a store is read back for 30 days after it was queued.
const REPLY_WINDOW_MS = 30 * DAY_MS;
// Every store in the window is read, most recently sent first, 5 at a time (25 a day for 30 days: 750 reads, about
// a minute or two). Past this time no new read starts, so the run ends inside its 300 s route; the rest wait a run.
const REPLY_BUDGET_MS = 200_000;
const OUTCOME_SHEET: Record<SaleshandyOutcome, string> = { replied: "Replied", bounced: "Bounced", unsubscribed: "Opted out" };
const CAME_BACK_SHEET = { booking: "Booked a call", search_console: "Search Console shared" } as const;
// A scan runs in after() of a 300 s route, so one still "scanning" after this was cut off.
const SCAN_STALE_MS = 6 * 60 * 1000;
const SINCE_OVERLAP_MS = 5 * 60 * 1000; // as store.ts
const VISIT_MS = 30 * 60 * 1000; // a reload within this is the same visit
const MAX_CLICKS = 20; // per button: a script holding the link can't use up the day's Firestore writes
const ID_RE = /^[a-z0-9-]{1,200}$/;
const TOKEN_RE = /^[A-Za-z0-9_-]{22}$/; // 16 random bytes, base64url
const SHEET = {
  id: "Lead ID",
  status: "Status",
  link: "Report link",
  skipReason: "Skip reason",
  score: "AI score",
  topIssue: "Top issue",
  draft: "Email draft",
} as const;
// our write-back, not lead data
const OWN_COLUMNS = new Set(["status", "report_link", "skip_reason", "ai_score", "top_issue", "email_draft"]);
const GERMAN = new Set(["DE", "AT", "CH", "LI"]); // the engine writes these stores' report and lines in German

const stores = () => initFirebaseAdmin().collection("ai_readiness_prospects");
const reports = () => initFirebaseAdmin().collection("ai_readiness_reports");

const reportUrl = (token: string) => `${config.aiReadiness.siteUrl}/ai-report/${token}`;

/** "Health & wellness (magnesium supplements, sleep)" -> "magnesium supplements", the engine's catalog search word. */
const hintFrom = (niche: string) => niche.match(/\(([^)]+)\)/)?.[1]?.split(/,|&|\/| and | und /)[0]?.trim().slice(0, 80) ?? "";

const brandOf = (p: Pick<StoreProspect, "fields" | "domain">) => p.fields.brand?.trim() || p.fields.name?.trim() || p.domain;
const sheetEmail = (p: Pick<StoreProspect, "fields">) => p.fields.email?.trim() || p.fields.contact_email?.trim() || "";

/**
 * The skip rule (OTH-233) a store falls under, or null: its domain or address is on the do-not-contact list, it's in a
 * country we don't email, or the sheet's email isn't one valid address. `to` adds the address about to be emailed.
 * Duplicates never get this far: Sync keeps one store per domain.
 */
function ruleSkip(p: Pick<StoreProspect, "domain" | "fields">, dnc: Map<string, DncEntry>, to?: string): string | null {
  const hit = dncHit(dnc, p.domain, sheetEmail(p), to);
  if (hit) return dncText(hit);
  const country = (p.fields.country ?? "").trim().toUpperCase();
  const blocked = [...config.aiReadiness.noEmailCountries].find((code) => countryNames(code).includes(country));
  if (country && blocked) return `We don't email stores in ${blocked} (AI_NO_EMAIL_COUNTRIES)`;
  if (sheetEmail(p) && !EMAIL_RE.test(sheetEmail(p))) return `The sheet's email "${sheetEmail(p)}" isn't one valid address`;
  return null;
}

/** "DE" as the sheet may write it: the code, or the name in English or German ("GERMANY", "DEUTSCHLAND"). */
const countryNames = (code: string) =>
  [code, ...["en", "de"].map((lang) => new Intl.DisplayNames([lang], { type: "region" }).of(code) ?? "")].map((name) => name.toUpperCase());

function toStore(id: string, stored: Stored): StoreProspect {
  return { ...stored, id, reportUrl: stored.reportToken ? reportUrl(stored.reportToken) : null };
}

function withStaleCheck(p: StoreProspect): StoreProspect {
  if (p.status !== "scanning" || Date.now() - Date.parse(p.scanStartedAt ?? p.updatedAt) <= SCAN_STALE_MS) return p;
  return { ...p, status: "failed", error: "The scan didn't finish. Click Rescan to try again." };
}

type Snap = { docs: { id: string; data: () => unknown }[] };

/** Docs of one or more queries, each once, most recently updated first. */
const read = (...snaps: Snap[]) =>
  [...new Map(snaps.flatMap((s) => s.docs).map((d) => [d.id, d])).values()]
    .map((d) => withStaleCheck(toStore(d.id, d.data() as Stored)))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

/** Every store: one Firestore read each (Spark: 50k a day), so only for Sync or when viewing Not scanned. */
export async function listStores(): Promise<StoreProspect[]> {
  return read(await stores().get());
}

/**
 * Active stores only (everything except "new") plus an aggregation count of "new" stores (~1 read per 1,000 docs).
 * Cuts an AI readiness panel load from ~1,200+ reads down to ~30 reads without needing composite indexes.
 */
export async function listActiveStores(): Promise<{ stores: StoreProspect[]; newCount: number }> {
  const [activeSnap, newCountSnap] = await Promise.all([
    stores().where("status", "in", ["scanning", "ready", "failed", "sent", "skipped"]).get(),
    stores().where("status", "==", "new").count().get(),
  ]);
  return { stores: read(activeSnap), newCount: newCountSnap.data().count };
}

/** Count of unscanned ("new") stores via Firestore aggregation (~1 read per 1,000 docs). */
export async function countNewStores(): Promise<number> {
  return (await stores().where("status", "==", "new").count().get()).data().count;
}

/** A refresh: the stores written since `since` (a previous load's start), plus every scan under way. */
export async function listStoresChangedSince(since: Date): Promise<StoreProspect[]> {
  const from = new Date(since.getTime() - SINCE_OVERLAP_MS).toISOString();
  const [changed, scanning] = await Promise.all([
    stores().where("updatedAt", ">", from).get(),
    stores().where("status", "==", "scanning").get(),
  ]);
  return read(changed, scanning);
}

const storesWith = async (status: StoreStatus) => read(await stores().where("status", "==", status).get());

async function mustGet(id: string): Promise<StoreProspect> {
  if (!ID_RE.test(id)) throw new Error(`Store "${id}" not found`);
  const snap = await stores().doc(id).get();
  if (!snap.exists) throw new Error(`Store "${id}" not found`);
  return withStaleCheck(toStore(id, snap.data() as Stored));
}

/** Writes each patch only if nobody changed the store since `p` was read; null where it changed meanwhile. */
async function updateStores(changes: [StoreProspect, Patch][]): Promise<(StoreProspect | null)[]> {
  const db = initFirebaseAdmin();
  const updatedAt = new Date().toISOString();
  return Promise.all(
    changes.map(([p, patch]) =>
      db.runTransaction(async (tx) => {
        const ref = stores().doc(p.id);
        const snap = await tx.get(ref);
        if (!snap.exists || snap.get("updatedAt") !== p.updatedAt) return null;
        tx.update(ref, { ...patch, updatedAt });
        return toStore(p.id, { ...p, ...patch, updatedAt }); // toStore derives reportUrl again
      }),
    ),
  );
}

async function updateStore(p: StoreProspect, patch: Patch): Promise<StoreProspect> {
  const [updated] = await updateStores([[p, patch]]);
  if (!updated) throw new ConflictError(`${brandOf(p)} changed meanwhile (another click, person or scan). Reload and try again.`);
  return updated;
}

/** Mirrors progress into the sheet for the team. Best effort: Firestore is the record. */
async function toSheet(updates: SheetUpdate[]) {
  const sheet = config.aiReadiness.sheet;
  if (updates.length === 0 || !sheet.url || !sheet.secret) return;
  try {
    await updateSheet(updates, sheet);
  } catch (err) {
    console.error("[ai-readiness sheet] write-back failed:", err);
  }
}

const sheetStatus = (p: Pick<StoreProspect, "id" | "fields">, status: string, more: Record<string, string> = {}): SheetUpdate => ({
  id: p.fields.lead_id?.trim() || p.id,
  set: { [SHEET.status]: status, ...more },
});

/** Skips each store for its rule; the sheet gets Skipped and the reason. */
async function skipForRules(list: [StoreProspect, string][]) {
  const done = await updateStores(list.map(([p, skipReason]) => [p, { status: "skipped", skipReason }]));
  await toSheet(list.filter((_, i) => done[i]).map(([p, reason]) => sheetStatus(p, "Skipped", { [SHEET.skipReason]: reason })));
}

function sameFields(a: Record<string, string>, b: Record<string, string>) {
  const sorted = (o: Record<string, string>) => JSON.stringify(Object.entries(o).sort(([x], [y]) => x.localeCompare(y)));
  return sorted(a) === sorted(b);
}

/**
 * Sync spreadsheet: adds each store row (one per domain) and refreshes the columns of the ones known. Scans nothing.
 * The skip rules run here, so a skipped store is never scanned. A row without a site, or the same store again, gets
 * Skipped and why in the sheet, once: only while its Status is empty.
 */
export async function syncStores() {
  const [{ headers, rows }, known, dnc] = await Promise.all([readSheet(config.aiReadiness.sheet), listStores(), loadDnc()]);
  const keys = headers.map(normalizeHeader);
  const byDomain = new Map(known.map((p) => [p.domain, p]));
  const taken = new Set(known.map((p) => p.id));
  const seen = new Map<string, number>(); // domain -> the row it was first on
  const ids: SheetUpdate[] = []; // a Lead ID for each row taken that has none yet
  const notStores: SheetUpdate[] = []; // rows without a site, or the same store again
  const fresh: { id: string; stored: Stored }[] = [];
  const changed: [StoreProspect, Patch][] = [];
  for (const [index, values] of rows.entries()) {
    const row: Record<string, string> = {};
    keys.forEach((k, j) => k && !OWN_COLUMNS.has(k) && (row[k] = String(values[j] ?? "")));
    const urlKey = ["url", "website", "store_url", "domain"].find((k) => row[k]?.trim());
    const domain = urlKey ? storeDomain(row[urlKey]) : null;
    const statusCell = String(values[keys.indexOf("status")] ?? "").trim();
    if (!urlKey || !domain || seen.has(domain)) {
      if (!statusCell && Object.values(row).some((v) => v.trim())) {
        const reason = domain ? `Same store as row ${seen.get(domain)! + 2}` : "No store website in the URL column";
        notStores.push({
          row: index + 2,
          expect: { status: "", brand: row.brand ?? "", ...(urlKey ? { [urlKey]: row[urlKey] } : {}) },
          set: { [SHEET.status]: "Skipped", [SHEET.skipReason]: reason },
        });
      }
      continue;
    }
    seen.set(domain, index);
    const p = byDomain.get(domain);
    let id = p?.id;
    if (!id) {
      const base = domain.replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 190) || "store";
      id = base;
      for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
      taken.add(id);
    }
    const skipReason = ruleSkip({ domain, fields: row }, dnc);
    // A new store on a row Sync marked Skipped before (no website yet, or the same store again) isn't skipped now.
    const unskip: Record<string, string> = !p && !skipReason && statusCell ? { [SHEET.status]: "Not scanned", [SHEET.skipReason]: "" } : {};
    // By row number, so only while that row still holds this store without an id (rows can move).
    if (!row.lead_id?.trim()) {
      ids.push({ row: index + 2, expect: { lead_id: row.lead_id ?? "", [urlKey]: row[urlKey] }, set: { [SHEET.id]: id, ...unskip } });
    }
    if (!p) {
      const stored: Stored = {
        domain, fields: row, order: index, status: skipReason ? "skipped" : "new", scanStartedAt: null, scannedAt: null,
        reportToken: null, reportExpiresAt: null, checksPassed: null, lines: [], foundEmail: null, email: null, error: null,
        sentAt: null, saleshandyId: null, skipReason, updatedAt: new Date().toISOString(),
      };
      fresh.push({ id, stored });
      continue;
    }
    // Not while scanning (the scan's own write would then lose) or once sent.
    if (p.status === "scanning" || p.status === "sent") continue;
    const patch: Patch = p.order !== index || !sameFields(p.fields, row) ? { fields: row, order: index } : {};
    // A rule that applies now (a do-not-contact entry added since) skips a store that wasn't sent; a store a rule
    // skipped comes back once no rule applies (a country taken off AI_NO_EMAIL_COUNTRIES), as Restore would bring it.
    // A Skip by hand has no reason and stays.
    if (skipReason && p.status !== "skipped") Object.assign(patch, { status: "skipped", skipReason });
    else if (p.status === "skipped" && p.skipReason && !ruleSkip({ domain, fields: row }, dnc, p.foundEmail ?? undefined)) {
      Object.assign(patch, { status: p.reportToken ? "ready" : "new", skipReason: null });
    }
    if (Object.keys(patch).length) changed.push([p, patch]);
  }
  // A Sync running at the same time may have taken an id first: the next Sync adds that row.
  const added = await Promise.all(
    fresh.map(({ id, stored }) =>
      stores().doc(id).create(stored).then(() => true, (err) => {
        if ((err as { code?: number }).code === 6) return false; // ALREADY_EXISTS
        throw err;
      }),
    ),
  );
  const updated = await updateStores(changed);
  const skipped = [
    ...fresh.filter(({ stored }, i) => added[i] && stored.skipReason).map(({ id, stored }) => ({ id, ...stored })),
    ...updated.filter((u, i): u is StoreProspect => u !== null && changed[i][1].status === "skipped"),
  ];
  const restored = updated.filter((u, i): u is StoreProspect => u !== null && changed[i][1].skipReason === null);
  await toSheet([
    ...ids,
    ...notStores,
    ...skipped.map((p) => sheetStatus(p, "Skipped", { [SHEET.skipReason]: p.skipReason ?? "" })),
    ...restored.map((p) => sheetStatus(p, p.status === "ready" ? "Scanned" : "Not scanned", { [SHEET.skipReason]: "" })),
  ]);
  const count = added.filter(Boolean).length;
  return { rows: rows.length, added: count, total: known.length + count, skipped: skipped.length, restored: restored.length };
}

function claimScans(list: StoreProspect[]) {
  const scanStartedAt = new Date().toISOString();
  return updateStores(list.map((p) => [p, { status: "scanning", scanStartedAt, error: null }])).then((claimed) =>
    claimed.filter((p): p is StoreProspect => p !== null),
  );
}

/** Scan next: the next unscanned stores in sheet order, AI_SCAN_BATCH_SIZE at once. Returns them for runScan(). */
export async function scanNext(): Promise<StoreProspect[]> {
  if (!config.aiReadiness.engine.url || !config.aiReadiness.engine.secret) {
    throw new Error("The AI readiness engine isn't connected: set AI_ENGINE_URL and AI_ENGINE_SECRET");
  }
  const [scanning, waiting] = await Promise.all([storesWith("scanning"), storesWith("new")]);
  const running = scanning.filter((p) => p.status === "scanning").length;
  const slots = Math.max(0, config.aiReadiness.batchSize - running);
  if (slots === 0) throw new Error(`${running} scans are still running. Scan more once they finish.`);
  // The rules again: a do-not-contact entry added since the last Sync skips the store before it costs a scan.
  const dnc = await loadDnc();
  const ruled = waiting.map((p) => [p, ruleSkip(p, dnc)] as const);
  const skip = ruled.filter((r): r is [StoreProspect, string] => r[1] !== null);
  await skipForRules(skip);
  const next = ruled.flatMap(([p, rule]) => (rule === null ? [p] : [])).sort((a, b) => a.order - b.order).slice(0, slots);
  if (next.length === 0) {
    const why = skip.length ? ` (${skip.length} skipped by the skip rules)` : "";
    throw new Error(`No stores are waiting to be scanned${why}. Add rows to the spreadsheet and Sync.`);
  }
  const claimed = await claimScans(next);
  await toSheet(claimed.map((p) => sheetStatus(p, "Scanning")));
  return claimed;
}

/** Scan (or Rescan) one store. A rescan keeps its report link and writes a fresh email draft. */
export async function scanStore(id: string): Promise<StoreProspect> {
  const p = await mustGet(id);
  if (!["new", "ready", "failed"].includes(p.status)) throw new Error("Only a store that isn't scanning, sent or skipped can be scanned");
  if (p.sentAt) throw new Error("A send started for this store. Clear it (Allow sending again) or Skip first.");
  const rule = ruleSkip(p, await loadDnc());
  if (rule) throw new Error(`${rule}, so it isn't scanned. Skip it.`);
  const [claimed] = await claimScans([p]);
  if (!claimed) throw new ConflictError(`${brandOf(p)} changed meanwhile. Reload and try again.`);
  await toSheet([sheetStatus(claimed, "Scanning")]);
  return claimed;
}

/** Asks the engine to scan a claimed store and keeps its report. Never throws. */
export async function runScan(p: StoreProspect): Promise<void> {
  const save = async (patch: Patch, sheet: SheetUpdate) => {
    try {
      await updateStore(p, patch);
    } catch (err) {
      console.error("[ai-readiness] scan result not saved", p.id, err);
      return;
    }
    await toSheet([sheet]);
  };
  try {
    const reply = await requestScan({
      id: p.id,
      url: `https://${p.domain}/`,
      country: p.fields.country?.trim() ?? "",
      brand: brandOf(p),
      hint: p.single ? (p.fields.niche ?? "") : hintFrom(p.fields.niche ?? ""),
      ...(p.single && { any_site: true }),
      bugs: await findStoreBugs(p.domain), // first, not beside: two scans at once get rate-limited by the store
    });
    if (reply.status !== "done" || !reply.report) {
      const error = reply.status === "skipped" ? `Not scanned: ${reply.reason}.` : `The scan failed: ${reply.reason}.`;
      return await save({ status: "failed", error }, sheetStatus(p, reply.status === "skipped" ? "Not scannable" : "Scan failed"));
    }
    const token = p.reportToken ?? randomBytes(16).toString("base64url");
    const report: StoredReport = {
      html: reply.report.html,
      csp: reply.report.csp,
      prospectId: p.id,
      expiresAt: reply.report.expires_at,
      createdAt: new Date().toISOString(),
    };
    await reports().doc(token).set(report);
    const scanned = {
      status: "ready",
      scannedAt: report.createdAt,
      reportToken: token,
      reportExpiresAt: report.expiresAt,
      checksPassed: reply.checks_passed,
      score: reply.score ?? null,
      lines: reply.lines,
      foundEmail: reply.email,
      error: null,
    } satisfies Patch;
    const done = { ...p, ...scanned, reportUrl: reportUrl(token) };
    const email = draftStoreEmail(done);
    await save(
      { ...scanned, email },
      sheetStatus(p, `Scanned ${reply.checks_passed ?? ""}`.trim(), { [SHEET.link]: done.reportUrl, ...scanColumns(done, email.subject) }),
    );
  } catch (err) {
    await save({ status: "failed", error: `The scan didn't finish: ${errorMessage(err)}` }, sheetStatus(p, "Scan failed"));
  }
}

/**
 * A site from a single check (aiCheck.ts), with its report, awaiting approval like a scanned store: the same email,
 * review, skip rules and daily limit. It isn't in the sheet, so Sync leaves it alone. Added before: the same check
 * changes nothing (an edited draft stays), another check of the site replaces its report and draft until it's emailed.
 */
export async function addCheckedStore(
  check: { host: string; name: string; country: string; sells: string } & Pick<StoreProspect, "reportToken" | "reportExpiresAt" | "scannedAt" | "checksPassed" | "score" | "lines" | "foundEmail" | "site">,
): Promise<string> {
  const { host, name, country, sells, ...scanned } = check;
  const domain = storeDomain(host);
  if (!domain) throw new Error(`${host} isn't a store's website`);
  const known = `${domain} is already in the store list. Open it under Stores.`;
  const [listed] = read(await stores().where("domain", "==", domain).get());
  if (listed?.single && listed.reportToken === scanned.reportToken) return listed.id;
  if (!listed || (listed.single && !listed.sentAt && (listed.status === "ready" || listed.status === "failed"))) {
    const fields = { brand: name, url: `https://${host}/`, country, niche: sells };
    const rule = ruleSkip({ domain, fields }, await loadDnc(), scanned.foundEmail ?? undefined);
    if (rule) throw new Error(`${rule}, so it wasn't added.`);
    const stored: Stored = {
      ...scanned, domain, fields, order: 0, status: "ready", scanStartedAt: null, email: null, error: null, sentAt: null, saleshandyId: null,
      single: true, updatedAt: new Date().toISOString(),
    };
    stored.email = draftStoreEmail(toStore("", stored));
    if (listed) {
      await updateStore(listed, { ...scanned, fields, status: "ready", error: null, email: stored.email });
      return listed.id;
    }
    const id = domain.replace(/[^a-z0-9]+/g, "-");
    try {
      await stores().doc(id).create(stored);
      return id;
    } catch (err) {
      if ((err as { code?: number }).code !== 6) throw err; // 6: ALREADY_EXISTS, a second click
    }
  }
  throw new Error(known);
}

/**
 * A scan's columns in the sheet (OTH-233): the score, the line the email leads with, and the email as the Saleshandy
 * step sends it (the admin's preview, as text). An edit in the admin after the scan isn't copied back.
 */
function scanColumns(p: Pick<StoreProspect, "fields" | "domain" | "lines" | "score" | "checksPassed" | "reportUrl">, subject: string) {
  const score = p.score ?? aiScore(p.checksPassed);
  const personalLine = aiPersonalLine(p.lines);
  const { text } = aiReadinessEmail({
    storeName: brandOf(p),
    personalLine,
    reportUrl: p.reportUrl ?? "",
    score,
    language: aiEmailLanguage(p.fields.country),
    siteUrl: config.aiReadiness.siteUrl,
  });
  return { [SHEET.score]: score === null ? "" : String(score), [SHEET.topIssue]: personalLine, [SHEET.draft]: `Subject: ${subject}\n\n${text}` };
}

/**
 * First draft of the email, in the report's language: the engine's lines, the report link, then the same signature
 * and postal address as the site builder's emails. To: the sheet's Email column, else the address found on the store.
 */
export function draftStoreEmail(p: Omit<StoreProspect, "id" | "updatedAt">): EmailDraft {
  const brand = brandOf(p);
  const [passed, total] = (p.checksPassed ?? "").split("/");
  const lines = p.lines.map((line) => line.replace(/[<>]/g, ""));
  const link = p.reportUrl ?? "";
  const to = p.fields.email?.trim() || p.fields.contact_email?.trim() || p.foundEmail || "";
  const signature = ["Henry", "NAVEGaid · getnavegaid.com", "", "--", POSTAL_ADDRESS];
  // Short and about this store gets opened and answered more: "Epionce on ChatGPT" when the lead line has an assistant.
  const assistant = lines[0]?.match(/\b(ChatGPT|Perplexity|Gemini|Claude)\b/)?.[1];
  if (GERMAN.has((p.fields.country ?? "").trim().toUpperCase())) {
    return {
      to,
      subject: assistant ? `${brand} bei ${assistant}` : `Wie KI-Shopping-Assistenten ${brand} sehen`,
      body: [
        `Hallo ${brand}-Team,`,
        "",
        `KI-Shopping-Assistenten beantworten inzwischen Fragen von Käufern und schlagen Produkte vor, und sie lesen einen Shop anders als Menschen. Ich habe ${p.domain} so geprüft, wie sie es tun${passed && total ? `: ${passed} von ${total} Prüfungen bestanden` : ""}.`,
        ...lines.flatMap((line) => ["", line]),
        "",
        "Was die KI über Ihren Shop gefunden hat:",
        link,
        "",
        "Zwei Wege, wie wir helfen können: Wir beheben die Punkte aus dem Bericht für Sie, oder wir gehen mit SEO-Arbeit an den Seiten weiter, über die Ihre Käufer kommen.",
        "",
        "Für die gründlichere Version sage ich Ihnen, wie Sie uns Lesezugriff auf Ihre Google Search Console geben, damit wir mit Ihren echten Suchdaten arbeiten.",
        "",
        "Interesse? Antworten Sie einfach mit „Ja“.",
        "",
        ...signature,
      ].join("\n"),
    };
  }
  return {
    to,
    subject: assistant ? `${brand} on ${assistant}` : `How AI shopping assistants see ${brand}`,
    body: [
      `Hi ${brand} team,`,
      "",
      `AI shopping assistants now answer buyers' questions and suggest products, and they read a store differently from people. I checked ${p.domain} the way they do${passed && total ? `: ${passed} of ${total} checks passed` : ""}.`,
      ...lines.flatMap((line) => ["", line]),
      "",
      "What AI found on your store:",
      link,
      "",
      "Two ways we can help: we fix what the report lists for you, or we go further with SEO work on the pages that bring in your buyers.",
      "",
      "For the deeper version, I'll tell you how to give us read-only access to your Google Search Console, so we work from your real search data.",
      "",
      "Interested? Just reply “yes”.",
      "",
      ...signature,
    ].join("\n"),
  };
}

export async function saveStoreDraft(id: string, input: unknown) {
  const draft = toDraft(input);
  const p = await mustGet(id);
  if (p.status !== "ready") throw new Error("Only a scanned store's email can be edited");
  await updateStore(p, { email: draft });
}

/** What the real send and the test both check first: a scanned store, a live report linked in the body, a mailable To. */
async function sendable(id: string, input: unknown) {
  const draft = parseDraft(input);
  const p = await mustGet(id);
  const language = aiEmailLanguage(p.fields.country);
  const stepId = language === "de" ? config.aiReadiness.stepIdDe : config.aiReadiness.stepId;
  if (config.saleshandy.apiKey && !stepId) {
    // Not over SMTP instead: the store would get the plain draft while every other store gets the HTML email.
    throw new Error(
      language === "de"
        ? "German stores go out from the German AI readiness sequence: set SALESHANDY_AI_STEP_ID_DE."
        : "Set SALESHANDY_AI_STEP_ID to the AI readiness sequence's step.",
    );
  }
  const viaSaleshandy = saleshandyReady(stepId);
  const problem = viaSaleshandy ? saleshandyProblem(draft) : null;
  if (problem) throw new Error(problem);
  if (p.status !== "ready") throw new Error("Only scanned stores awaiting approval can be emailed");
  if (p.sentAt) {
    throw new Error(
      `This email is being sent, or a send started ${p.sentAt} and didn't finish. Reload; if this stays, check Saleshandy (or the sent mail), then use Allow sending again (or Skip if it went out).`,
    );
  }
  if (!p.reportUrl || !p.reportExpiresAt) throw new Error("This store has no report to link to");
  if (Date.parse(p.reportExpiresAt) < Date.now()) throw new Error("The report has expired. Click Rescan for a new one.");
  if (!draft.body.includes(p.reportUrl)) throw new Error("The email body must include the report link");
  const rule = ruleSkip(p, await loadDnc(), draft.to);
  if (rule) throw new Error(`${rule}. Nothing was sent; Skip this store.`);
  const noMail = await mailProblem(draft.to);
  if (noMail) throw new Error(`${noMail} Nothing was sent: put another address in To, or Skip.`);
  return { draft, p, stepId, viaSaleshandy };
}

/** Queues the email in Saleshandy's AI readiness step (its Saleshandy prospect id), else sends it over SMTP (null). */
async function deliver({ draft, p, stepId, viaSaleshandy }: Awaited<ReturnType<typeof sendable>>): Promise<string | null> {
  if (!viaSaleshandy) return sendSmtp(draft).then(() => null);
  return queueEmail(
    draft,
    {
      company: brandOf(p),
      previewUrl: p.reportUrl!,
      personalLine: aiPersonalLine(p.lines),
      // The step loads score-<this>.png: the report's own score, else (older scans) the share of checks passed.
      fields: { "AI Score": aiScoreField(p.score ?? aiScore(p.checksPassed)) },
    },
    stepId,
  );
}

/**
 * The human approval gate: queued in Saleshandy's AI readiness step for the store's language (an HTML step,
 * monitorlyTemplate.ts, filled from the fields below) when it's set up, else sent over SMTP as the plain draft.
 */
export async function sendStoreEmail(id: string, input: unknown): Promise<string> {
  const send = await sendable(id, input);
  const { draft, p, viaSaleshandy } = send;
  // ponytail: two sends in the same second can both pass; the mailbox's own daily limit in Saleshandy is the hard cap.
  const lastDay = (await stores().where("sentAt", ">", new Date(Date.now() - DAY_MS).toISOString()).get()).docs.length;
  if (lastDay >= config.aiReadiness.dailyLimit) {
    throw new Error(`${lastDay} emails went out in the last 24 hours, the daily limit (AI_DAILY_SEND_LIMIT). Send this one later.`);
  }

  // Claimed in Firestore first: of two clicks (or two admins) only one gets past this.
  const claimed = await updateStore(p, { email: draft, sentAt: new Date().toISOString() });
  let saleshandyId: string | null = null;
  try {
    saleshandyId = await deliver(send);
  } catch (err) {
    if (err instanceof SaleshandyUnsure) {
      // It may be queued: sentAt stays, so nothing is sent twice until a person has checked Saleshandy.
      const msg = `${err.message} Check whether ${draft.to} is in the Saleshandy sequence: if it is, click Skip; if not, allow sending again.`;
      await updateStore(claimed, { error: msg }).catch(() => undefined);
      throw new Error(msg);
    }
    await updateStore(claimed, { sentAt: null, error: `Not sent: ${errorMessage(err)}` }).catch(() => undefined);
    throw err;
  }
  // sentAt stays set, so a failed write here still blocks a second send.
  await updateStore(claimed, { status: "sent", error: null, saleshandyId }).catch((err) => {
    throw new Error(`The email was sent, but it wasn't recorded (${errorMessage(err)}). Don't send it again; click Skip.`);
  });
  await toSheet([sheetStatus(p, `Sent ${new Date().toISOString().slice(0, 10)}`)]);
  return viaSaleshandy
    ? "Queued in Saleshandy: it goes out from the sequence's mailbox in its next sending window."
    : "Email sent.";
}

/**
 * The store's email exactly as it would go out, to another inbox: to check it before the real one, or to demo it.
 * The store stays unsent (no status, sheet row or daily count), so Approve & send still sends the real email later.
 * Never to the store itself: that would be the real email without the record that stops a second one.
 */
export async function sendTestEmail(id: string, input: unknown): Promise<string> {
  const send = await sendable(id, input);
  const { draft, p, viaSaleshandy } = send;
  const own = [p.domain, sheetEmail(p), p.foundEmail].filter((v): v is string => Boolean(v)).map((v) => [v.toLowerCase(), v] as const);
  if (dncHit(new Map(own), draft.to)) {
    throw new Error(`${draft.to} is ${brandOf(p)}'s own address. A test goes to your own inbox; the store's email goes out with Approve & send.`);
  }
  // Saleshandy emails an address once (queueEmail): said here for a test, where "Skip this prospect" would be wrong.
  if (viaSaleshandy && (await enrollments(draft.to)).length) {
    throw new Error(`Saleshandy already has ${draft.to}, and it emails an address once. Test with another, e.g. name+2@ (Gmail delivers it to name@).`);
  }
  try {
    await deliver(send);
  } catch (err) {
    if (err instanceof SaleshandyUnsure) throw new Error(`${err.message} Check ${draft.to}'s inbox or Saleshandy before testing again.`);
    throw err;
  }
  return viaSaleshandy
    ? `Test queued in Saleshandy for ${draft.to}: it arrives in the sequence's next sending window. ${brandOf(p)} stays unsent.`
    : `Test sent to ${draft.to}. ${brandOf(p)} stays unsent.`;
}

/**
 * Reads back from Saleshandy what became of each store queued in the last 30 days (Starter has no webhooks). A bounce
 * puts the address on the do-not-contact list, an unsubscribe the store's domain; a reply marks the store Replied.
 * A store with an outcome isn't read again. Runs from the panel (Check replies) and daily (api/cron/ai-readiness-replies).
 */
export async function checkReplies() {
  if (!config.saleshandy.apiKey) throw new Error("Saleshandy isn't connected: set SALESHANDY_API_KEY");
  const since = new Date(Date.now() - REPLY_WINDOW_MS).toISOString();
  const queued = (await storesWith("sent"))
    .filter((p) => p.saleshandyId && !p.outcome && (p.sentAt ?? "") > since)
    .sort((a, b) => (b.sentAt ?? "").localeCompare(a.sentAt ?? ""));
  const found = { checked: 0, replied: 0, bounced: 0, unsubscribed: 0, failed: 0 };
  const deadline = Date.now() + REPLY_BUDGET_MS;
  for (let i = 0; i < queued.length && Date.now() < deadline; i += 5) {
    await Promise.all(
      queued.slice(i, i + 5).map(async (p) => {
        try {
          const outcome = await prospectOutcome(p.saleshandyId!);
          found.checked++;
          if (!outcome) return;
          await recordOutcome(p, outcome);
          found[outcome]++;
        } catch (err) {
          found.failed++; // read again next time
          console.error("[ai-readiness] reply check failed", p.id, errorMessage(err));
        }
      }),
    );
  }
  return found;
}

/**
 * SQA outbound (MAS-549) and AI readiness send separate reports but share the do-not-contact list, so no store gets
 * both emails (MAS-548, decided 4 Dec 2026). Before an SQA batch goes out, its stores go on the list as "sqa": Sync,
 * Scan and Approve & send here then leave them alone. A store already on the list for another reason, or already
 * emailed by AI readiness, isn't added and comes back in `blocked`: SQA doesn't email it either.
 */
export async function claimForSqa(values: string[], note = "") {
  const [dnc, sent] = await Promise.all([loadDnc(), stores().where("sentAt", ">", "").get().then((snap) => read(snap))]);
  const emailed = new Map<string, string>(); // the store's domain and the To address -> the day AI readiness sent
  for (const p of sent) for (const key of [p.domain, p.email?.to]) if (key) emailed.set(key.toLowerCase(), p.sentAt!.slice(0, 10));
  // dncHit looks up (an address is covered by its domain); a claimed domain must also see what sits under it:
  // owner@shop.de opted out, or AI readiness emailed eu.shop.de.
  const under = <T>(list: Map<string, T>, domain: string) =>
    domain.includes("@") ? [] : [...list].filter(([key]) => key.endsWith(`@${domain}`) || key.endsWith(`.${domain}`)).map(([, v]) => v);
  const fresh: string[] = [];
  const result = { added: [] as string[], kept: [] as string[], blocked: [] as string[], invalid: [] as string[] };
  for (const input of values) {
    const value = dncValue(input);
    if (!value) {
      if (input.trim()) result.invalid.push(input.trim());
      continue;
    }
    const hits = [dncHit(dnc, value), ...under(dnc, value)].filter((e): e is DncEntry => e !== null);
    const block = hits.find((e) => e.reason !== "sqa");
    const sentOn = dncHit(emailed, value) ?? under(emailed, value)[0];
    if (block) result.blocked.push(`${value} (${dncText(block)}${block.value === value ? "" : `, ${block.value}`})`);
    else if (sentOn) result.blocked.push(`${value} (AI readiness emailed it on ${sentOn})`);
    else if (hits.length) result.kept.push(value);
    else fresh.push(value);
  }
  result.added = (await addDnc(fresh, "sqa", note)).added;
  return result;
}

const newPitch = (via: Pitch["via"]): Pitch => ({
  stage: "new",
  via,
  interest: null,
  gscReceived: via === "search_console",
  owner: "",
  nextStep: "",
  since: new Date().toISOString(),
});

async function recordOutcome(p: StoreProspect, outcome: SaleshandyOutcome) {
  if (outcome === "bounced" && p.email?.to) await addDnc([p.email.to], "bounced", "Bounced in Saleshandy");
  if (outcome === "unsubscribed") await addDnc([p.domain], "opt-out", "Unsubscribed in Saleshandy");
  // A reply puts the store in Came back by itself; one marked there by hand already keeps its details.
  const pitch = outcome === "replied" ? { pitch: p.pitch ?? newPitch("reply") } : {};
  await updateStore(p, { outcome, outcomeAt: new Date().toISOString(), ...pitch });
  await toSheet([sheetStatus(p, OUTCOME_SHEET[outcome])]);
}

/**
 * Which emailed stores came back by a booked call or a Search Console share, from what Google shows (google.ts).
 * A booking counts when the guest is the address the email went to, or at the store's own domain, and it was made
 * after the email; a gmail.com guest only by exact address. A Search Console property counts for its domain and
 * the store's subdomains. Bounced and opted-out stores stay out; one already marked isn't marked again.
 */
export function cameBackFrom(sent: StoreProspect[], booked: Booking[], shared: string[]) {
  return sent.flatMap((p) => {
    if (p.status !== "sent" || !p.sentAt || p.outcome === "bounced" || p.outcome === "unsubscribed") return [];
    const to = p.email?.to.trim().toLowerCase();
    const call = !p.pitch && booked.some((b) => b.created > p.sentAt! && (b.email === to || b.email.split("@")[1] === p.domain));
    const gsc = !p.pitch?.gscReceived && shared.some((site) => site === p.domain || p.domain.endsWith(`.${site}`));
    return call || gsc ? [{ p, via: call ? ("booking" as const) : ("search_console" as const), gsc }] : [];
  });
}

/**
 * Came back without anyone entering it (OTH-237): calls booked on the Google calendar and Search Console shares,
 * for the stores emailed in the last 30 days (Search Console: any emailed store). Null when Google isn't set up.
 * Runs with Check replies, from the panel and daily.
 */
export async function checkCameBack() {
  if (!googleReady()) return null;
  const since = new Date(Date.now() - REPLY_WINDOW_MS).toISOString();
  const sent = await storesWith("sent");
  const [booked, shared] = await Promise.all([bookings(since), searchConsoleSites()]);
  const found = { booked: 0, shared: 0 };
  for (const { p, via, gsc } of cameBackFrom(sent, booked, shared)) {
    const pitch = p.pitch ?? newPitch(via);
    await updateStore(p, { pitch: { ...pitch, gscReceived: pitch.gscReceived || gsc } });
    await toSheet([sheetStatus(p, CAME_BACK_SHEET[via])]);
    if (via === "booking") found.booked++;
    if (gsc) found.shared++;
  }
  return found;
}

/** The store asked not to be emailed again (a "stop" reply): its domain goes on the do-not-contact list. */
export async function optOutStore(id: string) {
  const p = await mustGet(id);
  if (p.status !== "sent") throw new Error("Only a store that was emailed can opt out. Skip it, or add it to Do not contact.");
  if (p.outcome === "unsubscribed") throw new Error(`${brandOf(p)} has opted out already`);
  await addDnc([p.domain], "opt-out", "Asked not to be emailed");
  await updateStore(p, { outcome: "unsubscribed", outcomeAt: new Date().toISOString() });
  await toSheet([sheetStatus(p, OUTCOME_SHEET.unsubscribed)]);
}

const pitchSchema = z
  .object({
    stage: z.enum(PITCH_STAGES),
    via: z.enum(CAME_BACK),
    interest: z.enum(INTERESTS).nullable(),
    gscReceived: z.boolean(),
    owner: z.string().trim().max(80),
    nextStep: z.string().trim().max(500),
  })
  .partial()
  .strict();

/**
 * Came back: marks a sent store as come back (a booking, a Search Console share, a reply Check replies hasn't seen
 * yet) or changes where it stands. Opt-outs and bounces stay out.
 */
export async function updatePitch(id: string, input: unknown) {
  const parsed = pitchSchema.safeParse(input);
  if (!parsed.success) throw new Error("Those follow-up details aren't valid");
  const p = await mustGet(id);
  if (p.status !== "sent") throw new Error("Only a store that was emailed can come back");
  if (p.outcome === "bounced" || p.outcome === "unsubscribed") {
    throw new Error(`${brandOf(p)} ${p.outcome === "bounced" ? "bounced" : "opted out"}, so it stays out of Came back`);
  }
  await updateStore(p, { pitch: { ...(p.pitch ?? newPitch(parsed.data.via ?? "other")), ...parsed.data } });
}

/** After a send that didn't finish: a person checked and it didn't go out. */
export async function unblockStoreSend(id: string) {
  const p = await mustGet(id);
  if (p.status !== "ready" || !p.sentAt) throw new Error("No unfinished send to clear");
  await updateStore(p, { sentAt: null });
}

export async function skipStore(id: string) {
  const p = await mustGet(id);
  if (p.status === "sent") throw new Error(`${brandOf(p)} was already contacted`);
  if (p.status === "scanning") throw new Error("Wait for the scan to finish first");
  await updateStore(p, { status: "skipped", skipReason: null });
  await toSheet([sheetStatus(p, "Skipped", { [SHEET.skipReason]: "Skipped by hand" })]);
}

export async function restoreStore(id: string) {
  const p = await mustGet(id);
  if (p.status !== "skipped") throw new Error("Only skipped stores can be restored");
  const rule = ruleSkip(p, await loadDnc());
  if (rule) throw new Error(`${rule}, so it stays skipped.`);
  const status = p.reportToken ? "ready" : "new";
  await updateStore(p, { status, skipReason: null });
  await toSheet([sheetStatus(p, status === "ready" ? "Scanned" : "Not scanned", { [SHEET.skipReason]: "" })]);
}

/** Takes the report offline for good (the store asked, or it shouldn't be public). The store is skipped. */
export async function takeDownReport(id: string) {
  const p = await mustGet(id);
  if (!p.reportToken) throw new Error("This store has no report online");
  if (p.status === "scanning") throw new Error("Wait for the scan to finish first");
  await reports().doc(p.reportToken).delete();
  await updateStore(p, { reportToken: null, reportExpiresAt: null, status: p.status === "sent" ? "sent" : "skipped" });
  await toSheet([sheetStatus(p, p.status === "sent" ? "Sent, report taken down" : "Report taken down", { [SHEET.link]: "" })]);
}

/** A report for /ai-report/<token>, or null when there is none. */
export async function getReport(token: string): Promise<StoredReport | null> {
  if (!TOKEN_RE.test(token)) return null;
  const snap = await reports().doc(token).get();
  return snap.exists ? (snap.data() as StoredReport) : null;
}

/**
 * The report page says it was read (reportViews.ts). Counted only once the store was emailed, so our own checks before
 * that don't count. It moves updatedAt, so the admin list's next refresh shows it. If the store changes at the same
 * moment, this one visit is lost.
 */
export async function recordReportView(token: string, event: ReportEvent): Promise<void> {
  if (!TOKEN_RE.test(token)) return;
  const [p] = read(await stores().where("reportToken", "==", token).get()); // one store per token
  if (p?.status !== "sent") return;
  const now = new Date().toISOString();
  const views = p.views ?? { opens: 0, firstAt: now, lastAt: now, book: 0, quote: 0 };
  if (event === "open") {
    if (views.opens > 0 && Date.now() - Date.parse(views.lastAt) < VISIT_MS) return;
    await updateStores([[p, { views: { ...views, opens: views.opens + 1, lastAt: now } }]]);
  } else if (views[event] < MAX_CLICKS) {
    await updateStores([[p, { views: { ...views, [event]: views[event] + 1, lastAt: now } }]]);
  }
}

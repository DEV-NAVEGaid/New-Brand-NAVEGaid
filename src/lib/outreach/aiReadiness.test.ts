import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Settings are read once at import, so they go in before anything loads.
vi.hoisted(() => {
  Object.assign(process.env, {
    AI_SHEET_URL: "https://ai-sheet.test/exec",
    AI_SHEET_SECRET: "sheet-secret",
    AI_ENGINE_URL: "https://ai-engine.test",
    AI_ENGINE_SECRET: "engine-secret",
    AI_SCAN_BATCH_SIZE: "2",
    NEXT_PUBLIC_SITE_URL: "https://www.navegaid.com",
    SMTP_HOST: "smtp.test",
    EMAIL_FROM: "hello@example.com",
    AI_NO_EMAIL_COUNTRIES: "NONE", // the default skips AT/CH/LI; these tests add a country where they need one
  });
});

const stores = vi.hoisted(() => new Map<string, Record<string, unknown>>());
const reports = vi.hoisted(() => new Map<string, Record<string, unknown>>());
const dncDocs = vi.hoisted(() => new Map<string, Record<string, unknown>>());
// A domain's DNS answer for its MX records: an error code, "NULL" (a null MX), else one mail server.
const mx = vi.hoisted(() => new Map<string, string>());
vi.mock("node:dns/promises", () => ({
  resolveMx: async (domain: string) => {
    const answer = mx.get(domain);
    if (answer === "NULL") return [{ exchange: "", priority: 0 }];
    if (answer) throw Object.assign(new Error(answer), { code: answer });
    return [{ exchange: `mx.${domain}`, priority: 10 }];
  },
}));
const mail = vi.hoisted(() => ({ sent: [] as { to: string; text: string }[] }));
const net = vi.hoisted(() => ({
  headers: [] as string[],
  rows: [] as string[][],
  updates: [] as unknown[], // what the admin wrote back to the sheet
  scans: [] as { id: string; url: string; country: string; brand: string; hint: string; bugs: unknown }[],
  reply: {} as Record<string, unknown>, // what the engine answers
  signed: [] as boolean[],
  histories: {} as Record<string, unknown[]>, // Saleshandy's sequence histories, by prospect id
}));

// Firestore as Maps: enough of the Admin SDK for aiReadiness.ts (get, where, create, set, delete, transactions).
vi.mock("@/lib/firebase/admin", () => {
  const collectionOf = (docs: Map<string, Record<string, unknown>>) => {
    const snap = (id: string) => {
      const data = docs.get(id);
      return { id, exists: data !== undefined, data: () => structuredClone(data), get: (field: string) => data?.[field] };
    };
    const ref = (id: string) => ({
      get: async () => snap(id),
      create: async (data: Record<string, unknown>) => {
        if (docs.has(id)) throw Object.assign(new Error("already exists"), { code: 6 });
        docs.set(id, structuredClone(data));
      },
      update: (data: Record<string, unknown>) => docs.set(id, { ...docs.get(id), ...structuredClone(data) }),
      set: async (data: Record<string, unknown>) => void docs.set(id, structuredClone(data)),
      delete: async () => void docs.delete(id),
    });
    const query = (keep: (data: Record<string, unknown>) => boolean) => ({
      get: async () => ({ docs: [...docs].filter(([, data]) => keep(data)).map(([id]) => snap(id)) }),
    });
    return {
      ...query(() => true),
      where: (field: string, op: "==" | ">", value: string) =>
        query((data) => (op === "==" ? data[field] === value : typeof data[field] === "string" && data[field] > value)),
      doc: ref,
    };
  };
  const collections = {
    ai_readiness_prospects: collectionOf(stores),
    ai_readiness_reports: collectionOf(reports),
    ai_readiness_dnc: collectionOf(dncDocs),
  };
  type Ref = ReturnType<(typeof collections)["ai_readiness_prospects"]["doc"]>;
  const tx = { get: (r: Ref) => r.get(), update: (r: Ref, data: Record<string, unknown>) => r.update(data) };
  return {
    initFirebaseAdmin: () => ({
      collection: (name: keyof typeof collections) => collections[name],
      runTransaction: (fn: (t: typeof tx) => unknown) => fn(tx),
    }),
  };
});

// Saleshandy's import is tested with the outreach pipeline; here only what the AI readiness step is given.
const queued = vi.hoisted(() => [] as { fields?: Record<string, string> }[]);
vi.mock("./saleshandy", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./saleshandy")>()),
  queueEmail: async (_draft: unknown, details: { fields?: Record<string, string> }) => (queued.push(details), `sh-${queued.length}`),
}));

// The store-bug scan reads the live store (storeBugs.test.ts covers what it reports).
const BUGS = { pages: 9, found: [{ id: "link.internal.404", count: 2, example: "https://shop.example/gone" }] };
vi.mock("./storeBugs", () => ({ findStoreBugs: async () => BUGS }));

vi.mock("nodemailer", () => ({
  default: { createTransport: () => ({ sendMail: async (message: { to: string; text: string }) => void mail.sent.push(message) }) },
}));

// The prospects sheet's Apps Script and the AI readiness engine.
vi.stubGlobal("fetch", async (input: string | URL, init?: RequestInit) => {
  const url = String(input);
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  if (url === "https://ai-sheet.test/exec") {
    const req = JSON.parse(String(init?.body));
    if (req.secret !== "sheet-secret") return json({ error: "Wrong secret" });
    if (req.action === "update") {
      net.updates.push(...req.updates);
      return json({ results: req.updates.map(() => true) });
    }
    return json({ headers: net.headers, rows: net.rows });
  }
  if (url === "https://ai-engine.test/v1/scan") {
    const body = String(init?.body);
    const headers = new Headers(init?.headers);
    net.signed.push(headers.get("x-signature") === sign(headers.get("x-timestamp") ?? "", body, "engine-secret"));
    const req = JSON.parse(body);
    net.scans.push(req);
    return json({ id: req.id, ...net.reply });
  }
  const history = url.match(/^https:\/\/open-api\.saleshandy\.com\/v1\/prospects\/([^/]+)\/minimal\/sequences$/);
  if (history) return json({ payload: net.histories[decodeURIComponent(history[1])] ?? [] });
  return new Response("not found", { status: 404 });
});

import { sign } from "./siteEngine";
import { config } from "./config";
import {
  addCheckedStore,
  cameBackFrom,
  checkReplies,
  claimForSqa,
  draftStoreEmail,
  getReport,
  listStores,
  optOutStore,
  restoreStore,
  runScan,
  scanNext,
  scanStore,
  sendStoreEmail,
  sendTestEmail,
  skipStore,
  syncStores,
  takeDownReport,
  updatePitch,
} from "./aiReadiness";
import type { StoreProspect } from "./aiReadiness";
import { addDnc, dncHit, dncValue, mailProblem, storeDomain, type DncEntry } from "./doNotContact";
import { GET as serveReport } from "@/app/ai-report/[token]/route";
import { POST as reportSeen } from "@/app/ai-report/[token]/seen/route";

const CSP = "default-src 'none'; script-src 'sha256-abc='; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const done = (over: Record<string, unknown> = {}) => ({
  status: "done",
  reason: "",
  report: { html: "<!doctype html><title>Report</title>", csp: CSP, expires_at: new Date(Date.now() + 90 * 86_400_000).toISOString() },
  email: "office@derhundling.de",
  lines: ["„PowerBox“ hat eine Bewertung in den strukturierten Daten."],
  checks_passed: "11/12",
  ...over,
});
const HEADERS = ["Rank", "Brand", "URL", "Country", "Niche", "Email", "Outreach angle (DE for DACH / EN for UK…)"];

beforeEach(() => {
  stores.clear();
  reports.clear();
  dncDocs.clear();
  mx.clear();
  mail.sent = [];
  queued.length = 0;
  net.headers = HEADERS;
  net.rows = [
    ["1", "Der Hundling", "https://www.derhundling.de/", "DE", "Pets (dog food, treats)", "", "Angle one"],
    ["2", "Epionce", "epionce.com", "US", "Skincare", "hello@epionce.com", "Angle two"],
    ["3", "Duplicate", "https://derhundling.de/shop", "DE", "", "", ""], // the same store again
    ["4", "No site", "", "UK", "", "", ""],
  ];
  net.updates = [];
  net.scans = [];
  net.signed = [];
  net.histories = {};
  net.reply = done();
});

const token = (p: { reportUrl: string | null }) => p.reportUrl!.split("/").at(-1)!;
const get = (t: string) => serveReport(new Request(`https://www.navegaid.com/ai-report/${t}`), { params: Promise.resolve({ token: t }) });

const seen = (t: string, e: string) =>
  reportSeen(new Request(`https://www.navegaid.com/ai-report/${t}/seen?e=${e}`, { method: "POST" }), { params: Promise.resolve({ token: t }) });

describe("AI readiness report views", () => {
  const T = "v".repeat(22);
  const views = () => stores.get("shop-com")!.views as Record<string, unknown> | undefined;
  const age = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
  beforeEach(() => void stores.set("shop-com", { domain: "shop.com", fields: {}, status: "sent", reportToken: T, updatedAt: "2026-12-01T00:00:00.000Z" }));

  it("counts a visit once, a later one again, and clicks on each button", async () => {
    expect((await seen(T, "open")).status).toBe(204);
    await seen(T, "open"); // a reload
    expect(views()).toMatchObject({ opens: 1, book: 0, quote: 0 });
    expect(stores.get("shop-com")!.updatedAt).not.toBe("2026-12-01T00:00:00.000Z"); // the list's next refresh reads it
    stores.set("shop-com", { ...stores.get("shop-com"), views: { ...views(), lastAt: age(31) } });
    await seen(T, "open");
    await seen(T, "book");
    await seen(T, "quote");
    expect(views()).toMatchObject({ opens: 2, book: 1, quote: 1 });
  });

  it("counts nothing before the email, for another token or another event, and stops at 20 clicks", async () => {
    await seen(T, "delete");
    await seen("w".repeat(22), "open");
    await seen("../../etc", "open");
    stores.set("shop-com", { ...stores.get("shop-com"), status: "ready" });
    await seen(T, "open");
    expect(views()).toBeUndefined();
    stores.set("shop-com", { ...stores.get("shop-com"), status: "sent" });
    for (let i = 0; i < 25; i++) await seen(T, "book");
    expect(views()).toMatchObject({ opens: 0, book: 20 });
  });

  it("serves the report with its script allowed by hash, and only reports back to this site", async () => {
    reports.set(T, { html: "<html><body><p>Report</p></body></html>", csp: CSP, expiresAt: age(-60) });
    const res = await get(T);
    const html = await res.text();
    const script = html.match(/<script>(.*)<\/script><\/body>/)![1];
    const csp = res.headers.get("content-security-policy")!;
    expect(csp).toContain(`script-src 'sha256-${createHash("sha256").update(script).digest("base64")}' 'sha256-abc='`);
    expect(csp).toContain("; connect-src https://www.navegaid.com; sandbox allow-scripts");
  });
});

describe("AI readiness", () => {
  it("reads a store's domain from what the sheet has in its URL column", () => {
    expect(storeDomain("https://www.Shop.de/de/")).toBe("shop.de");
    expect(storeDomain("shop.example.co.uk")).toBe("shop.example.co.uk");
    expect(storeDomain("not a site")).toBeNull();
    expect(storeDomain("")).toBeNull();
  });

  it("syncs one store per domain, writes Lead IDs by row, and scans nothing", async () => {
    expect(await syncStores()).toEqual({ rows: 4, added: 2, total: 2, skipped: 0, restored: 0 });
    const list = await listStores();
    expect(list.map((p) => [p.id, p.domain, p.status, p.order]).sort()).toEqual([
      ["derhundling-de", "derhundling.de", "new", 0],
      ["epionce-com", "epionce.com", "new", 1],
    ]);
    expect(net.updates).toEqual([
      { row: 2, expect: { lead_id: "", url: "https://www.derhundling.de/" }, set: { "Lead ID": "derhundling-de" } },
      { row: 3, expect: { lead_id: "", url: "epionce.com" }, set: { "Lead ID": "epionce-com" } },
      // Rows that aren't a store of their own get a status too (only while their Status cell is empty).
      {
        row: 4,
        expect: { status: "", brand: "Duplicate", url: "https://derhundling.de/shop" },
        set: { Status: "Skipped", "Skip reason": "Same store as row 2" },
      },
      { row: 5, expect: { status: "", brand: "No site" }, set: { Status: "Skipped", "Skip reason": "No store website in the URL column" } },
    ]);
    expect(net.scans).toEqual([]);
    expect(await syncStores()).toEqual({ rows: 4, added: 0, total: 2, skipped: 0, restored: 0 }); // again: nothing new

    // The row without a site gets one: it's a new store now, and the Skipped that Sync wrote there goes.
    net.headers = [...HEADERS, "Status", "Skip reason"];
    net.rows = net.rows.map((r) => [...r, "", ""]);
    net.rows[3] = ["4", "No site", "nosite.co.uk", "UK", "", "", "", "Skipped", "No store website in the URL column"];
    net.updates = [];
    expect(await syncStores()).toMatchObject({ added: 1, skipped: 0 });
    expect(net.updates).toContainEqual({
      row: 5,
      expect: { lead_id: "", url: "nosite.co.uk" },
      set: { "Lead ID": "nosite-co-uk", Status: "Not scanned", "Skip reason": "" },
    });
  });

  it("the do-not-contact list covers a domain's subdomains and its addresses", () => {
    const entry = (value: string): [string, DncEntry] => [value, { value, reason: "client", note: "", addedAt: "" }];
    const list = new Map([entry("shop.de"), entry("a@b.com")]);
    expect(dncHit(list, "eu.shop.de")?.value).toBe("shop.de");
    expect(dncHit(list, null, "Owner@Shop.de")?.value).toBe("shop.de");
    expect(dncHit(list, "notshop.de")).toBeNull();
    expect(dncHit(list, "b.com")).toBeNull();
    expect(dncHit(list, "b.com", "A@B.com")?.value).toBe("a@b.com");
    expect(dncValue(" https://www.Shop.de/x ")).toBe("shop.de");
    expect(dncValue("Owner@Shop.de")).toBe("owner@shop.de");
    expect(dncValue("two@a.de, three@a.de")).toBeNull();
    // Two columns pasted from a sheet: the URL parser would drop the tab and read "acmeacme.de".
    expect(dncValue("Acme\tacme.de")).toBeNull();
  });

  it("an address whose domain takes no mail is caught before sending; a DNS hiccup isn't", async () => {
    mx.set("gone.test", "ENOTFOUND");
    mx.set("nomx.de", "ENODATA");
    mx.set("nullmx.de", "NULL");
    mx.set("slow.de", "ETIMEOUT");
    expect(await mailProblem("a@gone.test")).toMatch(/doesn't exist/);
    expect(await mailProblem("a@nomx.de")).toMatch(/no mail server/);
    expect(await mailProblem("a@nullmx.de")).toMatch(/takes no email/);
    expect(await mailProblem("a@slow.de")).toBeNull();
    expect(await mailProblem("a@fine.de")).toBeNull();
  });

  it("skip rules at Sync: a do-not-contact store, a country we don't email and a bad sheet email are skipped, never scanned", async () => {
    await addDnc(["epionce.com"], "client");
    net.rows.push(["5", "Bad Mail", "badmail.co.uk", "UK", "", "sales at badmail", ""], ["6", "Swiss", "swiss.ch", "Schweiz", "", "", ""]); // a country by its name
    config.aiReadiness.noEmailCountries.add("CH");
    try {
      expect(await syncStores()).toMatchObject({ added: 4, skipped: 3 });
      const list = await listStores();
      expect(Object.fromEntries(list.map((p) => [p.id, [p.status, p.skipReason]]))).toEqual({
        "derhundling-de": ["new", null],
        "epionce-com": ["skipped", "On the do-not-contact list (client)"],
        "badmail-co-uk": ["skipped", 'The sheet\'s email "sales at badmail" isn\'t one valid address'],
        "swiss-ch": ["skipped", "We don't email stores in CH (AI_NO_EMAIL_COUNTRIES)"],
      });
      expect(net.updates).toContainEqual({ id: "epionce-com", set: { Status: "Skipped", "Skip reason": "On the do-not-contact list (client)" } });
      expect((await scanNext()).map((p) => p.id)).toEqual(["derhundling-de"]);
      await expect(restoreStore("epionce-com")).rejects.toThrow(/stays skipped/);
    } finally {
      config.aiReadiness.noEmailCountries.delete("CH");
    }
  });

  it("a store a country rule skipped comes back at Sync once the country is emailed; a Skip by hand stays", async () => {
    net.rows.push(["6", "Swiss", "swiss.ch", "Schweiz", "", "", ""]);
    config.aiReadiness.noEmailCountries.add("CH");
    try {
      expect(await syncStores()).toMatchObject({ skipped: 1, restored: 0 });
    } finally {
      config.aiReadiness.noEmailCountries.delete("CH");
    }
    await skipStore("derhundling-de");
    expect(await syncStores()).toMatchObject({ skipped: 0, restored: 1 });
    const list = await listStores();
    expect(list.find((p) => p.id === "swiss-ch")).toMatchObject({ status: "new", skipReason: null });
    expect(list.find((p) => p.id === "derhundling-de")).toMatchObject({ status: "skipped", skipReason: null });
    expect(net.updates).toContainEqual({ id: "swiss-ch", set: { Status: "Not scanned", "Skip reason": "" } });
  });

  it("an entry added after Sync skips the store at Scan next; a listed address or one without mail server isn't sent", async () => {
    await syncStores();
    await addDnc(["https://www.derhundling.de/"], "opt-out", "replied stop");
    const started = await scanNext();
    expect(started.map((p) => p.id)).toEqual(["epionce-com"]);
    expect((await listStores()).find((p) => p.id === "derhundling-de")).toMatchObject({
      status: "skipped",
      skipReason: "On the do-not-contact list (opt-out: replied stop)",
    });
    await expect(scanStore("derhundling-de")).rejects.toThrow(/Only a store that isn't/);

    await runScan(started[0]);
    const ready = (await listStores()).find((p) => p.id === "epionce-com")!;
    mx.set("epionce.com", "ENODATA");
    await expect(sendStoreEmail(ready.id, ready.email)).rejects.toThrow(/no mail server/);
    mx.delete("epionce.com");
    expect(await addDnc(["Hello@Epionce.com", "not an address"], "bounced")).toEqual({ added: ["hello@epionce.com"], invalid: ["not an address"] });
    await expect(sendStoreEmail(ready.id, ready.email)).rejects.toThrow(/do-not-contact list \(bounced\)/);
    expect(mail.sent).toHaveLength(0);
    // A second add keeps the first reason.
    await addDnc(["epionce.com"], "client");
    await addDnc(["epionce.com"], "manual");
    expect(dncDocs.get("epionce.com")).toMatchObject({ reason: "client" });
  });

  it("scans top down, keeps the report, drafts the email in the report's language, and serves the report sandboxed", async () => {
    await syncStores();
    const started = await scanNext();
    expect(started.map((p) => p.id)).toEqual(["derhundling-de", "epionce-com"]);
    await Promise.all(started.map(runScan));

    expect(net.signed).toEqual([true, true]);
    expect(net.scans[0]).toEqual({ id: "derhundling-de", url: "https://derhundling.de/", country: "DE", brand: "Der Hundling", hint: "dog food", bugs: BUGS });
    const de = (await listStores()).find((p) => p.id === "derhundling-de")!;
    expect(de).toMatchObject({ status: "ready", checksPassed: "11/12", foundEmail: "office@derhundling.de" });
    expect(de.reportUrl).toMatch(/^https:\/\/www\.navegaid\.com\/ai-report\/[A-Za-z0-9_-]{22}$/);
    // No email in the sheet: the one found on the store's pages; German for a German store.
    expect(de.email!.to).toBe("office@derhundling.de");
    expect(de.email!.subject).toBe("Wie KI-Shopping-Assistenten Der Hundling sehen");
    expect(de.email!.body).toContain(`11 von 12 Prüfungen bestanden`);
    expect(de.email!.body).toContain(de.reportUrl!);
    expect(de.email!.body).toContain("„PowerBox“ hat eine Bewertung");
    const en = (await listStores()).find((p) => p.id === "epionce-com")!;
    expect(en.email!.to).toBe("hello@epionce.com"); // the sheet's address wins
    expect(en.email!.subject).toBe("How AI shopping assistants see Epionce");
    // The sheet gets the score (11/12 checks without the engine's own), the email's lead line and the email itself.
    const updates = net.updates as { id: string; set: Record<string, string> }[];
    const row = updates.find((u) => u.id === "derhundling-de" && u.set.Status === "Scanned 11/12")!;
    expect(row.set).toMatchObject({ "Report link": de.reportUrl, "AI score": "92", "Top issue": "„PowerBox“ hat eine Bewertung in den strukturierten Daten." });
    expect(row.set["Email draft"]).toMatch(/^Subject: Wie KI-Shopping-Assistenten Der Hundling sehen\n\n/);
    expect(row.set["Email draft"]).toContain(de.reportUrl!);

    const res = await get(token(de));
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("<!doctype html><title>Report</title>");
    expect(res.headers.get("content-security-policy")).toBe(`${CSP}; sandbox allow-scripts allow-modals allow-popups allow-popups-to-escape-sandbox`);
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect((await get("A".repeat(22))).status).toBe(404);
    expect((await get("../../etc")).status).toBe(404);
  });

  it("a rescan keeps the link; an expired report answers 410; a taken-down one 404", async () => {
    await syncStores();
    const [first] = await scanNext();
    await runScan(first);
    const scanned = (await listStores()).find((p) => p.id === first.id)!;
    await runScan(await scanStore(first.id));
    expect((await listStores()).find((p) => p.id === first.id)!.reportUrl).toBe(scanned.reportUrl);

    reports.set(token(scanned), { ...reports.get(token(scanned)), expiresAt: new Date(Date.now() - 1000).toISOString() });
    expect((await get(token(scanned))).status).toBe(410);
    await takeDownReport(first.id);
    expect(await getReport(token(scanned))).toBeNull();
    expect((await get(token(scanned))).status).toBe(404);
    expect((await listStores()).find((p) => p.id === first.id)).toMatchObject({ status: "skipped", reportUrl: null });
  });

  it("a store the engine can't scan, or an answer that isn't a report, fails with the reason", async () => {
    await syncStores();
    net.reply = { status: "skipped", reason: "robots.txt disallows this check", report: null, email: null, lines: [], checks_passed: null };
    const [first, second] = await scanNext();
    await runScan(first);
    expect((await listStores()).find((p) => p.id === first.id)).toMatchObject({
      status: "failed",
      error: "Not scanned: robots.txt disallows this check.",
      reportUrl: null,
    });
    net.reply = done({ report: { html: "<p>x</p>", csp: "script-src *", expires_at: new Date().toISOString() } });
    await runScan(second);
    expect((await listStores()).find((p) => p.id === second.id)!.error).toMatch(/isn't a scan result/);
    expect(reports.size).toBe(0);
  });

  it("sends only the reviewed email with the report link, once", async () => {
    await syncStores();
    const [p] = await scanNext();
    await runScan(p);
    const ready = (await listStores()).find((s) => s.id === p.id)!;
    await expect(sendStoreEmail(p.id, { ...ready.email, body: "no link" })).rejects.toThrow(/report link/);
    expect(await sendStoreEmail(p.id, ready.email)).toBe("Email sent.");
    expect(mail.sent).toHaveLength(1);
    expect(mail.sent[0].to).toBe("office@derhundling.de");
    await expect(sendStoreEmail(p.id, ready.email)).rejects.toThrow(/awaiting approval/);
  });

  it("a test goes to another inbox, never the store's, and leaves the store unsent", async () => {
    await syncStores();
    const [p] = await scanNext();
    await runScan(p);
    const ready = (await listStores()).find((s) => s.id === p.id)!;
    await expect(sendTestEmail(p.id, { ...ready.email, to: "info@derhundling.de" })).rejects.toThrow(/own address/);
    expect(await sendTestEmail(p.id, { ...ready.email, to: "me@navegaid.com" })).toMatch(/^Test sent to me@navegaid\.com\. .+ stays unsent\.$/);
    expect(mail.sent.map((m) => m.to)).toEqual(["me@navegaid.com"]);
    expect((await listStores()).find((s) => s.id === p.id)).toMatchObject({ status: "ready", sentAt: null });
    expect(JSON.stringify(net.updates)).not.toMatch(/Sent \d/);
    // The real one still goes out afterwards.
    expect(await sendStoreEmail(p.id, ready.email)).toBe("Email sent.");
    expect(mail.sent.map((m) => m.to)).toEqual(["me@navegaid.com", "office@derhundling.de"]);
  });

  it("SQA outbound shares the list: its batch goes on as sqa, and stores AI readiness emailed or the list holds are named", async () => {
    await syncStores();
    const scanned = await scanNext();
    for (const s of scanned) await runScan(s);
    const [hundling, epionce] = ["derhundling-de", "epionce-com"].map((id) => scanned.find((s) => s.id === id)!);
    const email = async (id: string) => (await listStores()).find((s) => s.id === id)!.email;
    await sendStoreEmail(hundling.id, await email(hundling.id)); // to office@derhundling.de
    await addDnc(["client.co.uk"], "client", "retainer");

    const claim = await claimForSqa(["https://www.DerHundling.de/", "office@derhundling.de", "shop.client.co.uk", "roaster.co.uk", "epionce.com", "nope"]);
    const day = new Date().toISOString().slice(0, 10);
    expect(claim).toEqual({
      added: ["roaster.co.uk", "epionce.com"],
      kept: [],
      blocked: [
        `derhundling.de (AI readiness emailed it on ${day})`,
        `office@derhundling.de (AI readiness emailed it on ${day})`,
        "shop.client.co.uk (On the do-not-contact list (client: retainer), client.co.uk)",
      ],
      invalid: ["nope"],
    });
    expect(dncDocs.get("roaster.co.uk")).toMatchObject({ reason: "sqa" });
    // AI readiness now leaves the SQA store alone; claiming it again is no conflict.
    await expect(sendStoreEmail(epionce.id, await email(epionce.id))).rejects.toThrow(/do-not-contact list \(sqa\)/);
    expect(mail.sent.map((m) => m.to)).toEqual(["office@derhundling.de"]);
    expect(await claimForSqa(["Roaster.co.uk"])).toMatchObject({ added: [], kept: ["roaster.co.uk"], blocked: [] });

    // A "no" to the SQA email replaces "sqa", so the next SQA batch doesn't take the store as its own and email it again.
    expect(await addDnc(["roaster.co.uk"], "opt-out", "replied no")).toEqual({ added: ["roaster.co.uk"], invalid: [] });
    expect(dncDocs.get("roaster.co.uk")).toMatchObject({ reason: "opt-out" });
    await addDnc(["roaster.co.uk"], "sqa"); // and "sqa" never replaces anything
    expect(dncDocs.get("roaster.co.uk")).toMatchObject({ reason: "opt-out" });
    // A claimed domain sees an opted-out address at it.
    await addDnc(["owner@mill.co.uk"], "opt-out");
    expect(await claimForSqa(["roaster.co.uk", "mill.co.uk"])).toMatchObject({
      added: [],
      blocked: ["roaster.co.uk (On the do-not-contact list (opt-out: replied no))", "mill.co.uk (On the do-not-contact list (opt-out), owner@mill.co.uk)"],
    });
  });

  it("the email's AI Score is the report's own score; scans from before it fall back to checks passed", async () => {
    const before = { apiKey: config.saleshandy.apiKey, stepId: config.aiReadiness.stepId, stepIdDe: config.aiReadiness.stepIdDe };
    Object.assign(config.saleshandy, { apiKey: "sh-key" });
    Object.assign(config.aiReadiness, { stepId: "step-en", stepIdDe: "step-de" });
    try {
      await syncStores();
      const [de, en] = await scanNext();
      net.reply = done({ score: 62 }); // its 11/12 checks passed would read 92
      await runScan(de);
      net.reply = done(); // an engine from before 30 Nov sends no score
      await runScan(en);
      for (const id of [de.id, en.id]) {
        const ready = (await listStores()).find((s) => s.id === id)!;
        await sendStoreEmail(id, ready.email);
      }
      expect(queued.map((details) => details.fields?.["AI Score"])).toEqual(["62", "92"]);
    } finally {
      Object.assign(config.saleshandy, { apiKey: before.apiKey });
      Object.assign(config.aiReadiness, { stepId: before.stepId, stepIdDe: before.stepIdDe });
    }
  });

  it("stops at the daily send limit", async () => {
    const limit = config.aiReadiness.dailyLimit;
    config.aiReadiness.dailyLimit = 1;
    try {
      await syncStores();
      const started = await scanNext();
      await Promise.all(started.map(runScan));
      const [first, second] = (await listStores()).filter((p) => p.status === "ready");
      await sendStoreEmail(first.id, first.email);
      await expect(sendStoreEmail(second.id, second.email)).rejects.toThrow(/1 emails went out in the last 24 hours, the daily limit/);
      expect(mail.sent).toHaveLength(1);
      expect((await listStores()).find((p) => p.id === second.id)).toMatchObject({ status: "ready", sentAt: null });
    } finally {
      config.aiReadiness.dailyLimit = limit;
    }
  });

  it("reads replies, bounces and unsubscribes back from Saleshandy; bounces and opt-outs go on the do-not-contact list", async () => {
    const before = { apiKey: config.saleshandy.apiKey, stepId: config.aiReadiness.stepId, stepIdDe: config.aiReadiness.stepIdDe };
    Object.assign(config.saleshandy, { apiKey: "sh-key" });
    Object.assign(config.aiReadiness, { stepId: "step-en", stepIdDe: "step-de" });
    try {
      await syncStores();
      const [de, en] = await scanNext();
      await Promise.all([runScan(de), runScan(en)]);
      for (const id of [de.id, en.id]) await sendStoreEmail(id, (await listStores()).find((s) => s.id === id)!.email);
      expect(await checkReplies()).toEqual({ checked: 2, replied: 0, bounced: 0, unsubscribed: 0, failed: 0 }); // nothing yet

      net.histories = { "sh-1": [{ stepId: "step-de", status: "Bounced" }], "sh-2": [{ stepId: "step-en", status: "replied" }] };
      expect(await checkReplies()).toEqual({ checked: 2, replied: 1, bounced: 1, unsubscribed: 0, failed: 0 });
      const list = await listStores();
      expect(list.find((p) => p.id === de.id)).toMatchObject({ status: "sent", outcome: "bounced" });
      expect(list.find((p) => p.id === en.id)).toMatchObject({ status: "sent", outcome: "replied" });
      expect(dncDocs.get(encodeURIComponent("office@derhundling.de"))).toMatchObject({ reason: "bounced" });
      expect(net.updates).toContainEqual({ id: de.id, set: { Status: "Bounced" } });
      expect(net.updates).toContainEqual({ id: en.id, set: { Status: "Replied" } });
      expect(await checkReplies()).toMatchObject({ checked: 0 }); // a store with an outcome isn't read again

      // A "stop" reply, marked by hand: the domain goes on the list.
      await optOutStore(en.id);
      expect(dncDocs.get("epionce.com")).toMatchObject({ reason: "opt-out" });
      expect((await listStores()).find((p) => p.id === en.id)).toMatchObject({ outcome: "unsubscribed" });
      await expect(optOutStore(en.id)).rejects.toThrow(/opted out already/);
    } finally {
      Object.assign(config.saleshandy, { apiKey: before.apiKey });
      Object.assign(config.aiReadiness, { stepId: before.stepId, stepIdDe: before.stepIdDe });
    }
  });

  it("Came back: a reply puts the store there, a booking or Search Console share is marked by hand, bounces stay out", async () => {
    const before = { apiKey: config.saleshandy.apiKey, stepId: config.aiReadiness.stepId, stepIdDe: config.aiReadiness.stepIdDe };
    Object.assign(config.saleshandy, { apiKey: "sh-key" });
    Object.assign(config.aiReadiness, { stepId: "step-en", stepIdDe: "step-de" });
    try {
      await syncStores();
      const [de, en] = await scanNext();
      await Promise.all([runScan(de), runScan(en)]);
      for (const id of [de.id, en.id]) await sendStoreEmail(id, (await listStores()).find((s) => s.id === id)!.email);
      const find = async (id: string) => (await listStores()).find((s) => s.id === id)!;

      net.histories = { "sh-2": [{ status: "replied" }] };
      await checkReplies();
      const replied = await find(en.id);
      expect(replied.pitch).toMatchObject({ stage: "new", via: "reply", interest: null, gscReceived: false, owner: "", nextStep: "" });
      await updatePitch(en.id, { stage: "proposal_sent", interest: "both", owner: "Henry", nextStep: "Send the quote on Friday" });
      expect((await find(en.id)).pitch).toEqual({ ...replied.pitch, stage: "proposal_sent", interest: "both", owner: "Henry", nextStep: "Send the quote on Friday" });
      await expect(updatePitch(en.id, { stage: "maybe" })).rejects.toThrow(/aren't valid/);
      await expect(updatePitch(en.id, { score: 1 })).rejects.toThrow(/aren't valid/);

      // Shared Search Console without replying: marked by hand.
      await updatePitch(de.id, { via: "search_console" });
      expect((await find(de.id)).pitch).toMatchObject({ stage: "new", via: "search_console", gscReceived: true });
      net.histories = { "sh-1": [{ status: "bounced" }] };
      await checkReplies();
      await expect(updatePitch(de.id, { stage: "won" })).rejects.toThrow(/stays out of Came back/);
    } finally {
      Object.assign(config.saleshandy, { apiKey: before.apiKey });
      Object.assign(config.aiReadiness, { stepId: before.stepId, stepIdDe: before.stepIdDe });
    }
  });

  it("Came back by itself: a call booked after the email by its address or the store's domain, a Search Console share", () => {
    const sentAt = "2026-12-01T09:00:00.000Z";
    const store = (domain: string, more: Partial<StoreProspect> = {}) =>
      ({ id: domain, domain, status: "sent", sentAt, outcome: null, pitch: null, email: { to: `info@${domain}` }, ...more }) as unknown as StoreProspect;
    const sent = [
      store("booked.example"), // the owner books from another address at the store's domain
      store("gmail-booker.example", { email: { to: "owner@gmail.com" } as StoreProspect["email"] }),
      store("early.example"), // booked before the email: not from it
      store("other-gmail.example"), // a gmail guest who isn't the address we wrote to
      store("shop.shared.example"), // a domain property covers the store's subdomain
      store("replied.example", { pitch: { stage: "new", via: "reply", interest: null, gscReceived: false, owner: "", nextStep: "", since: sentAt } }),
      store("bounced.example", { outcome: "bounced" }),
    ];
    const booked = [
      { email: "anna@booked.example", created: "2026-12-02T10:00:00.000Z" },
      { email: "owner@gmail.com", created: "2026-12-02T10:00:00.000Z" },
      { email: "info@early.example", created: "2026-11-30T10:00:00.000Z" },
      { email: "someone@gmail.com", created: "2026-12-02T10:00:00.000Z" },
      { email: "info@bounced.example", created: "2026-12-02T10:00:00.000Z" },
      { email: "info@replied.example", created: "2026-12-02T10:00:00.000Z" },
    ];
    const found = cameBackFrom(sent, booked, ["shared.example", "replied.example", "bounced.example"]);
    expect(found.map(({ p, via, gsc }) => [p.domain, via, gsc])).toEqual([
      ["booked.example", "booking", false],
      ["gmail-booker.example", "booking", false],
      ["shop.shared.example", "search_console", true],
      // Already in Came back by its reply: only the Search Console share is new.
      ["replied.example", "search_console", true],
    ]);
  });

  it("drafts English without a score when the engine gave none", () => {
    const draft = draftStoreEmail({
      domain: "shop.example", fields: { brand: "Shop", country: "UK" }, order: 0, status: "ready", scanStartedAt: null, scannedAt: null,
      reportToken: "t", reportUrl: "https://www.navegaid.com/ai-report/t", reportExpiresAt: null, checksPassed: null, lines: [],
      foundEmail: null, email: null, error: null, sentAt: null, saleshandyId: null,
    });
    expect(draft.to).toBe("");
    expect(draft.body).toContain("I checked shop.example the way they do.");
    expect(draft.body).toContain("https://www.navegaid.com/ai-report/t");
    expect(draft.body).toContain("we fix what the report lists for you, or we go further with SEO work");
    expect(draft.body).toContain("read-only access to your Google Search Console");
    expect(draft.subject).toBe("How AI shopping assistants see Shop");
    expect(draft.body).toMatch(/search data\.\n\nInterested\? Just reply “yes”\.\n\nHenry/);
  });

  it("names the store and the assistant in the subject when the lead line has one", () => {
    const store: Parameters<typeof draftStoreEmail>[0] = {
      domain: "shop.example", fields: { brand: "Shop", country: "DE" }, order: 0, status: "ready", scanStartedAt: null, scannedAt: null,
      reportToken: "t", reportUrl: "https://www.navegaid.com/ai-report/t", reportExpiresAt: null, checksPassed: null,
      lines: ["Auf die Frage „Wo kaufe ich Tee?“ (mit Websuche) nannte ChatGPT tee.de, Ihren Shop nicht."],
      foundEmail: null, email: null, error: null, sentAt: null, saleshandyId: null,
    };
    expect(draftStoreEmail(store).subject).toBe("Shop bei ChatGPT");
    expect(draftStoreEmail({ ...store, fields: { brand: "Shop", country: "UK" } }).subject).toBe("Shop on ChatGPT");
  });
});

describe("a single check added to the store list", () => {
  const check = {
    host: "www.hunde-shop.de", name: "Hunde Shop", country: "FR", sells: "dog food", reportToken: "T".repeat(22), reportExpiresAt: "2099-01-01T00:00:00.000Z",
    scannedAt: "2026-12-14T10:00:00.000Z", checksPassed: "8/12", score: 70, lines: ["ChatGPT names dm.de, not you."], foundEmail: "hi@hunde-shop.de",
  };

  it("waits for approval with its report and draft, keeps the same rules, and rescans as any site", async () => {
    const id = await addCheckedStore(check);
    const mails = mail.sent.length + queued.length;
    expect(id).toBe("hunde-shop-de");
    const [store] = (await listStores()).filter((p) => p.id === id);
    expect(store).toMatchObject({ domain: "hunde-shop.de", status: "ready", single: true, sentAt: null, email: { to: "hi@hunde-shop.de" } });
    expect(store.email!.body).toContain(`/ai-report/${check.reportToken}`);
    expect(mail.sent.length + queued.length).toBe(mails); // adding it sends nothing

    // The same check again changes nothing; another check of the site brings its own report and draft.
    expect(await addCheckedStore({ ...check, score: 1 })).toBe(id);
    const stored = async () => (await listStores()).find((p) => p.id === id)!;
    expect((await stored()).score).toBe(store.score);
    const newer = { ...check, reportToken: "b".repeat(22), score: 88 };
    expect(await addCheckedStore(newer)).toBe(id);
    expect(await stored()).toMatchObject({ score: 88, status: "ready", single: true });
    expect((await stored()).email!.body).toContain(`/ai-report/${newer.reportToken}`);

    net.scans = [];
    await runScan(store);
    expect(net.scans[0]).toMatchObject({ hint: "dog food", any_site: true });

    // Once it's emailed, or when it came from the sheet, another check leaves it alone.
    const another = { ...check, reportToken: "c".repeat(22) };
    Object.assign(stores.get(id)!, { sentAt: new Date().toISOString() });
    await expect(addCheckedStore(another)).rejects.toThrow("already in the store list");
    Object.assign(stores.get(id)!, { sentAt: null, single: false });
    await expect(addCheckedStore(another)).rejects.toThrow("already in the store list");
  });

  it("isn't added from a country we don't email", async () => {
    config.aiReadiness.noEmailCountries.add("CH");
    try {
      await expect(addCheckedStore({ ...check, host: "swiss.example", country: "CH" })).rejects.toThrow("We don't email stores in CH");
    } finally {
      config.aiReadiness.noEmailCountries.delete("CH");
    }
    expect((await listStores()).some((p) => p.domain === "swiss.example")).toBe(false);
  });
});

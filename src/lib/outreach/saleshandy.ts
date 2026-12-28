import { config } from "./config";
import type { EmailDraft } from "./store";

/**
 * Cold email goes out through Saleshandy (the outreach tool picked in the handover), not from this site:
 * the reviewed email is added as one prospect to a one-step sequence whose subject is {{Email Subject}}
 * and body an HTML template filled from the prospect's fields ({{Company}}, {{Preview Link}},
 * {{Personal Line 1}}, {{AI Score}}), sent from the warmed-up mailbox in the sequence's sending window.
 * Replies land in Saleshandy's Unified Inbox.
 *
 * Behaviour below was checked against the live API (26 Nov 2026), not only the docs:
 * - verifyProspects is required (HTTP 400 without it), though the docs call it optional.
 * - HTML in a field value (<p>, <br>, <a>) silently blanks every custom field of the prospect, so the
 *   email would go out empty. Plain text with line breaks arrives as written, with links clickable.
 * - Custom fields belong to the prospect, not the sequence: importing an address again overwrites its
 *   Email Subject/Body, even when Saleshandy then refuses to add it to the sequence.
 * - The import is asynchronous. Rejected rows only show up in an error report (CSV) linked from its status.
 * - The prospect search doesn't return custom field values, so what was stored can't be read back.
 * - 27 Nov: fields placed after Preview Link in the import are silently dropped (Personal Line 1 and AI Score
 *   came out empty). Preview Link goes last; Email Body isn't sent at all (the HTML steps don't use it).
 */
const API = "https://open-api.saleshandy.com/v1";

/** How long to wait for an import. Tests shorten it. */
export const importWait = { pollMs: 2000, polls: 20 };

// A long-text custom field keeps 10,000 characters and drops the rest.
const BODY_LIMIT = 10_000;

/** Saleshandy definitely didn't take it: nothing is queued, so sending may be tried again. */
export class SaleshandyRejected extends Error {}

/** It may or may not be queued (no answer in time). A person checks Saleshandy before anything is resent. */
export class SaleshandyUnsure extends Error {}

/** Set up for a sequence step: the site builder's (default) or AI readiness's (SALESHANDY_AI_STEP_ID). */
export const saleshandyReady = (stepId = config.saleshandy.stepId) => Boolean(config.saleshandy.apiKey && stepId);

/** Why this email can't go through Saleshandy as it is, written for the reviewer, or null. */
export function saleshandyProblem(draft: EmailDraft): string | null {
  if (/[<>]/.test(draft.subject + draft.body)) {
    return "Remove the < and > characters: Saleshandy empties an email that contains HTML.";
  }
  if (draft.body.length > BODY_LIMIT) return `The message is too long for Saleshandy (${BODY_LIMIT.toLocaleString("en")} characters at most).`;
  return null;
}

/**
 * Adds the approved email to the Saleshandy sequence and returns the Saleshandy prospect id.
 * Throws SaleshandyRejected when it is certainly not queued, SaleshandyUnsure when it may be.
 */
export async function queueEmail(
  draft: EmailDraft,
  details: {
    company: string;
    previewUrl: string;
    personalLine: string;
    /** More custom fields an HTML step reads, e.g. { "AI Score": "67" }. Each must exist in Saleshandy. */
    fields?: Record<string, string>;
  },
  stepId = config.saleshandy.stepId,
): Promise<string> {
  const problem = saleshandyProblem(draft);
  if (problem) throw new SaleshandyRejected(problem);
  // Field values are plain text: HTML in any of them blanks every field of the prospect.
  if (Object.values(details.fields ?? {}).some((value) => /[<>]/.test(value))) {
    throw new SaleshandyRejected("A field for Saleshandy contains < or >, which would empty the email.");
  }

  // An address already in a sequence keeps its own pending email: importing it again would replace that
  // email's subject and body (fields belong to the prospect), and Saleshandy wouldn't add it here anyway.
  const enrolled = await enrollments(draft.to).catch((err) => {
    throw new SaleshandyRejected(`Couldn't check Saleshandy first (${errorMessage(err)}). Nothing was sent; try again.`);
  });
  if (enrolled.length) {
    throw new SaleshandyRejected(
      `${draft.to} is already in Saleshandy (${[...new Set(enrolled.map((e) => e.sequence))].join(", ")}), so it was emailed or is waiting to be. Check there, then Skip this prospect.`,
    );
  }

  let requestId: string;
  try {
    const started = await call<{ payload?: { requestId?: string } }>("POST", "/sequences/prospects/import-with-field-name", {
      prospectList: [
        {
          Email: draft.to,
          Company: details.company,
          "Email Subject": draft.subject,
          // No "Email Body": the steps are HTML (outreachTemplate.ts, monitorlyTemplate.ts) and never show it;
          // the plain draft is only what the SMTP fallback sends.
          "Personal Line 1": details.personalLine,
          ...details.fields,
          // LAST, on purpose: Saleshandy drops every field that comes after the link (tested 27 Nov: Preview Link
          // before Personal Line 1 / AI Score left both empty, so the score ring broke; after them all are saved).
          "Preview Link": details.previewUrl,
        },
      ],
      stepId,
      conflictAction: "overwrite", // our subject and body, not what an earlier import left on the prospect
      verifyProspects: false, // verification costs credits; the address was reviewed by a person
    });
    requestId = started.payload?.requestId ?? "";
  } catch (err) {
    // Saleshandy answered with an error: nothing was imported. No answer at all: it may have been.
    if (err instanceof HttpError) throw new SaleshandyRejected(`Saleshandy refused it: ${err.message}`);
    throw new SaleshandyUnsure(`No answer from Saleshandy (${errorMessage(err)}).`);
  }
  if (!requestId) throw new SaleshandyUnsure("Saleshandy accepted the import but sent no request id.");

  const failedReport = await waitForImport(requestId);
  if (failedReport !== null) throw new SaleshandyRejected(`Saleshandy didn't add it: ${await failedReason(failedReport, draft.to)}`);

  // Done and nothing reported failed: it should now be in our step. Confirm, as the report can lag.
  for (let attempt = 0; attempt < 3; attempt++) {
    const here = (await enrollments(draft.to).catch(() => [])).find((e) => e.stepId === stepId);
    if (here) return here.prospectId;
    await sleep(importWait.pollMs);
  }
  throw new SaleshandyUnsure("Saleshandy finished the import, but the prospect doesn't show in the sequence yet.");
}

/** Polls the import. Returns the error report's URL when a row failed, null when all went in. */
async function waitForImport(requestId: string): Promise<string | null> {
  for (let poll = 0; poll < importWait.polls; poll++) {
    if (poll > 0) await sleep(importWait.pollMs);
    const status = await call<{ payload?: { isCompleted?: boolean; failedProspectsURL?: string } }>(
      "GET",
      `/prospects/import-status/${encodeURIComponent(requestId)}`,
    ).catch(() => null); // one missed poll isn't an answer; the next one may be
    if (status?.payload?.isCompleted) return status.payload.failedProspectsURL ?? null;
  }
  throw new SaleshandyUnsure(`Saleshandy is still importing it (request ${requestId}).`);
}

/** The reason Saleshandy's error report gives for this address. The report is a CSV: email,failed_reason. */
async function failedReason(reportUrl: string, email: string): Promise<string> {
  const unknown = "no reason given (see Saleshandy's import report)";
  // Only Saleshandy's own host, and without our API key: the link carries its own access key.
  if (!/^https:\/\/[a-z0-9.-]+\.saleshandy\.com\//.test(reportUrl)) return unknown;
  try {
    const res = await fetch(reportUrl, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) return unknown;
    const line = (await res.text()).split(/\r?\n/).find((l) => l.toLowerCase().startsWith(email.toLowerCase() + ","));
    const reason = line?.slice(email.length + 1).trim().replace(/^"|"$/g, "").replace(/""/g, '"');
    return reason || unknown;
  } catch {
    return unknown;
  }
}

export type SaleshandyOutcome = "bounced" | "unsubscribed" | "replied";
const OUTCOMES: [SaleshandyOutcome, RegExp][] = [
  ["bounced", /bounc/],
  ["unsubscribed", /unsub/],
  ["replied", /repl/],
];

/**
 * What became of a queued prospect, read back from its sequence histories (Starter has no webhooks): bounced,
 * unsubscribed or replied, the first that applies, else null. The docs name the history's `status` without listing
 * its values; these are the prospect statuses of PATCH /prospects/status and the app. Not yet seen live (2 Dec 2026).
 */
export async function prospectOutcome(prospectId: string): Promise<SaleshandyOutcome | null> {
  const r = await call<{ payload?: unknown }>("GET", `/prospects/${encodeURIComponent(prospectId)}/minimal/sequences`);
  // A list, as enrollments() reads it live; the docs' example wraps it in another payload.
  const list = Array.isArray(r.payload) ? r.payload : ((r.payload as { payload?: unknown } | undefined)?.payload ?? []);
  const statuses = (Array.isArray(list) ? list : []).map((h: { status?: unknown }) => String(h?.status ?? "").toLowerCase());
  return OUTCOMES.find(([, re]) => statuses.some((s) => re.test(s)))?.[0] ?? null;
}

type Enrollment = { prospectId: string; stepId: string; sequence: string };

/** The sequences this address is in, across every Saleshandy prospect with exactly this address. */
export async function enrollments(email: string): Promise<Enrollment[]> {
  const found = await call<{ payload?: { id: string; email: string }[] }>(
    "GET",
    `/prospects?search=${encodeURIComponent(email)}&pageSize=25`,
  );
  const prospects = (found.payload ?? []).filter((p) => p.email?.toLowerCase() === email.toLowerCase());
  const lists = await Promise.all(
    prospects.map((p) =>
      call<{ payload?: { stepId: string; step?: { sequence?: { title?: string } } }[] }>(
        "GET",
        `/prospects/${encodeURIComponent(p.id)}/minimal/sequences`,
      ).then((r) =>
        (r.payload ?? []).map((e) => ({ prospectId: p.id, stepId: e.stepId, sequence: e.step?.sequence?.title ?? "a sequence" })),
      ),
    ),
  );
  return lists.flat();
}

class HttpError extends Error {}

async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const res = await fetch(API + path, {
    method,
    headers: {
      "x-api-key": config.saleshandy.apiKey ?? "",
      Accept: "application/json",
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  if (!res.ok) {
    // Errors come as {message: "..."} or, from validation, {message: ["...", ...]}.
    let detail = text.slice(0, 300);
    try {
      const m = (JSON.parse(text) as { message?: unknown }).message;
      if (m) detail = Array.isArray(m) ? m.join("; ") : String(m);
    } catch {
      // not JSON: keep the text
    }
    throw new HttpError(`HTTP ${res.status}: ${detail}`);
  }
  return JSON.parse(text) as T;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
export const errorMessage = (err: unknown) => (err instanceof Error ? err.message : String(err));

import { config } from "./config";

/** One write to a lead row (Code.gs "update"): found by its Lead ID, or by row number while `expect` still matches. */
export type SheetUpdate = { id: string; set: Record<string, string> } | { row: number; expect: Record<string, string>; set: Record<string, string> };

/** A spreadsheet's Apps Script web app: the site builder's leads (default) or AI readiness's stores. */
export type SheetLink = { url?: string; secret?: string };

/** Client for a leads spreadsheet's Apps Script web app (scripts/outreach/Code.gs). */
async function callSheet<T>(body: Record<string, unknown>, { url, secret }: SheetLink): Promise<T> {
  if (!url || !secret) throw new Error("The spreadsheet isn't connected: set its URL and secret env vars (docs/outreach.md)");
  // Apps Script answers a POST with a redirect to the result, which fetch follows with a GET.
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify({ ...body, secret }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok || !res.headers.get("content-type")?.includes("json")) {
    throw new Error(
      `The spreadsheet script answered HTTP ${res.status}. The sheet URL must be the web app's /exec URL, deployed for "Anyone".`,
    );
  }
  const data = (await res.json()) as T & { error?: string };
  if (data.error) throw new Error(`Spreadsheet: ${data.error}`);
  return data;
}

export async function readSheet(sheet: SheetLink = config.sheet): Promise<{ headers: string[]; rows: string[][] }> {
  const data = await callSheet<{ headers?: string[]; rows?: string[][] }>({ action: "read" }, sheet);
  return { headers: data.headers ?? [], rows: data.rows ?? [] };
}

/** Per update: true when written, false when its row wasn't found or no longer matched `expect`. */
export async function updateSheet(updates: SheetUpdate[], sheet: SheetLink = config.sheet): Promise<boolean[]> {
  if (updates.length === 0) return [];
  return (await callSheet<{ results?: boolean[] }>({ action: "update", updates }, sheet)).results ?? [];
}

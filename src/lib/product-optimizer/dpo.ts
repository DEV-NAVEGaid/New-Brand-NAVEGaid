import "server-only";
import type { OptimizedFields } from "./types";

export interface DpoInputRow {
  title: string;
  descriptionHtml?: string;
  vendor?: string;
  productType?: string;
  tags?: string[];
}

export interface DpoRowResult {
  after: OptimizedFields;
  aiFailed: boolean;
  error?: string;
}

// DPO's `notes` are an English debug log whose wording may change, so they
// are not shown to visitors; `aiFailed` is the one fact the page needs.
interface DpoWireRow {
  change?: {
    after?: Partial<OptimizedFields>;
    aiFailed?: string;
  };
  error?: string;
}

export function resolveDpoBaseUrl(): string {
  const raw = (process.env.DPO_API_URL ?? "https://dpo.distylled.com/v1/public").replace(/\/+$/, "");
  return raw.endsWith("/v1/public") ? raw : `${raw}/v1/public`;
}

// Matches the 220s time budget with margin inside the 300s route duration.
export const DPO_FETCH_TIMEOUT_MS = 250_000;

export async function optimizeDpoBatch(rows: DpoInputRow[]): Promise<DpoRowResult[]> {
  const secret = process.env.TOOL_API_SECRET;
  if (!secret) throw new Error("Product Optimizer is not configured yet.");
  let response: Response;
  try {
    response = await fetch(`${resolveDpoBaseUrl()}/optimize-csv`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ rows }),
      signal: AbortSignal.timeout(DPO_FETCH_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
      throw new Error("The optimizer took too long on this batch. Your progress is saved — run it again to resume.");
    }
    throw error;
  }

  if (!response.ok) {
    if (response.status === 401) throw new Error("Product Optimizer authentication failed.");
    if (response.status === 400) throw new Error("The catalog contains data the optimizer could not read.");
    if (response.status === 503) throw new Error("The optimizer is temporarily busy. Please try again shortly.");
    throw new Error("The optimizer could not complete this batch.");
  }

  const payload = (await response.json().catch(() => null)) as { results?: DpoWireRow[] } | DpoWireRow[] | null;
  const results = Array.isArray(payload) ? payload : payload?.results;
  if (!Array.isArray(results) || results.length !== rows.length) {
    throw new Error("The optimizer returned an incomplete batch.");
  }

  return results.map((result, index) => {
    const input = rows[index];
    const after = result.change?.after;
    return {
      after: {
        title: after?.title ?? input.title,
        descriptionHtml: after?.descriptionHtml ?? input.descriptionHtml ?? "",
        seoTitle: after?.seoTitle ?? input.title,
        seoDescription: after?.seoDescription ?? "",
      },
      aiFailed: Boolean(result.change?.aiFailed),
      error: result.error,
    };
  });
}

/** Where a lead came from. Saved with every form as `origin`, shown in the admin. */
export interface LeadOrigin {
  /** The page the form was sent from, e.g. "/en/pricing". */
  page?: string;
  /** The first page of this visit. */
  landing?: string;
  /** The other site that linked here, host only. */
  referrer?: string;
  /** Campaign tags of the first page: "source / medium / name". */
  campaign?: string;
}

// Kept in memory only: nothing is stored on the visitor's device, and a page reload starts over.
let arrival: Omit<LeadOrigin, "page"> | undefined;

/** Remembers how this visit started. Called once, when the site first loads in the browser. */
export function noteArrival() {
  if (arrival) return;
  const params = new URLSearchParams(window.location.search);
  const tags = ["utm_source", "utm_medium", "utm_campaign"].map((key) => params.get(key)).filter(Boolean);
  const adClick = params.has("gclid") ? "Google Ads" : params.has("fbclid") ? "Facebook or Instagram" : "";
  let referrer = "";
  try {
    const { host } = new URL(document.referrer);
    if (host !== window.location.host) referrer = host;
  } catch {
    // No referrer: typed in, a bookmark, or the other site hides it.
  }
  arrival = { landing: window.location.pathname, referrer, campaign: tags.join(" / ") || adClick };
}

/** For the form's submit handler. */
export function leadOrigin(): LeadOrigin {
  return { page: window.location.pathname, ...arrival };
}

const FIELDS = ["page", "landing", "referrer", "campaign"] as const;

/** The value comes from the browser, so only known text fields get through, short and on one line. */
export function originField(value: unknown): { origin?: LeadOrigin } {
  if (!value || typeof value !== "object") return {};
  const entries = FIELDS.flatMap((field) => {
    const text = (value as Record<string, unknown>)[field];
    if (typeof text !== "string") return [];
    const clean = text.replace(/\p{Cc}+/gu, " ").trim().slice(0, 200);
    return clean ? [[field, clean] as const] : [];
  });
  return entries.length > 0 ? { origin: Object.fromEntries(entries) } : {};
}

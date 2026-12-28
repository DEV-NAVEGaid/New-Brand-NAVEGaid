/** One row of the prospect spreadsheet (Google Business Profile export). */
export interface Lead {
  name: string;
  category: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  rating: string;
  reviews_count: string;
  google_maps_url: string;
  website: string;
  [extra: string]: string;
}

/**
 * Columns of the prototype-builder lead template (data/leads.template.csv)
 * renamed to the fields the dashboard reads. Other columns pass through unchanged.
 */
const COLUMN_ALIASES: Record<string, string> = {
  business_name: "name",
  contact_email: "email",
  niche: "category",
  google_maps_link: "google_maps_url",
  google_rating: "rating",
  review_count: "reviews_count",
};

/** Headers are normalised to snake_case, so "Reviews Count" -> "reviews_count". */
export function normalizeHeader(header: string) {
  return header.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

/** The dashboard's view of a row's lead columns (normalised headers -> cell text). */
export function toLead(fields: Record<string, string>): Lead {
  return Object.fromEntries(Object.entries(fields).map(([k, v]) => [COLUMN_ALIASES[k] ?? k, v.trim()])) as Lead;
}

/**
 * Which business a row is: its Google Maps link, else its name, city and address.
 * Stays the same when rows move or other columns change, and two rows of one business are one prospect.
 */
export function leadKey(lead: Lead) {
  const link = lead.google_maps_url?.trim();
  return link || [lead.name, lead.city, lead.address].map((s) => (s ?? "").trim().toLowerCase()).join("|");
}

/**
 * Target = has a Google Business Profile but no website, and the sheet's own checks passed:
 * "Missing info" says Complete and "Compliance check" says OK (each only when the sheet has that column).
 */
export function needsWebsite(lead: Lead): boolean {
  const passes = (cell: string | undefined, want: string) => cell === undefined || cell.trim().toLowerCase() === want;
  return (
    Boolean(lead.name) &&
    !lead.website?.trim() &&
    passes(lead.missing_info, "complete") &&
    passes(lead.compliance_check, "ok")
  );
}

export type SiteType = "company_profile" | "online_store";

// As the site engine decides it (generator/scripts/parse_leads.py, AGENTS.md 2.1), so the list shows what gets built.
const STORE_WORDS = ["online store", "store", "shop", "onlineshop", "e-commerce", "ecommerce", "toko", "toko online"];
const PROFILE_WORDS = ["company profile", "profil perusahaan", "profile", "service", "services", "jasa"];

/** The sheet's Site type column; when it is empty or unknown, a store if Products is filled, else a company profile. */
export function siteType(lead: Lead): SiteType {
  const st = (lead.site_type ?? "").trim().toLowerCase();
  if (STORE_WORDS.some((w) => st.includes(w))) return "online_store";
  if (PROFILE_WORDS.some((w) => st.includes(w))) return "company_profile";
  return lead.products?.trim() ? "online_store" : "company_profile";
}

export function slugify(lead: Lead): string {
  return `${lead.name}-${lead.city ?? ""}`
    .toLowerCase()
    .normalize("NFKD") // "ä" -> "a" + a combining mark, dropped next
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

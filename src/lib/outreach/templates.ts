/**
 * The site engine's templates (generator/<folder> in site-engine), for the theme editor's Layout picker: a built
 * site can move to another one without a rewrite (the engine's POST /render maps its content). A template sells
 * (`store`), presents a company (`company`) or does both; a site only moves to one that fits its site type, since
 * a shop without products, or products without a shop, would leave whole pages empty.
 */
export type SiteType = "company_profile" | "online_store";

export interface SiteTemplate {
  id: string; // the engine's name (lead["template"])
  folder: string; // its slot folder: <body data-template>, and the name of its thumbnail (public/admin/templates)
  name: string;
  note: string;
  kind: "company" | "store" | "both";
  niche: string | null; // its fixed niche style (nichePresets.json), for the swatch; null when it picks one
}

export const TEMPLATES: SiteTemplate[] = [
  { id: "COM OUTREACH", folder: "company", name: "Company", note: "Classic company profile: services, about, contact", kind: "company", niche: null },
  { id: "FURNITURE", folder: "furniture", name: "Atelier", note: "Makers & studios: services slider, story, leadership", kind: "company", niche: "furniture" },
  { id: "FRESHFOOD", folder: "freshfood", name: "Fresh Kitchen", note: "Food & hospitality, with a menu page", kind: "company", niche: "freshfood" },
  { id: "SPORTCLUB", folder: "sportclub", name: "Club", note: "Programs, pricing, coaches and a journal", kind: "company", niche: "sportclub" },
  { id: "FASHIONSTORE", folder: "fashionstore", name: "Monochrome", note: "Editorial: shop or lookbook, with a blog", kind: "both", niche: "fashionstore" },
  { id: "NEW OUTCHRECH", folder: "store", name: "Store", note: "Online store: collections, product pages, cart", kind: "store", niche: null },
  { id: "SPORTSTORE", folder: "sportstore", name: "Track", note: "Bold store: categories, shop, FAQ", kind: "store", niche: "sportstore" },
];

export const templateById = (id: string | null | undefined) => TEMPLATES.find((t) => t.id === id) ?? null;

/** Whether a site of this type can move to the template (unknown type: only to one that does both or the same kind). */
export function fitsTemplate(template: SiteTemplate, siteType: string | null | undefined) {
  if (template.kind === "both") return true;
  return siteType === "online_store" ? template.kind === "store" : siteType === "company_profile" && template.kind === "company";
}

/** The template's screenshot with its example (dummy) content, for the Layout picker's cards. */
export const thumbnailOf = (t: SiteTemplate) => `/admin/templates/${t.folder}.jpg`;

/**
 * The template and site type of a published index.html, from its <body> (as the engine's build.template_of):
 * data-template names the slot folder when the template sets it, else data-site tells Company from Store.
 */
export function templateOfHtml(html: string): { current: string; siteType: string | null } | null {
  const body = /<body\b[^>]*>/i.exec(html)?.[0] ?? "";
  const attr = (name: string) => new RegExp(`data-${name}="([^"]*)"`).exec(body)?.[1] ?? null;
  const site = attr("site");
  const siteType = site === "company_profile" || site === "online_store" ? site : null;
  const byFolder = TEMPLATES.find((t) => t.folder === attr("template"));
  if (byFolder) return { current: byFolder.id, siteType };
  if (siteType) return { current: siteType === "online_store" ? "NEW OUTCHRECH" : "COM OUTREACH", siteType };
  return null;
}

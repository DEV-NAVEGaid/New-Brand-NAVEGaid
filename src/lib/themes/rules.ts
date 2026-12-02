// Pure rules behind the theme store and admin. No Firestore here, so each rule can be tested on its own.

/** Longest slug the schemas accept. */
export const MAX_SLUG_LENGTH = 60;

/** Same text ignoring case, accents and spacing, so "Luxury Beauty" and "luxury  beauty" collide. */
export function sameText(a: string, b: string): boolean {
  const norm = (v: string) =>
    v
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  return norm(a) === norm(b);
}

/**
 * Old slugs that keep redirecting after a save. Renaming adds the slug being replaced;
 * taking back an old slug removes it from the list, since it's live again.
 */
export function nextPreviousSlugs(known: readonly string[], oldSlug: string | undefined, newSlug: string): string[] {
  const all = oldSlug && oldSlug !== newSlug ? [...known, oldSlug] : [...known];
  return [...new Set(all)].filter((slug) => slug !== newSlug);
}

/** Every image src a stored theme (or saved version of one) points at: screenshots and highlight images. */
export function imageSrcs(data: unknown): string[] {
  const theme = (data ?? {}) as Partial<Record<"homeImage" | "productImage" | "mobileImage", { src?: unknown } | null>> & {
    gallery?: unknown;
    highlights?: unknown;
  };
  const gallery = Array.isArray(theme.gallery) ? (theme.gallery as ({ src?: unknown } | null)[]) : [];
  const highlights = Array.isArray(theme.highlights) ? (theme.highlights as ({ image?: { src?: unknown } } | null)[]) : [];
  return [theme.homeImage, theme.productImage, theme.mobileImage, ...gallery, ...highlights.map((h) => h?.image)]
    .map((image) => image?.src)
    .filter((src): src is string => typeof src === "string" && src.length > 0);
}

/** Candidates that nothing still references: not kept by the save, not used by any theme or saved version. */
export function unusedImages(candidates: readonly string[], keep: readonly string[], inUse: ReadonlySet<string>): string[] {
  return [...new Set(candidates)].filter((src) => !keep.includes(src) && !inUse.has(src));
}

/** A free slug for a copy: "x-copy", then "x-copy-2", … always within the length limit. */
export function copySlug(slug: string, taken: ReadonlySet<string>): string {
  for (let n = 1; ; n++) {
    const suffix = n === 1 ? "-copy" : `-copy-${n}`;
    const candidate = `${slug.slice(0, MAX_SLUG_LENGTH - suffix.length).replace(/-+$/, "")}${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
}

/** YYYY-MM-DD in the viewer's own time zone (toISOString would give the UTC date). */
export function localDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

import "server-only";

import { createHash } from "node:crypto";

import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { FieldValue, Timestamp, type DocumentData, type DocumentSnapshot } from "firebase-admin/firestore";
import type { z } from "zod";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { deletePrivate, deletePrivatePrefix } from "@/lib/firebase/storage";
import { storagePathFromSrc } from "@/lib/themes/images";
import { themeDownloadPrefix } from "@/lib/themes/downloads";
import { imageSrcs, nextPreviousSlugs, sameText, unusedImages } from "@/lib/themes/rules";
import { createLogger } from "@/lib/monitoring/logger";
import {
  CATEGORY_COLLECTION,
  THEME_COLLECTION,
  shopifyThemeSchema,
  themeCategorySchema,
  type ShopifyTheme,
  type ShopifyThemeInput,
  type ThemeCategory,
  type ThemeCategoryInput,
  type AdminThemeCategory,
  type ThemeVersion,
  shopifyThemeInputSchema,
} from "@/lib/schemas/shopifyTheme";

const logger = createLogger({ module: "theme-store" });

/** Cache tag for every public read; admin writes invalidate it. */
const THEMES_TAG = "shopify-themes";

/** A write the admin can fix; `field` points the form at the input to correct. */
export class ThemeStoreError extends Error {
  constructor(
    message: string,
    readonly field: string,
    readonly status: 400 | 409 = 409,
  ) {
    super(message);
  }
}

const themes = () => initFirebaseAdmin().collection(THEME_COLLECTION);
const categories = () => initFirebaseAdmin().collection(CATEGORY_COLLECTION);

const toIso = (value: unknown) =>
  value instanceof Timestamp ? value.toDate().toISOString() : new Date(0).toISOString();

/** Firestore doc → validated record. Bad documents are logged and skipped, never rendered. */
function parseDoc<T>(schema: z.ZodType<T>, kind: string, doc: DocumentSnapshot): T | null {
  const data = doc.data();
  const parsed = schema.safeParse({
    ...data,
    id: doc.id,
    createdAt: toIso(data?.createdAt),
    updatedAt: toIso(data?.updatedAt),
  });
  if (!parsed.success) {
    logger.warn(`Skipping invalid ${kind} document`, {
      id: doc.id,
      issues: parsed.error.issues.slice(0, 5).map((i) => `${i.path.join(".")}: ${i.message}`),
    });
    return null;
  }
  return parsed.data;
}

const toTheme = (doc: DocumentSnapshot) => parseDoc(shopifyThemeSchema, "theme", doc);
const toCategory = (doc: DocumentSnapshot) => parseDoc(themeCategorySchema, "category", doc);
const isPresent = <T,>(value: T | null): value is T => value !== null;
const byOrder = (a: ThemeCategory, b: ThemeCategory) => a.order - b.order || a.name.en.localeCompare(b.name.en);

// --- Admin reads (uncached, includes drafts) ---

/** Featured order: the admin's drag order, most viewed first among ties. */
export const byFeatured = (a: ShopifyTheme, b: ShopifyTheme) => a.order - b.order || b.views - a.views;

export async function listAllThemes(): Promise<ShopifyTheme[]> {
  const snapshot = await themes().get();
  return snapshot.docs.map(toTheme).filter(isPresent).sort(byFeatured);
}

export async function listAllCategories(): Promise<ThemeCategory[]> {
  const snapshot = await categories().get();
  return snapshot.docs.map(toCategory).filter(isPresent).sort(byOrder);
}

/** Categories for the admin table, with how many themes (and published ones) use each. */
export async function listCategoriesWithCounts(): Promise<AdminThemeCategory[]> {
  const [list, themeDocs] = await Promise.all([listAllCategories(), themes().select("category", "status").get()]);
  const counts = new Map<string, { total: number; published: number }>();
  for (const doc of themeDocs.docs) {
    const entry = counts.get(doc.get("category")) ?? { total: 0, published: 0 };
    entry.total++;
    if (doc.get("status") === "published") entry.published++;
    counts.set(doc.get("category"), entry);
  }
  return list.map((category) => ({
    ...category,
    themeCount: counts.get(category.slug)?.total ?? 0,
    publishedCount: counts.get(category.slug)?.published ?? 0,
  }));
}

// --- Public reads (cached until an admin saves) ---

// The cached functions throw on a Firestore error, so a failure is never stored; the
// wrappers fall back to an empty list for that one request and the next one tries again.
const cachedPublishedThemes = unstable_cache(
  async (): Promise<ShopifyTheme[]> => {
    // Single-field filter: covered by Firestore's automatic index.
    const snapshot = await themes().where("status", "==", "published").get();
    return snapshot.docs.map(toTheme).filter(isPresent).sort(byFeatured);
  },
  // Bump the version when the theme schema gains fields, so copies cached by the previous
  // deploy (which lack them) are never served to the new code.
  ["published-shopify-themes", "v4"],
  { tags: [THEMES_TAG], revalidate: 3600 },
);

const cachedThemeCategories = unstable_cache(listAllCategories, ["shopify-theme-categories"], {
  tags: [THEMES_TAG],
  revalidate: 3600,
});

export async function getPublishedThemes(): Promise<ShopifyTheme[]> {
  try {
    return await cachedPublishedThemes();
  } catch (error) {
    // A Firestore outage shows an empty catalog instead of a crashed page.
    logger.error("Failed to load published themes", error);
    return [];
  }
}

export async function getThemeCategories(): Promise<ThemeCategory[]> {
  try {
    return await cachedThemeCategories();
  } catch (error) {
    logger.error("Failed to load theme categories", error);
    return [];
  }
}

export async function getPublishedTheme(slug: string): Promise<ShopifyTheme | undefined> {
  return (await getPublishedThemes()).find((theme) => theme.slug === slug);
}

/** A published theme by slug, or by an old slug it used to have (then renamed is true). */
export async function resolvePublishedTheme(slug: string): Promise<{ theme?: ShopifyTheme; renamed: boolean }> {
  const published = await getPublishedThemes();
  const current = published.find((theme) => theme.slug === slug);
  if (current) return { theme: current, renamed: false };
  return { theme: published.find((theme) => theme.previousSlugs.includes(slug)), renamed: true };
}

/** Admin preview: any status, uncached, so a draft shows exactly as last saved. */
export async function getThemeForPreview(slug: string): Promise<ShopifyTheme | undefined> {
  const snapshot = await themes().where("slug", "==", slug).limit(1).get();
  return snapshot.empty ? undefined : (toTheme(snapshot.docs[0]) ?? undefined);
}

// --- Shared write helpers ---

/** Public pages read through the cache; refresh it after every change. */
function refreshPublicPages() {
  // Expire now, not "max": with stale-while-revalidate the revalidatePath re-renders below
  // would read the old cached data and keep it for up to an hour.
  revalidateTag(THEMES_TAG, { expire: 0 });
  revalidatePath("/[locale]/our-shopify-themes", "layout");
  // The homepage showcase reads the same data.
  revalidatePath("/[locale]", "page");
  revalidatePath("/sitemap.xml");
}

/** Each category needs its own slug and its own name in both languages. */
async function assertCategoryUnique(input: ThemeCategoryInput, exceptId?: string) {
  const others = (await categories().select("slug", "name", "previousSlugs").get()).docs.filter((doc) => doc.id !== exceptId);
  for (const doc of others) {
    if (sameText(doc.get("slug") ?? "", input.slug)) {
      throw new ThemeStoreError(`Another category already uses the slug "${input.slug}"`, "slug");
    }
    // An old slug still redirects to its category, so it can't be handed to another one.
    if ((doc.get("previousSlugs") ?? []).some((old: string) => sameText(old, input.slug))) {
      throw new ThemeStoreError(`"${input.slug}" used to belong to "${doc.get("name.en")}" and still redirects there`, "slug");
    }
    for (const lang of ["en", "de"] as const) {
      if (sameText(doc.get(`name.${lang}`) ?? "", input.name[lang])) {
        throw new ThemeStoreError(`Another category is already called "${input.name[lang]}"`, `name.${lang}`);
      }
    }
  }
}

async function assertCategoryExists(slug: string) {
  const snapshot = await categories().where("slug", "==", slug).limit(1).get();
  if (snapshot.empty) throw new ThemeStoreError("Pick a category from the list", "category", 400);
}

/** Every screenshot a theme or any saved version still points at. */
async function imagesInUse(): Promise<Set<string>> {
  const [current, saved] = await Promise.all([
    themes().select("homeImage", "productImage", "mobileImage", "gallery").get(),
    // History can bring an old screenshot back, so its files stay until the version is gone.
    initFirebaseAdmin()
      .collectionGroup("versions")
      .select("theme.homeImage", "theme.productImage", "theme.mobileImage", "theme.gallery")
      .get(),
  ]);
  return new Set([
    ...current.docs.flatMap((doc) => imageSrcs(doc.data())),
    ...saved.docs.flatMap((doc) => imageSrcs(doc.get("theme"))),
  ]);
}

/**
 * Deletes uploaded screenshots that nothing references any more. Files in /public are left alone.
 * Best effort: a failed cleanup leaves an orphan file, never a broken theme.
 */
async function removeUnusedImages(candidates: string[], keep: string[] = []) {
  const uploaded = candidates.filter((src) => storagePathFromSrc(src) !== null);
  if (!uploaded.length) return;
  try {
    const paths = unusedImages(uploaded, keep, await imagesInUse())
      .map(storagePathFromSrc)
      .filter(isPresent);
    if (paths.length) await deletePrivate(...paths);
  } catch (error) {
    logger.warn("Theme image cleanup failed", { candidates: uploaded, error: String(error) });
  }
}

/**
 * Deletes the ZIPs of themes that are gone. A replaced ZIP is kept: saved versions still point
 * at it, so restoring one brings a working download back.
 */
async function removeUnusedDownloads(candidates: unknown[]) {
  const ids = [...new Set(candidates.filter((id): id is string => typeof id === "string"))];
  if (!ids.length) return;
  try {
    const snapshot = await themes().select("download").get();
    const inUse = new Set(snapshot.docs.map((doc) => doc.get("download")?.id).filter(isPresent));
    for (const id of ids) if (!inUse.has(id)) await deletePrivatePrefix(themeDownloadPrefix(id));
  } catch (error) {
    logger.warn("Theme ZIP cleanup failed", { candidates: ids, error: String(error) });
  }
}

// --- Theme writes ---

/** Fields the server owns; the form never sends them, so a save can't clobber them. */
const SERVER_FIELDS = ["views", "order", "previousSlugs", "updatedBy", "createdAt", "updatedAt"] as const;

/** Keeps the last few saved versions of each theme, newest first, for the admin's history list. */
const VERSIONS_KEPT = 20;

const versions = (id: string) => themes().doc(id).collection("versions");

/** The editable fields of a stored theme, as the form would send them. */
function editableFields(data: DocumentData): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...data };
  SERVER_FIELDS.forEach((key) => delete copy[key]);
  return copy;
}

/** A slug may not match another theme's current slug, or an old slug that still redirects there. */
async function assertThemeSlugFree(slug: string, exceptId?: string) {
  const [current, previous] = await Promise.all([
    themes().where("slug", "==", slug).limit(2).get(),
    themes().where("previousSlugs", "array-contains", slug).limit(2).get(),
  ]);
  if (current.docs.some((doc) => doc.id !== exceptId)) {
    throw new ThemeStoreError(`Another theme already uses the slug "${slug}"`, "slug");
  }
  const owner = previous.docs.find((doc) => doc.id !== exceptId);
  if (owner) {
    throw new ThemeStoreError(`"${slug}" used to belong to "${owner.get("name")} ${owner.get("variant")}" and still redirects there`, "slug");
  }
}

export async function createTheme(input: ShopifyThemeInput, editor: Editor): Promise<string> {
  await Promise.all([assertThemeSlugFree(input.slug), assertCategoryExists(input.category)]);
  // New themes join the end of the Featured order.
  const last = await themes().orderBy("order", "desc").limit(1).get();
  const ref = await themes().add({
    ...input,
    views: 0,
    order: last.empty ? 0 : Number(last.docs[0].get("order") ?? 0) + 1,
    previousSlugs: [],
    updatedBy: editor,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  refreshPublicPages();
  return ref.id;
}

/**
 * Returns false when the theme no longer exists. The version being replaced is kept in
 * history; a slug change keeps the old slug as a redirect.
 */
export async function updateTheme(id: string, input: ShopifyThemeInput, editor: Editor): Promise<boolean> {
  const ref = themes().doc(id);
  const existing = await ref.get();
  if (!existing.exists) return false;
  await Promise.all([assertThemeSlugFree(input.slug, id), assertCategoryExists(input.category)]);

  const data = existing.data() ?? {};
  const oldSlug: string | undefined = data.slug;
  const previousSlugs = nextPreviousSlugs(data.previousSlugs ?? [], oldSlug, input.slug);

  const batch = initFirebaseAdmin().batch();
  batch.set(versions(id).doc(), {
    theme: editableFields(data),
    savedBy: data.updatedBy ?? "",
    savedAt: data.updatedAt ?? FieldValue.serverTimestamp(),
  });
  // set() without merge: the form sends every editable field, and stale ones must go.
  batch.set(ref, {
    ...input,
    views: data.views ?? 0,
    order: data.order ?? 0,
    previousSlugs,
    updatedBy: editor,
    createdAt: data.createdAt ?? FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  await batch.commit();
  await trimVersions(id);
  await removeUnusedImages(imageSrcs(data), imageSrcs(input));
  refreshPublicPages();
  return true;
}

async function trimVersions(id: string) {
  try {
    const old = await versions(id).orderBy("savedAt", "desc").offset(VERSIONS_KEPT).get();
    if (old.empty) return;
    const batch = initFirebaseAdmin().batch();
    old.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    await removeUnusedImages(old.docs.flatMap((doc) => imageSrcs(doc.get("theme"))));
  } catch (error) {
    logger.warn("Theme version cleanup failed", { id, error: String(error) });
  }
}

export async function listThemeVersions(id: string): Promise<ThemeVersion[]> {
  const snapshot = await versions(id).orderBy("savedAt", "desc").limit(VERSIONS_KEPT).get();
  return snapshot.docs.flatMap((doc) => {
    const parsed = shopifyThemeInputSchema.safeParse(doc.get("theme"));
    if (!parsed.success) return [];
    return [{ id: doc.id, savedAt: toIso(doc.get("savedAt")), savedBy: doc.get("savedBy") ?? "", theme: parsed.data }];
  });
}

/** Deletes a theme's history; returns the screenshots those versions used. */
async function deleteVersions(id: string): Promise<string[]> {
  const snapshot = await versions(id).get();
  if (snapshot.empty) return [];
  const writer = initFirebaseAdmin().bulkWriter();
  snapshot.docs.forEach((doc) => writer.delete(doc.ref));
  await writer.close();
  return snapshot.docs.flatMap((doc) => imageSrcs(doc.get("theme")));
}

/** Firestore caps a batch at 500 writes. */
const BATCH_LIMIT = 450;

/**
 * Deletes the themes that still exist, in batches that each succeed or fail whole, then
 * cleans up history and screenshots and refreshes the site once. Returns the deleted ones.
 */
async function deleteThemes(ids: string[]): Promise<DocumentSnapshot[]> {
  const snapshots = ids.length ? await initFirebaseAdmin().getAll(...ids.map((id) => themes().doc(id))) : [];
  const found = snapshots.filter((snap) => snap.exists);
  const deleted: DocumentSnapshot[] = [];
  try {
    for (let i = 0; i < found.length; i += BATCH_LIMIT) {
      const chunk = found.slice(i, i + BATCH_LIMIT);
      const batch = initFirebaseAdmin().batch();
      chunk.forEach((snap) => batch.delete(snap.ref));
      await batch.commit();
      deleted.push(...chunk);
    }
  } finally {
    // Whatever was deleted, even if a later batch failed, gets tidied up and leaves the site.
    if (deleted.length) {
      const historySrcs = await Promise.all(
        deleted.map((snap) =>
          deleteVersions(snap.id).catch((error: unknown) => {
            logger.warn("Theme history cleanup failed", { id: snap.id, error: String(error) });
            return [];
          }),
        ),
      );
      await removeUnusedImages([...deleted.flatMap((snap) => imageSrcs(snap.data())), ...historySrcs.flat()]);
      await removeUnusedDownloads(deleted.map((snap) => snap.get("download")?.id));
      refreshPublicPages();
    }
  }
  return deleted;
}

/** Returns false when the theme no longer exists. */
export async function deleteTheme(id: string): Promise<ShopifyTheme | null | false> {
  const [snapshot] = await deleteThemes([id]);
  return snapshot ? toTheme(snapshot) : false;
}

/** Publish, unpublish or delete several themes. Returns how many were changed. */
export async function bulkUpdateThemes(ids: string[], action: "publish" | "draft" | "delete", editor: Editor): Promise<number> {
  if (action === "delete") return (await deleteThemes(ids)).length;
  const snapshots = await initFirebaseAdmin().getAll(...ids.map((id) => themes().doc(id)));
  const found = snapshots.filter((snap) => snap.exists);
  const batch = initFirebaseAdmin().batch();
  found.forEach((snap) =>
    batch.update(snap.ref, {
      status: action === "publish" ? "published" : "draft",
      updatedBy: editor,
      updatedAt: FieldValue.serverTimestamp(),
    }),
  );
  await batch.commit();
  refreshPublicPages();
  return found.length;
}

/** Saves the Featured order. The list must name every theme exactly once. */
export async function reorderThemes(ids: string[], editor: Editor): Promise<void> {
  const snapshot = await themes().select().get();
  const known = new Set(snapshot.docs.map((doc) => doc.id));
  if (ids.length !== known.size || new Set(ids).size !== ids.length || ids.some((id) => !known.has(id))) {
    throw new ThemeStoreError("The theme list changed. Reload and try again.", "order");
  }
  const batch = initFirebaseAdmin().batch();
  ids.forEach((id, order) => batch.update(themes().doc(id), { order, updatedBy: editor }));
  await batch.commit();
  refreshPublicPages();
}

/** One marker per visitor, theme and day; a Firestore TTL policy on `expiresAt` clears old ones. */
const VIEW_MARKERS = "theme_view_markers";
const ALREADY_EXISTS = 6;

/**
 * Counts one detail page visit, at most once a day per visitor (a hashed IP, never stored raw).
 * Doesn't refresh the page cache: views only affect sorting, and the hourly revalidation picks
 * the new numbers up. Returns false when no published theme has this slug.
 */
export async function recordThemeView(slug: string, visitor: string): Promise<boolean> {
  const snapshot = await themes().where("slug", "==", slug).where("status", "==", "published").limit(1).get();
  if (snapshot.empty) return false;

  const day = new Date().toISOString().slice(0, 10);
  const key = createHash("sha256").update(`${visitor}|${slug}|${day}`).digest("hex").slice(0, 40);
  try {
    // create() fails when the marker exists, so repeats and parallel requests count once.
    await initFirebaseAdmin()
      .collection(VIEW_MARKERS)
      .doc(key)
      .create({ expiresAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000) });
  } catch (error) {
    if ((error as { code?: number }).code === ALREADY_EXISTS) return true;
    throw error;
  }
  await snapshot.docs[0].ref.update({ views: FieldValue.increment(1) });
  return true;
}

/** Deletes uploads that ended up unused (a cancelled form, a replaced image), if no theme uses them. */
export async function cleanupUploadedImages(srcs: string[]): Promise<void> {
  await removeUnusedImages(srcs);
}

// --- Category writes ---

/** Who made the change, as shown in the admin's "Updated" column. */
export type Editor = string;

export async function createCategory(input: ThemeCategoryInput, editor: Editor): Promise<string> {
  await assertCategoryUnique(input);
  // New categories go to the end of the filter; drag and drop moves them from there.
  const last = await categories().orderBy("order", "desc").limit(1).get();
  const order = last.empty ? 0 : Number(last.docs[0].get("order") ?? 0) + 1;
  const ref = await categories().add({
    ...input,
    order,
    previousSlugs: [],
    updatedBy: editor,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  refreshPublicPages();
  return ref.id;
}

/**
 * Returns false when the category no longer exists. Renaming the slug moves its themes
 * along and remembers the old slug, so links with ?category={old} keep working.
 */
export async function updateCategory(id: string, input: ThemeCategoryInput, editor: Editor): Promise<boolean> {
  const ref = categories().doc(id);
  const existing = await ref.get();
  if (!existing.exists) return false;
  await assertCategoryUnique(input, id);

  const oldSlug: string | undefined = existing.get("slug");
  const known: string[] = existing.get("previousSlugs") ?? [];
  const previousSlugs = nextPreviousSlugs(known, oldSlug, input.slug);

  const batch = initFirebaseAdmin().batch();
  batch.set(ref, {
    ...input,
    order: existing.get("order") ?? 0,
    previousSlugs,
    updatedBy: editor,
    createdAt: existing.get("createdAt") ?? FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  if (oldSlug && oldSlug !== input.slug) {
    // Same batch, so themes never point at a slug that no longer exists.
    const used = await themes().where("category", "==", oldSlug).get();
    used.docs.forEach((doc) => batch.update(doc.ref, { category: input.slug, updatedAt: FieldValue.serverTimestamp() }));
  }
  await batch.commit();
  refreshPublicPages();
  return true;
}

/**
 * Saves the order from the admin list. The list must name every category exactly once,
 * so a stale browser tab can't drop or duplicate positions.
 */
export async function reorderCategories(ids: string[], editor: Editor): Promise<void> {
  const snapshot = await categories().select().get();
  const known = new Set(snapshot.docs.map((doc) => doc.id));
  if (ids.length !== known.size || new Set(ids).size !== ids.length || ids.some((id) => !known.has(id))) {
    throw new ThemeStoreError("The category list changed. Reload and try again.", "order");
  }
  const batch = initFirebaseAdmin().batch();
  ids.forEach((id, order) =>
    batch.update(categories().doc(id), { order, updatedBy: editor, updatedAt: FieldValue.serverTimestamp() }),
  );
  await batch.commit();
  refreshPublicPages();
}

/**
 * Returns false when the category no longer exists. A category with themes is only deleted
 * when `moveTo` names another category to take them; otherwise it's refused.
 */
export async function deleteCategory(
  id: string,
  moveTo?: string,
): Promise<{ category: ThemeCategory | null; moved: number } | false> {
  const ref = categories().doc(id);
  const snapshot = await ref.get();
  if (!snapshot.exists) return false;

  const slug = snapshot.get("slug");
  const used = await themes().where("category", "==", slug).get();
  if (!used.empty && !moveTo) {
    const count = used.size;
    throw new ThemeStoreError(
      `${count} ${count === 1 ? "theme uses" : "themes use"} this category. Pick a category to move ${count === 1 ? "it" : "them"} to.`,
      "moveTo",
    );
  }
  if (!used.empty && moveTo) {
    if (moveTo === slug) throw new ThemeStoreError("Pick a different category to move the themes to", "moveTo", 400);
    await assertCategoryExists(moveTo).catch(() => {
      throw new ThemeStoreError("That category no longer exists", "moveTo", 400);
    });
  }

  // One batch: the themes move and the category disappears together.
  const batch = initFirebaseAdmin().batch();
  used.docs.forEach((doc) => batch.update(doc.ref, { category: moveTo, updatedAt: FieldValue.serverTimestamp() }));
  batch.delete(ref);
  await batch.commit();
  refreshPublicPages();
  return { category: toCategory(snapshot), moved: used.size };
}

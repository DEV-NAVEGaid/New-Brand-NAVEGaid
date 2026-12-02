"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  Eye,
  GripVertical,
  Loader2,
  Pencil,
  Plus,
  Search,
  Tags,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  themeCategoryInputSchema,
  type AdminThemeCategory,
  type ThemeCategoryInput,
} from "@/lib/schemas/shopifyTheme";
import { moveItem } from "./ListEditor";
import { Skeleton } from "./Skeleton";
import TablePagination, { paginate, type PageSize } from "./TablePagination";

interface CategoriesPanelProps {
  csrfToken: string;
  onLogout: () => void;
  onToast: (message: string) => void;
  /** Opens the Themes tab filtered to this category. */
  onViewThemes: (categorySlug: string) => void;
}

interface FormState {
  slug: string;
  nameEn: string;
  nameDe: string;
  visible: boolean;
  descriptionEn: string;
  descriptionDe: string;
  seoTitleEn: string;
  seoTitleDe: string;
}

type Issue = { path: PropertyKey[]; message: string };
type SortKey = "manual" | "name-asc" | "name-desc" | "created-desc" | "created-asc";

const EMPTY_FORM: FormState = {
  slug: "",
  nameEn: "",
  nameDe: "",
  visible: true,
  descriptionEn: "",
  descriptionDe: "",
  seoTitleEn: "",
  seoTitleDe: "",
};

// Mirrors the server: the homepage shows this many chips, then "+N more styles".
const HOMEPAGE_TABS = 5;
const UNDO_MS = 8000;

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

/** Same text ignoring case, accents and spacing; matches the server's uniqueness rule. */
const normalize = (value: string) =>
  value.normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim().toLowerCase();

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

// Form fields are flat; zod paths are nested ("name.en").
const FIELD_FOR_PATH: Record<string, keyof FormState> = {
  slug: "slug",
  "name.en": "nameEn",
  "name.de": "nameDe",
  "description.en": "descriptionEn",
  "description.de": "descriptionDe",
  "seoTitle.en": "seoTitleEn",
  "seoTitle.de": "seoTitleDe",
};

const toInput = (form: FormState) => ({
  slug: form.slug,
  name: { en: form.nameEn, de: form.nameDe },
  visible: form.visible,
  description: { en: form.descriptionEn, de: form.descriptionDe },
  seoTitle: { en: form.seoTitleEn, de: form.seoTitleDe },
});

const inputOf = (category: AdminThemeCategory): ThemeCategoryInput => ({
  slug: category.slug,
  name: category.name,
  visible: category.visible,
  description: category.description,
  seoTitle: category.seoTitle,
});

const fieldLabel = "text-sm font-medium text-ops-ink";
const textareaClass =
  "flex min-h-[72px] w-full rounded-md border border-ops-line bg-white px-3 py-2 text-sm text-ops-ink placeholder:text-ops-muted/70 transition-[border-color,box-shadow] focus:outline-none focus:border-ops-ink/50 focus:ring-2 focus:ring-ops-ink/10";

const SORTERS: Record<Exclude<SortKey, "manual">, (a: AdminThemeCategory, b: AdminThemeCategory) => number> = {
  "name-asc": (a, b) => a.name.en.localeCompare(b.name.en),
  "name-desc": (a, b) => b.name.en.localeCompare(a.name.en),
  "created-desc": (a, b) => b.createdAt.localeCompare(a.createdAt),
  "created-asc": (a, b) => a.createdAt.localeCompare(b.createdAt),
};

export default function CategoriesPanel({ csrfToken, onLogout, onToast, onViewThemes }: CategoriesPanelProps) {
  const [categories, setCategories] = useState<AdminThemeCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState("");

  // null = closed; "new" = creating; otherwise the category being edited
  const [editing, setEditing] = useState<AdminThemeCategory | "new" | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [slugTouched, setSlugTouched] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("manual");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(10);
  const [showPreview, setShowPreview] = useState(false);

  const [dragId, setDragId] = useState<string | null>(null);
  // The order before a drag started, to detect a real change and to roll back on failure.
  const dragStartOrder = useRef<AdminThemeCategory[] | null>(null);
  const [reorderError, setReorderError] = useState("");

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameError, setRenameError] = useState("");

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const selectAllRef = useRef<HTMLInputElement>(null);

  // One category from its row, or several from the selection toolbar.
  const [pendingDelete, setPendingDelete] = useState<AdminThemeCategory[] | null>(null);
  const [moveTo, setMoveTo] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  // Last delete, while it can still be undone (only when no themes were moved).
  const [undo, setUndo] = useState<{ deleted: AdminThemeCategory[]; order: string[] } | null>(null);
  const [undoing, setUndoing] = useState(false);

  // Read through a ref so the periodic CSRF refresh doesn't refetch the list.
  const csrfRef = useRef(csrfToken);
  csrfRef.current = csrfToken;

  const request = useCallback(
    async <T,>(path: string, init?: { method: "POST" | "PUT" | "DELETE"; body?: unknown }): Promise<T> => {
      const res = await fetch(path, {
        method: init?.method ?? "GET",
        headers: init
          ? { "X-CSRF-Token": csrfRef.current, ...(init.body !== undefined && { "Content-Type": "application/json" }) }
          : undefined,
        body: init?.body === undefined ? undefined : JSON.stringify(init.body),
        credentials: "same-origin",
      });
      const data = await res.json().catch(() => null);
      if (res.status === 401) {
        onLogout();
        throw new Error("Session ended. Sign in again.");
      }
      if (!res.ok) {
        const error = new Error(data?.error || `Request failed (${res.status})`) as Error & { data?: unknown };
        error.data = data;
        throw error;
      }
      return data as T;
    },
    [onLogout],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setListError("");
    try {
      setCategories((await request<{ categories: AdminThemeCategory[] }>("/api/admin/theme-categories")).categories);
    } catch (err) {
      setListError(err instanceof Error ? err.message : "Couldn't load categories");
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    load();
  }, [load]);

  // The undo offer expires on its own.
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [undo]);

  // --- Create / edit ---

  const openEditor = (category: AdminThemeCategory | "new") => {
    setEditing(category);
    setForm(
      category === "new"
        ? EMPTY_FORM
        : {
            slug: category.slug,
            nameEn: category.name.en,
            nameDe: category.name.de,
            visible: category.visible,
            descriptionEn: category.description.en,
            descriptionDe: category.description.de,
            seoTitleEn: category.seoTitle.en,
            seoTitleDe: category.seoTitle.de,
          },
    );
    setSlugTouched(category !== "new");
    setErrors({});
    setSaveError("");
  };

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (key === "nameEn" && !slugTouched) next.slug = slugify(String(value));
      return next;
    });
    setErrors((current) => ({ ...current, [key]: undefined, ...(key === "nameEn" && !slugTouched && { slug: undefined }) }));
  };

  const applyIssues = (issues: Issue[]) => {
    const next: Partial<Record<keyof FormState, string>> = {};
    for (const issue of issues) {
      const field = FIELD_FOR_PATH[issue.path.map(String).join(".")];
      if (field) next[field] ??= issue.message;
    }
    setErrors(next);
  };

  /** Duplicate names or slugs among the other categories; the server checks the same rule. */
  const findDuplicates = (input: ThemeCategoryInput, exceptId?: string) => {
    const found: Partial<Record<keyof FormState, string>> = {};
    for (const other of categories.filter((c) => c.id !== exceptId)) {
      if (normalize(other.slug) === normalize(input.slug)) found.slug ??= `“${other.name.en}” already uses this slug`;
      if (other.previousSlugs.some((old) => normalize(old) === normalize(input.slug))) {
        found.slug ??= `This slug used to belong to “${other.name.en}” and still redirects there`;
      }
      if (normalize(other.name.en) === normalize(input.name.en)) found.nameEn ??= "Another category already has this name";
      if (normalize(other.name.de) === normalize(input.name.de)) found.nameDe ??= "Another category already has this name";
    }
    return found;
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaveError("");
    const parsed = themeCategoryInputSchema.safeParse(toInput(form));
    if (!parsed.success) {
      applyIssues(parsed.error.issues);
      return;
    }
    const duplicates = findDuplicates(parsed.data, editing === "new" ? undefined : editing?.id);
    if (Object.keys(duplicates).length) {
      setErrors(duplicates);
      return;
    }

    setSaving(true);
    try {
      if (editing === "new") {
        await request("/api/admin/theme-categories", { method: "POST", body: parsed.data });
        onToast("Category created");
      } else if (editing) {
        await request(`/api/admin/theme-categories/${editing.id}`, { method: "PUT", body: parsed.data });
        onToast(
          editing.slug === parsed.data.slug
            ? "Category saved"
            : "Category saved. Its themes moved along, and the old link redirects here.",
        );
      }
      setEditing(null);
      load();
    } catch (err) {
      const data = (err as Error & { data?: { field?: string; issues?: Issue[] } }).data;
      if (data?.issues) applyIssues(data.issues);
      if (data?.field) setErrors((current) => ({ ...current, [FIELD_FOR_PATH[data.field as string] ?? "slug"]: (err as Error).message }));
      else setSaveError(err instanceof Error ? err.message : "Couldn't save the category");
    } finally {
      setSaving(false);
    }
  };

  /** Saves one category with some fields changed, optimistically. */
  const quickSave = async (category: AdminThemeCategory, changes: Partial<ThemeCategoryInput>, done: string) => {
    const input = { ...inputOf(category), ...changes };
    const previous = categories;
    setCategories((current) => current.map((c) => (c.id === category.id ? { ...c, ...input } : c)));
    try {
      await request(`/api/admin/theme-categories/${category.id}`, { method: "PUT", body: input });
      onToast(done);
      load();
      return true;
    } catch (err) {
      setCategories(previous);
      setListError(err instanceof Error ? err.message : "Couldn't save the category");
      return false;
    }
  };

  // --- Inline rename (English name) ---

  const startRename = (category: AdminThemeCategory) => {
    setRenamingId(category.id);
    setRenameValue(category.name.en);
    setRenameError("");
  };

  const commitRename = async (category: AdminThemeCategory) => {
    const name = renameValue.trim();
    if (!name || name === category.name.en) return setRenamingId(null);
    const duplicate = findDuplicates({ ...inputOf(category), name: { ...category.name, en: name } }, category.id).nameEn;
    if (duplicate || name.length > 40) {
      setRenameError(duplicate ?? "Keep it under 40 characters");
      return;
    }
    setRenamingId(null);
    await quickSave(category, { name: { ...category.name, en: name } }, "Category renamed");
  };

  // --- Order ---

  const saveOrder = async (next: AdminThemeCategory[], previous: AdminThemeCategory[]) => {
    setReorderError("");
    try {
      await request("/api/admin/theme-categories/reorder", { method: "POST", body: { ids: next.map((c) => c.id) } });
      onToast("Order saved");
    } catch (err) {
      setCategories(previous);
      setReorderError(err instanceof Error ? err.message : "Couldn't save the order");
    }
  };

  const moveBy = (category: AdminThemeCategory, step: number) => {
    const index = categories.indexOf(category);
    const next = moveItem(categories, index, index + step);
    if (next === categories) return;
    const previous = categories;
    setCategories(next);
    saveOrder(next, previous);
  };

  /** Keyboard reorder on the drag handle: ↑/↓ move one place. */
  const handleGripKey = (event: KeyboardEvent, category: AdminThemeCategory) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    moveBy(category, event.key === "ArrowUp" ? -1 : 1);
    // Keep focus on the handle as the row moves.
    requestAnimationFrame(() => document.getElementById(`grip-${category.id}`)?.focus());
  };

  const finishDrag = () => {
    const before = dragStartOrder.current;
    dragStartOrder.current = null;
    setDragId(null);
    if (before && before.some((c, i) => c.id !== categories[i]?.id)) saveOrder(categories, before);
  };

  // --- List: search, sort, pages ---

  const search = query.trim().toLowerCase();
  const filtered = search
    ? categories.filter((c) => [c.name.en, c.name.de, c.slug].some((text) => text.toLowerCase().includes(search)))
    : categories;
  const sorted = sort === "manual" ? filtered : [...filtered].sort(SORTERS[sort]);
  const paged = paginate(sorted, page, pageSize);
  const pageRows = paged.rows;
  // Reordering only makes sense on the real order: no search, no column sort.
  const canReorder = !search && sort === "manual" && categories.length > 1;

  const toggleSort = (column: "name" | "created") => {
    setSort((current) =>
      column === "name"
        ? current === "name-asc" ? "name-desc" : current === "name-desc" ? "manual" : "name-asc"
        : current === "created-desc" ? "created-asc" : current === "created-asc" ? "manual" : "created-desc",
    );
    setPage(1);
  };

  const sortIcon = (column: "name" | "created") => {
    const [col, dir] = sort.split("-");
    if (col !== column) return <ArrowUpDown className="h-3.5 w-3.5 opacity-40" />;
    return dir === "asc" ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />;
  };

  // --- Selection ---

  const pageSelected = pageRows.filter((c) => selected.has(c.id)).length;
  const allPageSelected = pageRows.length > 0 && pageSelected === pageRows.length;
  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = pageSelected > 0 && !allPageSelected;
  }, [pageSelected, allPageSelected]);

  const toggleAll = () =>
    setSelected((current) => {
      const next = new Set(current);
      pageRows.forEach((c) => (allPageSelected ? next.delete(c.id) : next.add(c.id)));
      return next;
    });

  const toggleOne = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const selectedCategories = categories.filter((c) => selected.has(c.id));

  // --- Delete & undo ---

  const pendingThemes = pendingDelete?.reduce((sum, c) => sum + c.themeCount, 0) ?? 0;
  const moveTargets = categories.filter((c) => !pendingDelete?.some((p) => p.id === c.id));

  const openDelete = (list: AdminThemeCategory[]) => {
    setPendingDelete(list);
    setMoveTo("");
    setDeleteError("");
  };

  // One request per category, so one failure doesn't block the rest.
  const handleDelete = async () => {
    if (!pendingDelete?.length) return;
    if (pendingThemes > 0 && !moveTo) {
      setDeleteError("Pick a category to move the themes to.");
      return;
    }
    setDeleting(true);
    setDeleteError("");
    const order = categories.map((c) => c.id);
    const failed: string[] = [];
    const deleted: AdminThemeCategory[] = [];
    for (const category of pendingDelete) {
      try {
        const target = category.themeCount > 0 ? `?moveTo=${encodeURIComponent(moveTo)}` : "";
        await request(`/api/admin/theme-categories/${category.id}${target}`, { method: "DELETE" });
        deleted.push(category);
        setSelected((current) => {
          const next = new Set(current);
          next.delete(category.id);
          return next;
        });
      } catch (err) {
        failed.push(`${category.name.en}: ${err instanceof Error ? err.message : "couldn't delete"}`);
      }
    }
    setDeleting(false);
    if (deleted.length) {
      const moved = deleted.reduce((sum, c) => sum + c.themeCount, 0);
      // Undo can only bring the category back, not un-move its themes.
      if (moved === 0) setUndo({ deleted, order });
      onToast(
        `${deleted.length === 1 ? "Category" : `${deleted.length} categories`} deleted` +
          (moved ? `, ${moved} ${moved === 1 ? "theme" : "themes"} moved` : ""),
      );
      load();
    }
    if (failed.length) {
      setPendingDelete(pendingDelete.filter((c) => failed.some((f) => f.startsWith(`${c.name.en}:`))));
      setDeleteError(failed.join("\n"));
    } else {
      setPendingDelete(null);
    }
  };

  /** Recreates the deleted categories (new IDs) and puts them back in their old places. */
  const handleUndo = async () => {
    if (!undo) return;
    setUndoing(true);
    try {
      // Safe to retry: categories already back from an earlier, interrupted undo are skipped.
      const before = await request<{ categories: AdminThemeCategory[] }>("/api/admin/theme-categories");
      const restoredIds = new Map<string, string>();
      for (const category of undo.deleted) {
        const existing = before.categories.find((c) => c.slug === category.slug);
        if (existing) {
          restoredIds.set(category.id, existing.id);
          continue;
        }
        const { id } = await request<{ id: string }>("/api/admin/theme-categories", { method: "POST", body: inputOf(category) });
        restoredIds.set(category.id, id);
      }
      setUndo(null);
      onToast(undo.deleted.length === 1 ? "Category restored" : `${undo.deleted.length} categories restored`);
      await restoreOrder(restoredIds);
    } catch (err) {
      setListError(err instanceof Error ? err.message : "Couldn't undo the delete. Try Undo again.");
    } finally {
      setUndoing(false);
      load();
    }
  };

  /** Puts restored categories back in their old places; anything created since goes at the end. */
  const restoreOrder = async (restoredIds: Map<string, string>) => {
    if (!undo) return;
    try {
      const current = await request<{ categories: AdminThemeCategory[] }>("/api/admin/theme-categories");
      const live = new Set(current.categories.map((c) => c.id));
      const ids = undo.order.map((id) => restoredIds.get(id) ?? id).filter((id) => live.has(id));
      const rest = current.categories.map((c) => c.id).filter((id) => !ids.includes(id));
      await request("/api/admin/theme-categories/reorder", { method: "POST", body: { ids: [...ids, ...rest] } });
    } catch {
      // The categories are back; only their position may be off, and drag and drop fixes that.
      onToast("Categories restored, but their order couldn't be put back");
    }
  };

  // --- Preview of how the order shows up on the site ---

  const visibleCategories = categories.filter((c) => c.visible);
  const homepageCategories = visibleCategories.filter((c) => c.publishedCount > 0);

  const chip = "rounded-full border px-3 py-1 text-xs";

  return (
    <section className="rounded-lg border border-ops-line bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ops-line px-4 py-3">
        <div>
          <h3 className="font-outfit text-base font-light">Categories</h3>
          <p className="mt-0.5 text-xs text-ops-muted">Filter chips on the catalog, in this order. New ones go last.</p>
        </div>
        <div className="flex gap-2">
          {categories.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => setShowPreview((v) => !v)} aria-expanded={showPreview}>
              <Eye className="h-4 w-4" />
              {showPreview ? "Hide preview" : "Preview on site"}
            </Button>
          )}
          <Button size="sm" onClick={() => openEditor("new")}>
            <Plus className="h-4 w-4" />
            New category
          </Button>
        </div>
      </div>

      {showPreview && (
        <div className="space-y-4 border-b border-ops-line bg-ops-paper/50 px-4 py-4">
          <div>
            <p className="mb-2 text-xs font-medium text-ops-muted">Catalog filter</p>
            <div className="flex flex-wrap gap-1.5">
              <span className={`${chip} border-ops-ink bg-ops-ink text-white`}>View All</span>
              {visibleCategories.map((c) => (
                <span key={c.id} className={`${chip} border-ops-line bg-white ${c.publishedCount ? "" : "text-ops-muted"}`}>
                  {c.name.en}
                  {!c.publishedCount && <span className="ml-1.5 text-[10px] uppercase tracking-wide">Coming soon</span>}
                </span>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs font-medium text-ops-muted">
              Homepage showcase <span className="font-normal">(categories with a published theme)</span>
            </p>
            {homepageCategories.length > 1 ? (
              <div className="flex flex-wrap gap-1.5">
                {homepageCategories.slice(0, HOMEPAGE_TABS).map((c, i) => (
                  <span key={c.id} className={`${chip} ${i === 0 ? "border-ops-ink bg-white" : "border-ops-line bg-white text-ops-muted"}`}>
                    {c.name.en}
                  </span>
                ))}
                {homepageCategories.length > HOMEPAGE_TABS && (
                  <span className={`${chip} border-dashed border-ops-line text-ops-muted`}>
                    +{homepageCategories.length - HOMEPAGE_TABS} more styles
                  </span>
                )}
              </div>
            ) : (
              <p className="text-xs text-ops-muted">
                {homepageCategories.length === 1 ? "One category: shown without chips." : "Hidden until a theme is published."}
              </p>
            )}
          </div>
        </div>
      )}

      {categories.length > 0 && (
        <div className="border-b border-ops-line px-4 py-3">
          <div className="flex h-9 items-center gap-2 rounded-lg border border-ops-line bg-white px-3 transition-[border-color,box-shadow] focus-within:border-ops-ink/50 focus-within:ring-2 focus-within:ring-ops-ink/10">
            <Search className="h-4 w-4 shrink-0 text-ops-muted" strokeWidth={1.75} />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search categories"
              aria-label="Search categories"
              className="h-full min-w-0 flex-1 bg-transparent text-sm text-ops-ink outline-none placeholder:text-ops-muted/70 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setPage(1);
                }}
                aria-label="Clear search"
                className="rounded p-0.5 text-ops-muted hover:text-ops-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <p className="mt-2 text-xs text-ops-muted" aria-live="polite">
            {search
              ? `${filtered.length} of ${categories.length} shown. Clear the search to reorder.`
              : sort !== "manual"
                ? "Sorted by column. "
                : canReorder
                  ? paged.pageCount > 1
                    ? "Drag the handle (or focus it and press ↑/↓) to reorder within this page."
                    : "Drag the handle, or focus it and press ↑/↓, to change the order on the catalog."
                  : "1 category"}
            {sort !== "manual" && !search && (
              <button type="button" onClick={() => setSort("manual")} className="underline underline-offset-2 hover:text-ops-ink">
                Back to catalog order to reorder.
              </button>
            )}
          </p>
        </div>
      )}

      {selectedCategories.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 border-b border-ops-line bg-ops-paper/60 px-4 py-2.5">
          <span className="text-sm font-semibold">{selectedCategories.length} selected</span>
          <button type="button" onClick={() => setSelected(new Set())} className="text-xs text-ops-muted underline underline-offset-2 hover:text-ops-ink">
            Clear
          </button>
          <div className="flex-1" />
          <Button
            variant="outline"
            size="sm"
            onClick={() => openDelete(selectedCategories)}
            className="border-[#B42318]/30 text-[#B42318] hover:border-[#B42318]/60 hover:bg-[#B42318]/5"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete selected
          </Button>
        </div>
      )}

      {undo && (
        <div className="flex flex-wrap items-center gap-3 border-b border-ops-line bg-[#FFF8E6] px-4 py-2.5 text-sm text-[#7A4B00]" role="status">
          <span>
            {undo.deleted.length === 1 ? `“${undo.deleted[0].name.en}” deleted.` : `${undo.deleted.length} categories deleted.`}
          </span>
          <Button variant="outline" size="sm" onClick={handleUndo} disabled={undoing} className="border-[#F2D58B] bg-white">
            {undoing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Undo2 className="h-3.5 w-3.5" />}
            Undo
          </Button>
        </div>
      )}

      {(listError || reorderError) && (
        <p role="alert" className="m-4 rounded-md bg-[#B42318]/[0.07] px-3 py-2 text-sm text-[#B42318]">
          {listError || reorderError}
        </p>
      )}

      {loading && categories.length === 0 ? (
        <ul aria-busy="true" aria-label="Loading categories">
          {Array.from({ length: 4 }, (_, i) => (
            <li key={i} className="flex items-center gap-6 border-b border-ops-line px-4 py-3.5 last:border-b-0">
              <Skeleton className="h-3.5 w-6" />
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="hidden h-3.5 w-28 sm:block" />
            </li>
          ))}
        </ul>
      ) : !listError && categories.length === 0 ? (
        <div className="px-6 py-16 text-center">
          <Tags className="mx-auto h-6 w-6 text-ops-muted/60" strokeWidth={1.5} />
          <p className="mt-3 text-sm text-ops-muted">No categories yet. Add one before creating themes.</p>
        </div>
      ) : (
        <div className={loading ? "opacity-60 transition-opacity" : "transition-opacity"}>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-10 px-3">
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    checked={allPageSelected}
                    onChange={toggleAll}
                    disabled={pageRows.length === 0}
                    aria-label="Select all categories on this page"
                    className="h-4 w-4 cursor-pointer accent-ops-ink"
                  />
                </TableHead>
                <TableHead className="w-14">
                  <span className="sr-only">Position</span>
                </TableHead>
                <TableHead>
                  <button type="button" onClick={() => toggleSort("name")} className="inline-flex items-center gap-1 hover:text-ops-ink">
                    Name {sortIcon("name")}
                  </button>
                </TableHead>
                <TableHead className="hidden lg:table-cell">Slug</TableHead>
                <TableHead className="hidden sm:table-cell">Themes</TableHead>
                <TableHead className="hidden sm:table-cell">Visible</TableHead>
                <TableHead className="hidden md:table-cell">
                  <button type="button" onClick={() => toggleSort("created")} className="inline-flex items-center gap-1 hover:text-ops-ink">
                    Created {sortIcon("created")}
                  </button>
                </TableHead>
                <TableHead className="hidden xl:table-cell">Updated</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 && (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={9} className="py-10 text-center text-sm text-ops-muted">
                    No categories match “{query.trim()}”.
                  </TableCell>
                </TableRow>
              )}
              {pageRows.map((category) => {
                const index = categories.indexOf(category);
                const isRenaming = renamingId === category.id;
                return (
                  <TableRow
                    key={category.id}
                    draggable={canReorder && !isRenaming}
                    onDragStart={(e) => {
                      dragStartOrder.current = categories;
                      setDragId(category.id);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onDragOver={(e) => {
                      if (!dragId) return;
                      e.preventDefault();
                      if (dragId === category.id) return;
                      setCategories((current) =>
                        moveItem(current, current.findIndex((c) => c.id === dragId), current.findIndex((c) => c.id === category.id)),
                      );
                    }}
                    onDrop={(e) => e.preventDefault()}
                    onDragEnd={finishDrag}
                    className={dragId === category.id ? "bg-ops-paper opacity-60" : selected.has(category.id) ? "bg-ops-paper/60" : undefined}
                  >
                    <TableCell className="w-10 px-3">
                      <input
                        type="checkbox"
                        checked={selected.has(category.id)}
                        onChange={() => toggleOne(category.id)}
                        aria-label={`Select ${category.name.en}`}
                        className="h-4 w-4 cursor-pointer accent-ops-ink"
                      />
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <span className="flex items-center gap-1 text-ops-muted">
                        {canReorder && (
                          <button
                            id={`grip-${category.id}`}
                            type="button"
                            onKeyDown={(e) => handleGripKey(e, category)}
                            aria-label={`Reorder ${category.name.en}, position ${index + 1}. Use arrow keys.`}
                            className="cursor-grab rounded p-0.5 hover:text-ops-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ops-ink/25"
                          >
                            <GripVertical className="h-4 w-4" strokeWidth={1.75} />
                          </button>
                        )}
                        <span className="font-mono text-[12px]">{index + 1}</span>
                      </span>
                    </TableCell>
                    <TableCell>
                      {isRenaming ? (
                        <div>
                          <Input
                            autoFocus
                            value={renameValue}
                            onChange={(e) => {
                              setRenameValue(e.target.value);
                              setRenameError("");
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") commitRename(category);
                              if (e.key === "Escape") setRenamingId(null);
                            }}
                            onBlur={() => commitRename(category)}
                            aria-label={`New English name for ${category.name.en}`}
                            className="h-8"
                          />
                          {renameError && <p className="mt-1 text-xs text-[#B42318]">{renameError}</p>}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onDoubleClick={() => startRename(category)}
                          title="Double-click to rename"
                          className="block text-left font-medium"
                        >
                          {category.name.en}
                        </button>
                      )}
                      <span className="block text-xs text-ops-muted">DE: {category.name.de}</span>
                      <span className="block font-mono text-xs text-ops-muted lg:hidden">{category.slug}</span>
                      <span className="mt-1 flex flex-wrap gap-1 sm:hidden">
                        <Badge variant="outline">{category.themeCount} themes</Badge>
                        {!category.visible && <Badge>hidden</Badge>}
                      </span>
                    </TableCell>
                    <TableCell className="hidden font-mono text-[13px] lg:table-cell">
                      {category.slug}
                      {category.previousSlugs.length > 0 && (
                        <span className="block font-sans text-[11px] text-ops-muted">
                          redirects from {category.previousSlugs.join(", ")}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="hidden whitespace-nowrap text-[13px] sm:table-cell">
                      {category.themeCount > 0 ? (
                        <button
                          type="button"
                          onClick={() => onViewThemes(category.slug)}
                          className="text-left underline-offset-2 hover:underline"
                        >
                          {category.themeCount} {category.themeCount === 1 ? "theme" : "themes"}
                          <span className="block text-xs text-ops-muted">{category.publishedCount} published</span>
                        </button>
                      ) : (
                        <span className="text-ops-muted">
                          None
                          <span className="block text-xs">Coming soon on the catalog</span>
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={category.visible}
                        aria-label={`Show ${category.name.en} on the site`}
                        onClick={() =>
                          quickSave(category, { visible: !category.visible }, category.visible ? "Category hidden" : "Category shown")
                        }
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ops-ink/25 ${
                          category.visible ? "bg-ops-ink" : "bg-ops-line"
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                            category.visible ? "translate-x-[18px]" : "translate-x-0.5"
                          }`}
                        />
                      </button>
                    </TableCell>
                    <TableCell className="hidden whitespace-nowrap text-[13px] text-ops-muted md:table-cell">
                      {shortDate(category.createdAt)}
                    </TableCell>
                    <TableCell className="hidden whitespace-nowrap text-[13px] text-ops-muted xl:table-cell">
                      {shortDate(category.updatedAt)}
                      {category.updatedBy && <span className="block max-w-[180px] truncate text-xs">{category.updatedBy}</span>}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        {/* Touch screens can't drag rows, so phones get arrows instead */}
                        {canReorder && (
                          <span className="flex md:hidden">
                            <Button variant="ghost" size="icon" onClick={() => moveBy(category, -1)} disabled={index === 0} aria-label={`Move ${category.name.en} up`}>
                              <ArrowUp className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => moveBy(category, 1)}
                              disabled={index === categories.length - 1}
                              aria-label={`Move ${category.name.en} down`}
                            >
                              <ArrowDown className="h-4 w-4" />
                            </Button>
                          </span>
                        )}
                        <Button variant="ghost" size="icon" onClick={() => openEditor(category)} aria-label={`Edit ${category.name.en}`}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => openDelete([category])} aria-label={`Delete ${category.name.en}`}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <TablePagination
            page={paged.page}
            pageCount={paged.pageCount}
            pageSize={pageSize}
            total={filtered.length}
            start={paged.start}
            shown={pageRows.length}
            label={filtered.length === 1 ? "category" : "categories"}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </div>
      )}

      {/* Create / edit */}
      <Dialog open={editing !== null} onOpenChange={(open) => !open && !saving && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing === "new" ? "New category" : "Edit category"}</DialogTitle>
            <DialogDescription>Shown as a filter chip on the catalog, in both languages.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {(
                [
                  { key: "nameEn", label: "Name (English)", placeholder: "Luxury Beauty" },
                  { key: "nameDe", label: "Name (German)", placeholder: "Luxus-Beauty" },
                ] as const
              ).map(({ key, label, placeholder }) => (
                <div key={key} className="space-y-1.5">
                  <label htmlFor={`cat-${key}`} className={fieldLabel}>
                    {label}
                  </label>
                  <Input id={`cat-${key}`} value={form[key]} onChange={(e) => update(key, e.target.value)} placeholder={placeholder} maxLength={40} />
                  {errors[key] && <p className="text-xs text-[#B42318]">{errors[key]}</p>}
                </div>
              ))}
            </div>
            <div className="space-y-1.5">
              <label htmlFor="cat-slug" className={fieldLabel}>
                Slug <span className="font-normal text-ops-muted">(filter URL)</span>
              </label>
              <Input
                id="cat-slug"
                value={form.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  update("slug", e.target.value);
                }}
                placeholder="luxury-beauty"
                className="font-mono"
              />
              {errors.slug && <p className="text-xs text-[#B42318]">{errors.slug}</p>}
            </div>
            {editing !== "new" && editing && form.slug !== editing.slug && (
              <p className="rounded-md bg-ops-paper px-3 py-2 text-xs text-ops-muted">
                Themes in this category move to the new slug. Old links (?category={editing.slug}) keep working and land here.
              </p>
            )}
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.visible}
                onChange={(e) => update("visible", e.target.checked)}
                className="h-4 w-4 accent-ops-ink"
              />
              Show on the site
              <span className="text-xs text-ops-muted">(hidden categories keep their themes)</span>
            </label>

            <fieldset className="space-y-3 border-t border-ops-line pt-4">
              <legend className={`${fieldLabel} pb-1`}>
                Landing page <span className="font-normal text-ops-muted">(optional)</span>
              </legend>
              {(
                [
                  { key: "descriptionEn", label: "Intro (English)" },
                  { key: "descriptionDe", label: "Intro (German)" },
                ] as const
              ).map(({ key, label }) => (
                <div key={key} className="space-y-1.5">
                  <label htmlFor={`cat-${key}`} className="text-xs font-medium text-ops-ink">
                    {label}
                  </label>
                  <textarea id={`cat-${key}`} value={form[key]} onChange={(e) => update(key, e.target.value)} maxLength={300} className={textareaClass} />
                  {errors[key] && <p className="text-xs text-[#B42318]">{errors[key]}</p>}
                </div>
              ))}
              <div className="grid gap-3 sm:grid-cols-2">
                {(
                  [
                    { key: "seoTitleEn", label: "SEO title (English)" },
                    { key: "seoTitleDe", label: "SEO title (German)" },
                  ] as const
                ).map(({ key, label }) => (
                  <div key={key} className="space-y-1.5">
                    <label htmlFor={`cat-${key}`} className="text-xs font-medium text-ops-ink">
                      {label}
                    </label>
                    <Input id={`cat-${key}`} value={form[key]} onChange={(e) => update(key, e.target.value)} maxLength={70} placeholder={key === "seoTitleEn" ? form.nameEn : form.nameDe} />
                    <p className="text-[11px] text-ops-muted">{form[key].length}/70 · empty uses the name</p>
                  </div>
                ))}
              </div>
            </fieldset>

            {saveError && (
              <p role="alert" className="rounded-md bg-[#B42318]/[0.07] px-3 py-2 text-sm text-[#B42318]">
                {saveError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditing(null)} disabled={saving}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {saving ? "Saving" : editing === "new" ? "Create category" : "Save changes"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete */}
      <Dialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) {
            setPendingDelete(null);
            setDeleteError("");
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {pendingDelete && pendingDelete.length > 1 ? `Delete ${pendingDelete.length} categories` : "Delete category"}
            </DialogTitle>
            <DialogDescription>
              {pendingDelete?.length === 1
                ? `${pendingDelete[0].name.en} disappears from the catalog filter.`
                : `${pendingDelete?.map((c) => c.name.en).join(", ")} disappear from the catalog filter.`}
            </DialogDescription>
          </DialogHeader>
          {pendingThemes > 0 && (
            <div className="space-y-1.5">
              <label className={fieldLabel} htmlFor="cat-move-to">
                Move {pendingThemes} {pendingThemes === 1 ? "theme" : "themes"} to
              </label>
              <Select value={moveTo} onValueChange={setMoveTo}>
                <SelectTrigger id="cat-move-to">
                  <SelectValue placeholder="Pick a category" />
                </SelectTrigger>
                <SelectContent>
                  {moveTargets.map((c) => (
                    <SelectItem key={c.id} value={c.slug}>
                      {c.name.en}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {moveTargets.length === 0 && (
                <p className="text-xs text-ops-muted">Create another category first, so these themes have somewhere to go.</p>
              )}
            </div>
          )}
          {deleteError && (
            <p role="alert" className="whitespace-pre-line rounded-md bg-[#B42318]/[0.07] px-3 py-2 text-sm text-[#B42318]">
              {deleteError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setPendingDelete(null);
                setDeleteError("");
              }}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDelete}
              disabled={deleting || (pendingThemes > 0 && moveTargets.length === 0)}
            >
              {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
              {deleting
                ? "Deleting"
                : pendingThemes > 0
                  ? "Move themes and delete"
                  : pendingDelete && pendingDelete.length > 1
                    ? `Delete ${pendingDelete.length}`
                    : "Delete category"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

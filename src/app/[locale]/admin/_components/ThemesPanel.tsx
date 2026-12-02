"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  Copy,
  GripVertical,
  LayoutTemplate,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
import type { ShopifyTheme, ShopifyThemeInput, ThemeCategory } from "@/lib/schemas/shopifyTheme";
import { copySlug } from "@/lib/themes/rules";
import { moveItem } from "./ListEditor";
import { Skeleton } from "./Skeleton";
import TablePagination, { paginate, type PageSize } from "./TablePagination";
import ThemeEditor, { type AdminRequest, type EditorTarget } from "./ThemeEditor";

interface ThemesPanelProps {
  csrfToken: string;
  onLogout: () => void;
  onToast: (message: string) => void;
  /** Opens the Categories tab, for when the category list is empty. */
  onManageCategories: () => void;
  /** Category slug the list is filtered to, or "all". Lifted so the Categories tab can set it. */
  categoryFilter: string;
  onCategoryFilterChange: (slug: string) => void;
  /** True while the editor holds unsaved changes, so the console can warn before switching tabs. */
  onDirtyChange: (dirty: boolean) => void;
}

type SortColumn = "featured" | "name" | "price" | "views" | "updated";
type SortDir = "asc" | "desc";
type BulkAction = "publish" | "draft" | "delete";

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** Optional extras that make a theme page feel complete; shown as "6/8" in the list. */
const COMPLETENESS: [label: string, done: (theme: ShopifyTheme) => boolean][] = [
  ["English description", (t) => t.description.en.trim().length > 0],
  ["German description", (t) => t.description.de.trim().length > 0],
  ["Buy link", (t) => t.buyUrl.length > 0],
  ["Live preview link", (t) => t.previewUrl.length > 0],
  ["Mobile screenshot", (t) => t.mobileImage !== null],
  ["More screenshots", (t) => t.gallery.length > 0],
  ["Card tags", (t) => t.tags.length > 0],
  ["Industries", (t) => t.keywords.length > 0],
];

function completeness(theme: ShopifyTheme) {
  const missing = COMPLETENESS.filter(([, done]) => !done(theme)).map(([label]) => label);
  return { done: COMPLETENESS.length - missing.length, total: COMPLETENESS.length, missing };
}

/** The editable part of a theme, for duplicating. */
function inputFrom(theme: ShopifyTheme): ShopifyThemeInput {
  // Server-managed fields stay behind.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id, views, order, previousSlugs, updatedBy, createdAt, updatedAt, ...input } = theme;
  return input;
}

const BULK_LABELS: Record<BulkAction, { verb: string; done: string }> = {
  publish: { verb: "Publish", done: "published" },
  draft: { verb: "Unpublish", done: "moved to drafts" },
  delete: { verb: "Delete", done: "deleted" },
};

export default function ThemesPanel({
  csrfToken,
  onLogout,
  onToast,
  onManageCategories,
  categoryFilter,
  onCategoryFilterChange,
  onDirtyChange,
}: ThemesPanelProps) {
  const [themes, setThemes] = useState<ShopifyTheme[]>([]);
  const [categories, setCategories] = useState<ThemeCategory[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");

  // null = list view
  const [target, setTarget] = useState<EditorTarget | null>(null);
  // Bumped per open so the editor remounts with fresh state.
  const [editorKey, setEditorKey] = useState(0);

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ShopifyTheme["status"]>("all");
  const [sort, setSort] = useState<{ column: SortColumn; dir: SortDir }>({ column: "featured", dir: "asc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(10);

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const selectAllRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  // Order before a drag started, to restore if saving fails.
  const dragStartOrder = useRef<ShopifyTheme[] | null>(null);

  const [pendingDelete, setPendingDelete] = useState<ShopifyTheme[] | null>(null);
  const [deleteError, setDeleteError] = useState("");

  // Read through a ref so the periodic CSRF refresh doesn't refetch the list.
  const csrfRef = useRef(csrfToken);
  csrfRef.current = csrfToken;

  const request: AdminRequest = useCallback(
    async <T,>(path: string, init?: { method: "POST" | "PUT" | "DELETE"; body?: unknown }): Promise<T> => {
      const isForm = init?.body instanceof FormData;
      const res = await fetch(path, {
        method: init?.method ?? "GET",
        headers: init
          ? { "X-CSRF-Token": csrfRef.current, ...(!isForm && init.body !== undefined && { "Content-Type": "application/json" }) }
          : undefined,
        body: init?.body === undefined ? undefined : isForm ? (init.body as FormData) : JSON.stringify(init.body),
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

  const loadThemes = useCallback(async () => {
    setListLoading(true);
    setListError("");
    try {
      const [themeData, categoryData] = await Promise.all([
        request<{ themes: ShopifyTheme[] }>("/api/admin/themes"),
        request<{ categories: ThemeCategory[] }>("/api/admin/theme-categories"),
      ]);
      setThemes(themeData.themes);
      setCategories(categoryData.categories);
      // Forget selections of themes that no longer exist.
      setSelected((current) => new Set([...current].filter((id) => themeData.themes.some((t) => t.id === id))));
    } catch (err) {
      setListError(err instanceof Error ? err.message : "Couldn't load themes");
    } finally {
      setListLoading(false);
    }
  }, [request]);

  useEffect(() => {
    loadThemes();
  }, [loadThemes]);

  const openEditor = (next: EditorTarget) => {
    setTarget(next);
    setEditorKey((key) => key + 1);
    window.scrollTo({ top: 0 });
  };

  const duplicate = (input: ShopifyThemeInput) => {
    const taken = new Set(themes.flatMap((t) => [t.slug, ...t.previousSlugs]));
    const slug = copySlug(input.slug, taken);
    // The editor asks before dropping unsaved changes of the theme being copied.
    openEditor({ kind: "new", prefill: { ...input, slug, status: "draft" } });
  };

  const categoryName = (slug: string) => categories.find((c) => c.slug === slug)?.name.en ?? slug;

  // --- Bulk actions and quick status ---

  const runBulk = async (ids: string[], action: BulkAction) => {
    setBusy(true);
    try {
      const { changed } = await request<{ changed: number }>("/api/admin/themes/bulk", { method: "POST", body: { ids, action } });
      onToast(`${changed} ${changed === 1 ? "theme" : "themes"} ${BULK_LABELS[action].done}`);
      setSelected(new Set());
      await loadThemes();
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Couldn't update the themes";
      if (action === "delete") setDeleteError(message);
      else onToast(message);
      // Part of the batch may have gone through; show what's really stored now.
      loadThemes();
      return false;
    } finally {
      setBusy(false);
    }
  };

  const toggleStatus = async (theme: ShopifyTheme) => {
    const status = theme.status === "published" ? "draft" : "published";
    // Optimistic: flip now, put it back if the save fails.
    setThemes((current) => current.map((t) => (t.id === theme.id ? { ...t, status } : t)));
    try {
      await request("/api/admin/themes/bulk", { method: "POST", body: { ids: [theme.id], action: status === "published" ? "publish" : "draft" } });
      onToast(status === "published" ? `${theme.name} ${theme.variant} published` : `${theme.name} ${theme.variant} moved to drafts`);
    } catch (err) {
      setThemes((current) => current.map((t) => (t.id === theme.id ? { ...t, status: theme.status } : t)));
      onToast(err instanceof Error ? err.message : "Couldn't change the status");
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleteError("");
    const ok = await runBulk(
      pendingDelete.map((t) => t.id),
      "delete",
    );
    if (!ok) return;
    if (target?.kind === "edit" && pendingDelete.some((t) => t.id === target.theme.id)) {
      onDirtyChange(false);
      setTarget(null);
    }
    setPendingDelete(null);
  };

  // --- Featured order ---

  const saveOrder = async (next: ShopifyTheme[], previous: ShopifyTheme[]) => {
    try {
      await request("/api/admin/themes/reorder", { method: "POST", body: { ids: next.map((t) => t.id) } });
      onToast("Featured order saved");
    } catch (err) {
      setThemes(previous);
      onToast(err instanceof Error ? err.message : "Couldn't save the order");
    }
  };

  const moveTheme = (from: number, to: number) => {
    const next = moveItem(themes, from, to);
    if (next === themes) return;
    setThemes(next);
    saveOrder(next, themes);
  };

  // --- List data (computed before the editor branch so hooks stay in order) ---

  const search = query.trim().toLowerCase();
  const filtering = search !== "" || statusFilter !== "all" || categoryFilter !== "all";
  // Dragging only makes sense on the whole, featured-ordered list.
  const canReorder = sort.column === "featured" && !filtering && themes.length > 1;

  const sorted = useMemo(() => {
    const name = (slug: string) => categories.find((c) => c.slug === slug)?.name.en ?? slug;
    const filtered = themes.filter(
      (theme) =>
        (statusFilter === "all" || theme.status === statusFilter) &&
        (categoryFilter === "all" || theme.category === categoryFilter) &&
        (!search ||
          [theme.name, theme.variant, theme.slug, name(theme.category), ...theme.tags].some((text) => text.toLowerCase().includes(search))),
    );
    if (sort.column === "featured") return filtered; // already in featured order from the server
    const factor = sort.dir === "asc" ? 1 : -1;
    const value = (t: ShopifyTheme) =>
      sort.column === "name"
        ? `${t.name} ${t.variant}`.toLowerCase()
        : sort.column === "price"
          ? t.price
          : sort.column === "views"
            ? t.views
            : t.updatedAt;
    return [...filtered].sort((a, b) => {
      const [x, y] = [value(a), value(b)];
      return (x < y ? -1 : x > y ? 1 : 0) * factor;
    });
  }, [themes, categories, statusFilter, categoryFilter, search, sort]);

  const paged = paginate(sorted, page, pageSize);
  const pageRows = paged.rows;

  const pageSelected = pageRows.filter((t) => selected.has(t.id)).length;
  const allPageSelected = pageRows.length > 0 && pageSelected === pageRows.length;
  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = pageSelected > 0 && !allPageSelected;
  }, [pageSelected, allPageSelected]);

  const toggleAll = () =>
    setSelected((current) => {
      const next = new Set(current);
      pageRows.forEach((t) => (allPageSelected ? next.delete(t.id) : next.add(t.id)));
      return next;
    });

  const toggleOne = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const changeSort = (column: SortColumn) => {
    setSort((current) =>
      current.column === column
        ? { column, dir: current.dir === "asc" ? "desc" : "asc" }
        : // Numbers and dates read best biggest/newest first.
          { column, dir: column === "name" || column === "featured" ? "asc" : "desc" },
    );
    setPage(1);
  };

  // --- Pieces shared by both views ---

  const sortHeader = (column: SortColumn, label: string, className?: string) => {
    const active = sort.column === column;
    return (
      <TableHead className={className} aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}>
        <button type="button" onClick={() => changeSort(column)} className="inline-flex items-center gap-1 hover:text-ops-ink">
          {label}
          {!active ? (
            <ArrowUpDown className="h-3.5 w-3.5 opacity-40" />
          ) : sort.dir === "asc" ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </TableHead>
    );
  };

  const deleteCount = pendingDelete?.length ?? 0;
  const singleDelete = deleteCount === 1 ? pendingDelete![0] : null;
  const deleteDialog = (
    <Dialog
      open={pendingDelete !== null}
      onOpenChange={(open) => {
        if (!open && !busy) {
          setPendingDelete(null);
          setDeleteError("");
        }
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{singleDelete ? "Delete theme" : `Delete ${deleteCount} themes`}</DialogTitle>
          <DialogDescription>
            {singleDelete
              ? `${singleDelete.name} ${singleDelete.variant} disappears from the site, and its page at /our-shopify-themes/${singleDelete.slug} stops working. This can't be undone.`
              : "They disappear from the site and their pages stop working. This can't be undone."}
          </DialogDescription>
        </DialogHeader>
        {!singleDelete && pendingDelete && (
          <ul className="max-h-40 overflow-y-auto rounded-md border border-ops-line px-3 py-2 text-sm">
            {pendingDelete.map((t) => (
              <li key={t.id}>
                {t.name} <span className="text-ops-muted">{t.variant}</span>
              </li>
            ))}
          </ul>
        )}
        {deleteError && (
          <p role="alert" className="rounded-md bg-[#B42318]/[0.07] px-3 py-2 text-sm text-[#B42318]">
            {deleteError}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => setPendingDelete(null)} disabled={busy}>
            Cancel
          </Button>
          <Button type="button" variant="destructive" onClick={confirmDelete} disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {busy ? "Deleting" : singleDelete ? "Delete theme" : `Delete ${deleteCount} themes`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );

  // --- Editor view ---

  if (target) {
    return (
      <>
        <ThemeEditor
          key={editorKey}
          target={target}
          categories={categories}
          allThemes={themes}
          request={request}
          onToast={onToast}
          onManageCategories={onManageCategories}
          onDirtyChange={onDirtyChange}
          onClose={(saved) => {
            setTarget(null);
            if (saved) loadThemes();
          }}
          onDelete={(theme) => setPendingDelete([theme])}
          onDuplicate={(input) => {
            if (window.confirm("Open a copy of this theme as a new draft? Unsaved changes here are discarded.")) duplicate(input);
          }}
        />
        {deleteDialog}
      </>
    );
  }

  // --- List view ---

  const selectedThemes = themes.filter((t) => selected.has(t.id));
  const columnCount = 9;

  return (
    <section className="rounded-lg border border-ops-line bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ops-line px-4 py-3">
        <div>
          <h3 className="font-outfit text-base font-light">Themes</h3>
          {!listLoading && !listError && themes.length > 0 && (
            <p className="mt-0.5 text-xs text-ops-muted">
              {themes.filter((t) => t.status === "published").length} published · {themes.filter((t) => t.status === "draft").length} draft
            </p>
          )}
        </div>
        <Button size="sm" onClick={() => openEditor({ kind: "new" })}>
          <Plus className="h-4 w-4" />
          New theme
        </Button>
      </div>

      {themes.length > 0 && (
        <div className="space-y-2 border-b border-ops-line px-4 py-3">
          {/* Shopify-style bar: status and category pickers on the left, search fills the rest */}
          <div className="flex h-9 items-center rounded-lg border border-ops-line bg-white transition-[border-color,box-shadow] focus-within:border-ops-ink/50 focus-within:ring-2 focus-within:ring-ops-ink/10">
            <Select
              value={statusFilter}
              onValueChange={(value) => {
                setStatusFilter(value as typeof statusFilter);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter by status" className="h-full w-auto gap-1.5 rounded-none rounded-l-lg border-0 border-r border-ops-line px-3 text-[13px] focus:ring-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="published">Published</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={categoryFilter}
              onValueChange={(value) => {
                onCategoryFilterChange(value);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter by category" className="hidden h-full w-auto max-w-[180px] gap-1.5 rounded-none border-0 border-r border-ops-line px-3 text-[13px] focus:ring-0 sm:flex">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {categories.map((category) => (
                  <SelectItem key={category.id} value={category.slug}>
                    {category.name.en}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Search className="ml-3 h-4 w-4 shrink-0 text-ops-muted" strokeWidth={1.75} />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search themes by name, slug, category or tag"
              aria-label="Search themes"
              className="h-full min-w-0 flex-1 bg-transparent px-2 text-sm text-ops-ink outline-none placeholder:text-ops-muted/70 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setPage(1);
                }}
                aria-label="Clear search"
                className="mr-2 rounded p-0.5 text-ops-muted hover:text-ops-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <p className="text-xs text-ops-muted">
            {canReorder
              ? "Drag rows to set the Featured order on the site."
              : sort.column === "featured" && filtering
                ? "Clear filters and search to drag the Featured order."
                : sort.column !== "featured"
                  ? "Sort by Featured to drag the order shown on the site."
                  : null}
          </p>
        </div>
      )}

      {/* Bulk bar */}
      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-ops-line bg-ops-paper px-4 py-2 text-sm" role="region" aria-label="Bulk actions">
          <span className="mr-auto font-medium">{selected.size} selected</span>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => runBulk([...selected], "publish")}>
            Publish
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => runBulk([...selected], "draft")}>
            Unpublish
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => setPendingDelete(selectedThemes)}>
            <Trash2 className="h-4 w-4" />
            Delete
          </Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => setSelected(new Set())}>
            Clear
          </Button>
        </div>
      )}

      {listError && (
        <p role="alert" className="m-4 rounded-md bg-[#B42318]/[0.07] px-3 py-2 text-sm text-[#B42318]">
          {listError}
        </p>
      )}

      {listLoading && themes.length === 0 ? (
        <ul aria-busy="true" aria-label="Loading themes">
          {Array.from({ length: 4 }, (_, i) => (
            <li key={i} className="flex items-center gap-4 border-b border-ops-line px-4 py-3.5 last:border-b-0">
              <Skeleton className="h-16 w-12 rounded" />
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="hidden h-3.5 w-24 sm:block" />
              <Skeleton className="ml-auto h-5 w-16 rounded-full" />
            </li>
          ))}
        </ul>
      ) : !listError && themes.length === 0 ? (
        <div className="px-6 py-16 text-center">
          <LayoutTemplate className="mx-auto h-6 w-6 text-ops-muted/60" strokeWidth={1.5} />
          <p className="mt-3 text-sm text-ops-muted">No themes yet. Create the first one.</p>
        </div>
      ) : (
        <div className={listLoading ? "opacity-60 transition-opacity" : "transition-opacity"}>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-10">
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    checked={allPageSelected}
                    onChange={toggleAll}
                    disabled={pageRows.length === 0}
                    aria-label="Select all themes on this page"
                    className="h-4 w-4 cursor-pointer accent-ops-ink"
                  />
                </TableHead>
                {sortHeader("name", "Theme")}
                <TableHead className="hidden md:table-cell">Category</TableHead>
                {sortHeader("price", "Price", "hidden sm:table-cell")}
                {sortHeader("views", "Views", "hidden lg:table-cell")}
                <TableHead className="hidden sm:table-cell">Published</TableHead>
                <TableHead className="hidden xl:table-cell">Complete</TableHead>
                {sortHeader("updated", "Updated", "hidden lg:table-cell")}
                <TableHead className="text-right">
                  {sort.column === "featured" ? (
                    <span className="sr-only">Actions</span>
                  ) : (
                    <button type="button" onClick={() => changeSort("featured")} className="text-xs font-normal text-ops-muted underline underline-offset-2 hover:text-ops-ink">
                      Featured order
                    </button>
                  )}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.length === 0 && (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={columnCount} className="py-10 text-center text-sm text-ops-muted">
                    No themes match these filters.
                  </TableCell>
                </TableRow>
              )}
              {pageRows.map((theme, rowIndex) => {
                const index = paged.start + rowIndex; // position in the full list (same as `themes` when reorderable)
                const score = completeness(theme);
                return (
                  <TableRow
                    key={theme.id}
                    draggable={canReorder}
                    onDragStart={(e) => {
                      if (!canReorder) return;
                      dragStartOrder.current = themes;
                      setDragId(theme.id);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onDragOver={(e) => {
                      if (!canReorder || !dragId) return;
                      e.preventDefault();
                      const from = themes.findIndex((t) => t.id === dragId);
                      if (from !== index && from !== -1) setThemes(moveItem(themes, from, index));
                    }}
                    onDragEnd={() => {
                      const previous = dragStartOrder.current;
                      dragStartOrder.current = null;
                      setDragId(null);
                      if (previous && previous.some((t, i) => t.id !== themes[i]?.id)) saveOrder(themes, previous);
                    }}
                    className={dragId === theme.id ? "opacity-50" : undefined}
                    data-state={selected.has(theme.id) ? "selected" : undefined}
                  >
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        {canReorder && (
                          <GripVertical className="hidden h-4 w-4 shrink-0 cursor-grab text-ops-muted/70 md:block" strokeWidth={1.75} aria-hidden />
                        )}
                        <input
                          type="checkbox"
                          checked={selected.has(theme.id)}
                          onChange={() => toggleOne(theme.id)}
                          aria-label={`Select ${theme.name} ${theme.variant}`}
                          className="h-4 w-4 cursor-pointer accent-ops-ink"
                        />
                      </div>
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => openEditor({ kind: "edit", theme })}
                        className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ops-ink/25"
                      >
                        <span className="relative h-16 w-12 shrink-0 overflow-hidden rounded border border-ops-line bg-ops-paper">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={theme.homeImage.src} alt="" className="absolute inset-x-0 top-0 w-full" loading="lazy" />
                        </span>
                        <span className="min-w-0">
                          <span className="block font-medium">
                            {theme.name} <span className="text-ops-muted">{theme.variant}</span>
                          </span>
                          <span className="block font-mono text-xs text-ops-muted">/{theme.slug}</span>
                          <Badge variant={theme.status === "published" ? "active" : "default"} className="mt-1.5 sm:hidden">
                            {theme.status}
                          </Badge>
                        </span>
                      </button>
                    </TableCell>
                    <TableCell className="hidden whitespace-nowrap text-[13px] md:table-cell">{categoryName(theme.category)}</TableCell>
                    <TableCell className="hidden whitespace-nowrap text-[13px] sm:table-cell">${theme.price}</TableCell>
                    <TableCell className="hidden whitespace-nowrap text-[13px] tabular-nums lg:table-cell">{theme.views.toLocaleString("en")}</TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={theme.status === "published"}
                        aria-label={`Publish ${theme.name} ${theme.variant}`}
                        onClick={() => toggleStatus(theme)}
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ops-ink/25 ${
                          theme.status === "published" ? "bg-ops-ink" : "bg-ops-line"
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                            theme.status === "published" ? "translate-x-[18px]" : "translate-x-0.5"
                          }`}
                        />
                      </button>
                    </TableCell>
                    <TableCell className="hidden xl:table-cell">
                      <span
                        className="inline-flex items-center gap-2 text-[13px]"
                        title={score.missing.length ? `Missing: ${score.missing.join(", ")}` : "Everything filled in"}
                      >
                        <span className="h-1.5 w-12 overflow-hidden rounded-full bg-ops-line" aria-hidden>
                          <span
                            className={`block h-full rounded-full ${score.done === score.total ? "bg-[#12B76A]" : "bg-ops-ink/60"}`}
                            style={{ width: `${(score.done / score.total) * 100}%` }}
                          />
                        </span>
                        <span className="tabular-nums text-ops-muted">
                          {score.done}/{score.total}
                        </span>
                      </span>
                    </TableCell>
                    <TableCell className="hidden whitespace-nowrap text-[13px] text-ops-muted lg:table-cell">
                      {shortDate(theme.updatedAt)}
                      {theme.updatedBy && <span className="block max-w-[160px] truncate text-xs">{theme.updatedBy}</span>}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        {canReorder && (
                          <span className="flex md:hidden">
                            <Button variant="ghost" size="icon" disabled={index === 0} onClick={() => moveTheme(index, index - 1)} aria-label={`Move ${theme.name} ${theme.variant} up`}>
                              <ArrowUp className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={index === themes.length - 1}
                              onClick={() => moveTheme(index, index + 1)}
                              aria-label={`Move ${theme.name} ${theme.variant} down`}
                            >
                              <ArrowDown className="h-4 w-4" />
                            </Button>
                          </span>
                        )}
                        <Button variant="ghost" size="icon" onClick={() => openEditor({ kind: "edit", theme })} aria-label={`Edit ${theme.name} ${theme.variant}`}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="hidden sm:inline-flex" onClick={() => duplicate(inputFrom(theme))} aria-label={`Duplicate ${theme.name} ${theme.variant}`}>
                          <Copy className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => setPendingDelete([theme])} aria-label={`Delete ${theme.name} ${theme.variant}`}>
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
            total={sorted.length}
            start={paged.start}
            shown={pageRows.length}
            label={sorted.length === 1 ? "theme" : "themes"}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </div>
      )}

      {deleteDialog}
    </section>
  );
}

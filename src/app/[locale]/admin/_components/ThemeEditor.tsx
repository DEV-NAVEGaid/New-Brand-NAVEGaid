"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocale } from "next-intl";
import { ArrowLeft, Copy, ExternalLink, FileArchive, History, ImageUp, Loader2, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  shopifyThemeInputSchema,
  type ShopifyTheme,
  type ShopifyThemeInput,
  type ThemeCategory,
  type ThemeScreenshot,
  type ThemeVersion,
} from "@/lib/schemas/shopifyTheme";
import { localDate } from "@/lib/themes/rules";
import { THEME_DOWNLOAD_MAX_PARTS, THEME_DOWNLOAD_PART_BYTES } from "@/lib/themes/downloads";
import ThemeCard from "@/app/[locale]/our-shopify-themes/_components/ThemeCard";
import FeatureGroupsEditor from "./FeatureGroupsEditor";
import GalleryEditor from "./GalleryEditor";
import HighlightsEditor from "./HighlightsEditor";
import ListEditor from "./ListEditor";
import { optimizeImage } from "./themeImageTools";
import { formatDate } from "./types";

export type AdminRequest = <T>(path: string, init?: { method: "POST" | "PUT" | "DELETE"; body?: unknown }) => Promise<T>;

/** What the editor opens with: an existing theme, or a new one (blank or copied). */
export type EditorTarget = { kind: "edit"; theme: ShopifyTheme } | { kind: "new"; prefill?: ShopifyThemeInput };

interface ThemeEditorProps {
  target: EditorTarget;
  categories: ThemeCategory[];
  /** Every theme, for tag suggestions and finding a free slug when duplicating. */
  allThemes: ShopifyTheme[];
  request: AdminRequest;
  onToast: (message: string) => void;
  onManageCategories: () => void;
  /** Called after a save, or when the editor is left (changes discarded). */
  onClose: (saved: boolean) => void;
  onDelete: (theme: ShopifyTheme) => void;
  onDuplicate: (theme: ShopifyThemeInput) => void;
  /** Lets the console warn before switching tabs with unsaved changes. */
  onDirtyChange: (dirty: boolean) => void;
}

/** Starting point for a new theme; reorder or replace freely. */
const DEFAULT_FEATURES = ["Shopify 2.0", "Component-based", "Interactions", "GSAP interactions", "Multiple layouts", "Components"];

const COLOR_FIELDS = [
  { key: "dark", label: "Header", hint: "Detail page header" },
  { key: "accent", label: "Accent", hint: "Buy button, YES badges" },
  { key: "accentText", label: "Accent text", hint: "Text on the accent" },
  { key: "surface", label: "Surface", hint: "Behind the screenshots" },
] as const;

const DISCARD_MESSAGE = "You have unsaved changes. Leave and discard them?";

// --- Form state: price stays a string while typing; it becomes a number on save ---

type FormState = Omit<ShopifyThemeInput, "price"> & { price: string };

const EMPTY_IMAGE = { src: "", width: 0, height: 0 };

const emptyForm = (category = ""): FormState => ({
  slug: "",
  status: "draft",
  name: "",
  variant: "",
  category,
  description: { en: "", de: "" },
  price: "79",
  buyUrl: "",
  previewUrl: "",
  download: null,
  tags: [],
  keywords: [],
  features: [...DEFAULT_FEATURES],
  tagline: { en: "", de: "" },
  highlights: [],
  featureGroups: [],
  colors: { dark: "#111111", accent: "#00f5ff", accentText: "#111111", surface: "#f2f2f2" },
  homeImage: EMPTY_IMAGE,
  productImage: EMPTY_IMAGE,
  mobileImage: null,
  gallery: [],
  publishedAt: localDate(new Date()),
});

/** Only the editable fields; server-managed ones (views, order, …) never enter the form. */
function formFrom(input: ShopifyThemeInput): FormState {
  return {
    slug: input.slug,
    status: input.status,
    name: input.name,
    variant: input.variant,
    category: input.category,
    description: input.description,
    price: String(input.price),
    buyUrl: input.buyUrl,
    previewUrl: input.previewUrl,
    download: input.download,
    tags: input.tags,
    keywords: input.keywords,
    features: input.features,
    tagline: input.tagline,
    highlights: input.highlights,
    featureGroups: input.featureGroups,
    colors: input.colors,
    homeImage: input.homeImage,
    productImage: input.productImage,
    mobileImage: input.mobileImage,
    gallery: input.gallery,
    publishedAt: input.publishedAt,
  };
}

const toInput = (form: FormState) => ({ ...form, price: Number(form.price) });

const imageSrcs = (form: Pick<FormState, "homeImage" | "productImage" | "mobileImage" | "gallery" | "highlights">) =>
  [
    form.homeImage.src,
    form.productImage.src,
    form.mobileImage?.src,
    ...form.gallery.map((g) => g.src),
    ...form.highlights.map((h) => h.image.src),
  ].filter(
    (src): src is string => Boolean(src),
  );

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

type FieldErrors = Record<string, string>;

function toFieldErrors(issues: { path: PropertyKey[]; message: string }[]): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of issues) errors[issue.path.map(String).join(".")] ??= issue.message;
  return errors;
}

/** Form order, top to bottom, so "jump to the first error" lands on the highest one. */
const FIELD_ORDER: [prefix: string, elementId: string][] = [
  ["name", "theme-name"],
  ["variant", "theme-variant"],
  ["slug", "theme-slug"],
  ["category", "theme-category"],
  ["status", "theme-status"],
  ["publishedAt", "theme-release"],
  ["description.en", "theme-desc-en"],
  ["description.de", "theme-desc-de"],
  ["price", "theme-price"],
  ["buyUrl", "theme-buy"],
  ["previewUrl", "theme-preview"],
  ["features", "theme-features"],
  ["tags", "theme-tags"],
  ["keywords", "theme-keywords"],
  ["tagline", "theme-tagline-en"],
  ["highlights", "theme-highlights"],
  ["featureGroups", "theme-feature-groups"],
  ["colors", "theme-colors"],
  ["homeImage", "theme-home-image-field"],
  ["productImage", "theme-product-image-field"],
  ["mobileImage", "theme-mobile-image-field"],
  ["gallery", "theme-gallery"],
];

function scrollToFirstError(errors: FieldErrors) {
  const keys = Object.keys(errors);
  const match = FIELD_ORDER.find(([prefix]) => keys.some((key) => key === prefix || key.startsWith(`${prefix}.`)));
  if (!match) return;
  const element = document.getElementById(match[1]);
  element?.scrollIntoView({ behavior: "smooth", block: "center" });
  if (element && "focus" in element) (element as HTMLElement).focus({ preventScroll: true });
}

const storageKey = (target: EditorTarget) => `admin-theme-draft:${target.kind === "edit" ? target.theme.id : "new"}`;

function readAutosave(key: string): { form: FormState; savedAt: string } | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as { form: FormState; savedAt: string }) : null;
  } catch {
    return null;
  }
}

function clearAutosave(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Storage blocked: nothing was saved either.
  }
}

// --- Small building blocks ---

const fieldLabel = "text-sm font-medium text-ops-ink";
const textareaClass =
  "flex min-h-[88px] w-full rounded-md border border-ops-line bg-white px-3 py-2 text-sm text-ops-ink placeholder:text-ops-muted/70 transition-[border-color,box-shadow] focus:outline-none focus:border-ops-ink/50 focus:ring-2 focus:ring-ops-ink/10";

function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className={fieldLabel}>
        {label}
        {hint && <span className="font-normal text-ops-muted"> {hint}</span>}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-xs text-[#B42318]">
          {error}
        </p>
      )}
    </div>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-ops-line bg-white p-5">
      <h3 className="font-outfit text-base font-light">{title}</h3>
      {description && <p className="mt-0.5 text-xs text-ops-muted">{description}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

function ImageField({
  id,
  label,
  hint,
  required,
  value,
  error,
  onUpload,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  required?: boolean;
  value: ThemeScreenshot;
  error?: string;
  onUpload: (file: File) => Promise<void>;
  onChange: (value: ThemeScreenshot) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setUploadError("");
    try {
      await onUpload(file);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div id={`${id}-field`} tabIndex={-1} className="space-y-2 outline-none">
      <p className={fieldLabel}>
        {label}
        {required && <span className="font-normal text-ops-muted"> (required)</span>}
        {hint && <span className="font-normal text-ops-muted"> {hint}</span>}
      </p>
      <div className="flex gap-4">
        <div className="relative h-36 w-28 shrink-0 overflow-hidden rounded-md border border-ops-line bg-ops-paper">
          {value.src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value.src} alt="" className="absolute inset-x-0 top-0 w-full" />
          ) : (
            <ImageUp className="absolute inset-0 m-auto h-5 w-5 text-ops-muted/60" strokeWidth={1.5} />
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <input ref={inputRef} id={id} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => handleFile(e.target.files?.[0])} />
          <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => inputRef.current?.click()}>
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageUp className="h-4 w-4" />}
            {uploading ? "Optimizing and uploading" : value.src ? "Replace image" : "Upload image"}
          </Button>
          <p className="text-xs text-ops-muted">Full-page screenshot. Resized to 1440px wide and saved as WebP automatically.</p>
          <Input
            aria-label={`${label} URL`}
            value={value.src}
            onChange={(e) => onChange({ ...value, src: e.target.value.trim() })}
            placeholder="/our-shopify-themes/home.jpg"
            className="font-mono text-xs"
          />
          {value.src && (
            <p className="font-mono text-[11px] text-ops-muted">
              {value.width} × {value.height}px
            </p>
          )}
          {(uploadError || error) && <p className="text-xs text-[#B42318]">{uploadError || error}</p>}
        </div>
      </div>
    </div>
  );
}

// --- Editor ---

export default function ThemeEditor({
  target,
  categories,
  allThemes,
  request,
  onToast,
  onManageCategories,
  onClose,
  onDelete,
  onDuplicate,
  onDirtyChange,
}: ThemeEditorProps) {
  const locale = useLocale();
  const editing = target.kind === "edit" ? target.theme : null;
  const isNew = !editing;
  const autosaveKey = storageKey(target);

  const initialForm = useMemo(
    () =>
      editing
        ? formFrom(editing)
        : target.kind === "new" && target.prefill
          ? formFrom(target.prefill)
          : emptyForm(categories[0]?.slug),
    // The editor remounts for each target; categories only seed a blank form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [form, setForm] = useState<FormState>(initialForm);
  const [baseline, setBaseline] = useState(() => JSON.stringify(initialForm));
  const [slugTouched, setSlugTouched] = useState(!isNew || Boolean(target.kind === "new" && target.prefill));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [zipBusy, setZipBusy] = useState(false);
  const [zipNote, setZipNote] = useState("");
  const zipInput = useRef<HTMLInputElement>(null);

  const [restorable, setRestorable] = useState<{ form: FormState; savedAt: string } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [versions, setVersions] = useState<ThemeVersion[] | null>(null);
  const [historyError, setHistoryError] = useState("");

  // Uploads made in this editing session; the ones not kept are cleaned up when leaving.
  const sessionUploads = useRef(new Set<string>());

  const dirty = JSON.stringify(form) !== baseline;
  const errorCount = Object.keys(errors).length;

  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);

  // Closing the tab or reloading with unsaved changes asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Offer to restore an autosaved draft newer than what's stored.
  useEffect(() => {
    const saved = readAutosave(autosaveKey);
    if (!saved || JSON.stringify(saved.form) === baseline) return;
    if (editing && saved.savedAt <= editing.updatedAt) return clearAutosave(autosaveKey);
    setRestorable(saved);
    // Only on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Autosave locally a second after the last change.
  useEffect(() => {
    if (!dirty) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(autosaveKey, JSON.stringify({ form, savedAt: new Date().toISOString() }));
      } catch {
        // Storage full or blocked: autosave is a convenience only.
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [form, dirty, autosaveKey]);

  const suggestions = useMemo(() => {
    const collect = (pick: (theme: ShopifyTheme) => string[]) =>
      [...new Set(allThemes.flatMap(pick))].sort((a, b) => a.localeCompare(b));
    return {
      tags: collect((t) => t.tags),
      keywords: collect((t) => t.keywords),
      features: collect((t) => t.features),
      groupFeatures: collect((t) => (t.featureGroups ?? []).flatMap((group) => group.items)),
    };
  }, [allThemes]);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => {
      const next = { ...current, [key]: value };
      // New themes get a slug from the name until someone edits it by hand.
      if (!slugTouched && (key === "name" || key === "variant")) next.slug = slugify(`${next.name} ${next.variant}`);
      return next;
    });
    setErrors((current) => {
      const prefix = String(key);
      if (!Object.keys(current).some((k) => k === prefix || k.startsWith(`${prefix}.`))) return current;
      const rest = { ...current };
      Object.keys(rest).forEach((k) => {
        if (k === prefix || k.startsWith(`${prefix}.`)) delete rest[k];
      });
      return rest;
    });
  };

  // --- Images ---

  const uploadScreenshot = async (file: File): Promise<ThemeScreenshot> => {
    const optimized = await optimizeImage(file);
    const body = new FormData();
    body.append("file", optimized.file);
    body.append("width", String(optimized.width));
    body.append("height", String(optimized.height));
    const image = await request<ThemeScreenshot>("/api/admin/themes/upload", { method: "POST", body });
    sessionUploads.current.add(image.src);
    return image;
  };

  const uploadImage = async (field: "homeImage" | "productImage" | "mobileImage", file: File) => {
    update(field, await uploadScreenshot(file));
  };

  /**
   * Sends the ZIP in 3 MB parts (Vercel rejects bigger request bodies) and stores the id
   * with the part count. The parts only become a download once the theme is saved.
   */
  const uploadZip = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > THEME_DOWNLOAD_MAX_PARTS * THEME_DOWNLOAD_PART_BYTES) {
      setZipNote("That ZIP is too large.");
      return;
    }
    const id = crypto.randomUUID();
    const parts = Math.max(1, Math.ceil(file.size / THEME_DOWNLOAD_PART_BYTES));
    setZipBusy(true);
    setZipNote("");
    try {
      for (let part = 0; part < parts; part += 1) {
        if (parts > 1) setZipNote(`Uploading ${part + 1} of ${parts}…`);
        const body = new FormData();
        body.append("file", file.slice(part * THEME_DOWNLOAD_PART_BYTES, (part + 1) * THEME_DOWNLOAD_PART_BYTES));
        body.append("id", id);
        body.append("part", String(part));
        body.append("parts", String(parts));
        await request("/api/admin/themes/download", { method: "POST", body });
      }
      update("download", { id, parts });
      setZipNote("");
    } catch (err) {
      // Parts that did arrive are useless without the rest.
      request("/api/admin/themes/download", { method: "DELETE", body: { ids: [id] } }).catch(() => {});
      setZipNote(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setZipBusy(false);
      if (zipInput.current) zipInput.current.value = "";
    }
  };

  /** Deletes this session's uploads that the saved theme doesn't use (the server double-checks). */
  const cleanupUploads = (keep: string[]) => {
    const unused = [...sessionUploads.current].filter((src) => !keep.includes(src));
    sessionUploads.current.clear();
    if (unused.length) request("/api/admin/themes/upload", { method: "DELETE", body: { srcs: unused } }).catch(() => {});
  };

  // --- Leaving, saving ---

  const leave = () => {
    if (dirty && !window.confirm(DISCARD_MESSAGE)) return;
    cleanupUploads(editing ? imageSrcs(editing) : []);
    clearAutosave(autosaveKey);
    onClose(false);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaveError("");

    const parsed = shopifyThemeInputSchema.safeParse(toInput(form));
    if (!parsed.success) {
      const next = toFieldErrors(parsed.error.issues);
      setErrors(next);
      scrollToFirstError(next);
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await request(`/api/admin/themes/${editing.id}`, { method: "PUT", body: parsed.data });
        onToast("Theme saved");
      } else {
        await request("/api/admin/themes", { method: "POST", body: parsed.data });
        onToast("Theme created");
      }
      cleanupUploads(imageSrcs(parsed.data));
      clearAutosave(autosaveKey);
      setBaseline(JSON.stringify(form));
      onClose(true);
    } catch (err) {
      const data = (err as Error & { data?: { field?: string; issues?: { path: PropertyKey[]; message: string }[] } }).data;
      const next: FieldErrors = data?.issues ? toFieldErrors(data.issues) : {};
      if (data?.field) next[data.field] = (err as Error).message;
      if (Object.keys(next).length) {
        setErrors(next);
        scrollToFirstError(next);
      } else {
        setSaveError(err instanceof Error ? err.message : "Couldn't save the theme");
      }
    } finally {
      setSaving(false);
    }
  };

  // --- History ---

  const openHistory = async () => {
    if (!editing) return;
    setHistoryOpen(true);
    setHistoryError("");
    setVersions(null);
    try {
      setVersions((await request<{ versions: ThemeVersion[] }>(`/api/admin/themes/${editing.id}/versions`)).versions);
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : "Couldn't load the history");
    }
  };

  const loadVersion = (version: ThemeVersion) => {
    if (dirty && !window.confirm("Replace your unsaved changes with this version?")) return;
    setForm(formFrom(version.theme));
    setErrors({});
    setHistoryOpen(false);
    onToast("Version loaded. Save to make it live.");
  };

  // --- Live card preview ---

  const previewTheme: ShopifyTheme | null =
    form.homeImage.src && form.productImage.src
      ? {
          ...toInput(form),
          price: Number(form.price) || 0,
          id: editing?.id ?? "preview",
          views: editing?.views ?? 0,
          order: editing?.order ?? 0,
          previousSlugs: [],
          updatedBy: "",
          createdAt: editing?.createdAt ?? new Date(0).toISOString(),
          updatedAt: editing?.updatedAt ?? new Date(0).toISOString(),
        }
      : null;

  const err = (key: string) => errors[key];
  const describedBy = (key: string) => (errors[key] ? `${key}-error` : undefined);

  return (
    <form onSubmit={handleSave} noValidate className="mx-auto max-w-4xl space-y-6 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="ghost" size="sm" onClick={leave}>
          <ArrowLeft className="h-4 w-4" />
          All themes
        </Button>
        {editing && (
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" asChild>
              {/* Preview mode shows drafts too, as last saved */}
              <a
                href={`/api/admin/themes/preview?slug=${editing.slug}&locale=${locale}`}
                target="_blank"
                rel="noopener noreferrer"
                title={dirty ? "Shows the last saved version. Save first to preview your changes." : undefined}
              >
                <ExternalLink className="h-4 w-4" />
                {editing.status === "published" ? "View on site" : "Preview"}
              </a>
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={openHistory}>
              <History className="h-4 w-4" />
              History
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => onDuplicate({ ...toInput(form), price: Number(form.price) || 0 })}>
              <Copy className="h-4 w-4" />
              Duplicate
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => onDelete(editing)}>
              <Trash2 className="h-4 w-4" />
              Delete
            </Button>
          </div>
        )}
      </div>

      <div>
        <h3 className="font-outfit text-lg font-light tracking-tight">
          {editing ? `${editing.name} ${editing.variant}` : target.kind === "new" && target.prefill ? "New theme (copy)" : "New theme"}
        </h3>
        <p className="mt-0.5 text-sm text-ops-muted">
          Drafts stay hidden. Published themes appear on the catalog within seconds of saving.
          {editing?.updatedBy && ` Last saved ${formatDate(editing.updatedAt)} by ${editing.updatedBy}.`}
        </p>
      </div>

      {restorable && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#F2D58B] bg-[#FFF8E6] px-4 py-3 text-sm text-[#7A4B00]" role="status">
          <span className="flex-1">Unsaved changes from {formatDate(restorable.savedAt)} were found in this browser.</span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="border-[#F2D58B] bg-white"
            onClick={() => {
              setForm(restorable.form);
              setRestorable(null);
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restore
          </Button>
          <button
            type="button"
            className="text-xs underline underline-offset-2"
            onClick={() => {
              clearAutosave(autosaveKey);
              setRestorable(null);
            }}
          >
            Discard
          </button>
        </div>
      )}

      <Section title="Basics">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="theme-name" label="Name" error={err("name")}>
            <Input id="theme-name" value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="NAVEGaid Fluid" aria-describedby={describedBy("name")} />
          </Field>
          <Field id="theme-variant" label="Variant" hint="(shown lighter)" error={err("variant")}>
            <Input id="theme-variant" value={form.variant} onChange={(e) => update("variant", e.target.value)} placeholder="Beauty" />
          </Field>
          <Field id="theme-slug" label="Slug" hint="(URL)" error={err("slug")}>
            <Input
              id="theme-slug"
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true);
                update("slug", e.target.value);
              }}
              placeholder="fluid-beauty"
              className="font-mono"
              aria-describedby={describedBy("slug")}
            />
            <p className="font-mono text-[11px] text-ops-muted">/our-shopify-themes/{form.slug || "…"}</p>
            {editing && form.slug !== editing.slug && (
              <p className="text-[11px] text-ops-muted">The old URL /{editing.slug} will redirect here.</p>
            )}
          </Field>
          <Field id="theme-category" label="Category" error={err("category")}>
            {categories.length > 0 ? (
              <Select value={form.category} onValueChange={(value) => update("category", value)}>
                <SelectTrigger id="theme-category">
                  <SelectValue placeholder="Pick a category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.slug}>
                      {category.name.en}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <p className="rounded-md border border-dashed border-ops-line px-3 py-2 text-sm text-ops-muted">
                No categories yet.{" "}
                <button type="button" onClick={onManageCategories} className="font-medium text-ops-ink underline underline-offset-2">
                  Add one
                </button>
              </p>
            )}
          </Field>
          <Field id="theme-status" label="Status" error={err("status")}>
            <Select value={form.status} onValueChange={(value) => update("status", value as FormState["status"])}>
              <SelectTrigger id="theme-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="draft">Draft (hidden)</SelectItem>
                <SelectItem value="published">Published</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field id="theme-release" label="Release date" error={err("publishedAt")}>
            <Input id="theme-release" type="date" value={form.publishedAt} onChange={(e) => update("publishedAt", e.target.value)} />
          </Field>
        </div>
      </Section>

      <Section title="Description" description="Shown on the catalog card, the detail page and in search results.">
        <Field id="theme-desc-en" label="English" error={err("description.en")}>
          <textarea id="theme-desc-en" className={textareaClass} maxLength={400} value={form.description.en} onChange={(e) => update("description", { ...form.description, en: e.target.value })} />
        </Field>
        <Field id="theme-desc-de" label="German" error={err("description.de")}>
          <textarea id="theme-desc-de" className={textareaClass} maxLength={400} value={form.description.de} onChange={(e) => update("description", { ...form.description, de: e.target.value })} />
        </Field>
      </Section>

      <Section title="Selling">
        <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
          <Field id="theme-price" label="Price" hint="(USD)" error={err("price")}>
            <Input id="theme-price" type="number" min={0} step={1} inputMode="numeric" value={form.price} onChange={(e) => update("price", e.target.value)} />
          </Field>
          <Field id="theme-buy" label="Buy link" hint="(Etsy listing)" error={err("buyUrl")}>
            <Input id="theme-buy" type="url" value={form.buyUrl} onChange={(e) => update("buyUrl", e.target.value.trim())} placeholder="https://www.etsy.com/listing/…" />
          </Field>
        </div>
        <Field id="theme-download" label="Download file" hint="(ZIP users download from the theme page)">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={zipInput}
              id="theme-download"
              type="file"
              accept=".zip,application/zip"
              className="sr-only"
              onChange={(e) => uploadZip(e.target.files?.[0])}
            />
            <Button type="button" variant="outline" size="sm" disabled={zipBusy} onClick={() => zipInput.current?.click()}>
              {zipBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileArchive className="h-4 w-4" />}
              {zipBusy ? "Uploading" : form.download ? "Replace ZIP" : "Upload ZIP"}
            </Button>
            {form.download && !zipBusy && (
              <Button type="button" variant="ghost" size="sm" onClick={() => update("download", null)}>
                <Trash2 className="h-4 w-4" /> Remove
              </Button>
            )}
            {form.download && !zipNote && (
              <span className="text-xs text-ops-muted">
                ZIP ready.{" "}
                <a href={`/api/theme-download/${form.download.id}`} className="underline underline-offset-2 hover:text-ops-ink">
                  Download
                </a>
              </span>
            )}
            {zipNote && <span className="text-xs text-ops-muted">{zipNote}</span>}
          </div>
          <p className="text-xs text-ops-muted">Hides the Free Download button while empty. Visitors get the ZIP by email (a link valid for 7 days).</p>
        </Field>
        <Field id="theme-preview" label="Live preview link" hint="(optional)" error={err("previewUrl")}>
          <Input id="theme-preview" type="url" value={form.previewUrl} onChange={(e) => update("previewUrl", e.target.value.trim())} placeholder="https://demo-store.myshopify.com" />
        </Field>
        <p className="-mt-2 text-xs text-ops-muted">
          The detail page shows this store live, in place of the screenshots. Stores that block embedding (most live stores do; Shopify demo stores don&apos;t) fall back to the screenshots. Changes show within a day.
        </p>
        <p className="text-xs text-ops-muted">
          Views: <span className="font-medium text-ops-ink">{editing?.views ?? 0}</span>, counted automatically from detail page visits.
        </p>
      </Section>

      <Section title="Details" description="Items show on the site in the order listed here.">
        <Field id="theme-features" label="Features" hint="(detail page)" error={err("features")}>
          <ListEditor
            id="theme-features"
            items={form.features}
            onChange={(items) => update("features", items)}
            placeholder="Mega menu, Quick view, Sticky add to cart"
            describedBy={errors.features ? "theme-features-error" : undefined}
            suggestions={suggestions.features}
          />
        </Field>
        <Field id="theme-tags" label="Card tags" hint="(catalog card)" error={err("tags")}>
          <ListEditor id="theme-tags" items={form.tags} onChange={(items) => update("tags", items)} maxLength={30} placeholder="35+ PAGES, 40+ COMPONENTS, CMS" suggestions={suggestions.tags} />
        </Field>
        <Field id="theme-keywords" label="Industries" hint="(detail page)" error={err("keywords")}>
          <ListEditor id="theme-keywords" items={form.keywords} onChange={(items) => update("keywords", items)} maxLength={30} placeholder="SKINCARE, SALON, SPA" suggestions={suggestions.keywords} />
        </Field>
      </Section>

      <Section title="Highlights" description="The theme's main selling points: up to three image cards below the preview, under the theme name and tagline.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="theme-tagline-en" label="Tagline (English)" hint="(optional)" error={err("tagline.en")}>
            <Input id="theme-tagline-en" value={form.tagline.en} maxLength={140} onChange={(e) => update("tagline", { ...form.tagline, en: e.target.value })} placeholder="Refined design. A shopping experience your customers love." />
          </Field>
          <Field id="theme-tagline-de" label="Tagline (German)" hint="(optional)" error={err("tagline.de")}>
            <Input id="theme-tagline-de" value={form.tagline.de} maxLength={140} onChange={(e) => update("tagline", { ...form.tagline, de: e.target.value })} />
          </Field>
        </div>
        <div id="theme-highlights" tabIndex={-1} className="outline-none">
          <HighlightsEditor
            highlights={form.highlights}
            onChange={(highlights) => update("highlights", highlights)}
            onUpload={uploadScreenshot}
            errorFor={(path) => err(`highlights.${path}`)}
          />
          {err("highlights") && <p className="mt-2 text-xs text-[#B42318]">{err("highlights")}</p>}
        </div>
      </Section>

      <Section title="Feature list" description="The full feature list on the detail page, in groups like Shopify's theme store. Shown above the related themes.">
        <div id="theme-feature-groups" tabIndex={-1} className="outline-none">
          <FeatureGroupsEditor
            groups={form.featureGroups}
            onChange={(groups) => update("featureGroups", groups)}
            errorFor={(path) => err(`featureGroups.${path}`)}
            suggestions={suggestions.groupFeatures}
          />
        </div>
      </Section>

      <Section title="Look" description="Detail page colours, picked from the theme's own screenshots.">
        <div id="theme-colors" tabIndex={-1} className="grid gap-4 outline-none sm:grid-cols-2">
          {COLOR_FIELDS.map(({ key, label, hint }) => (
            <Field key={key} id={`theme-color-${key}`} label={label} hint={`(${hint})`} error={err(`colors.${key}`)}>
              <div className="flex gap-2">
                <input
                  type="color"
                  aria-label={`${label} colour picker`}
                  value={/^#[0-9a-f]{6}$/i.test(form.colors[key]) ? form.colors[key] : "#000000"}
                  onChange={(e) => update("colors", { ...form.colors, [key]: e.target.value })}
                  className="h-9 w-12 shrink-0 cursor-pointer rounded-md border border-ops-line bg-white p-1"
                />
                <Input id={`theme-color-${key}`} value={form.colors[key]} onChange={(e) => update("colors", { ...form.colors, [key]: e.target.value.trim() })} className="font-mono" />
              </div>
            </Field>
          ))}
        </div>
        {/* Live preview of the detail page header with these colours */}
        <div className="overflow-hidden rounded-md border border-ops-line" aria-hidden>
          <div className="flex items-center justify-between gap-4 px-4 py-3" style={{ backgroundColor: form.colors.dark }}>
            <span className="truncate text-sm font-medium text-white">
              {form.name || "Theme name"} {form.variant}
            </span>
            <span className="shrink-0 rounded px-3 py-1.5 text-xs font-medium" style={{ backgroundColor: form.colors.accent, color: form.colors.accentText }}>
              Buy for ${form.price || "0"}
            </span>
          </div>
          <div className="h-6" style={{ backgroundColor: form.colors.surface }} />
        </div>
      </Section>

      <Section title="Screenshots">
        <div className="grid gap-6 md:grid-cols-2">
          <ImageField
            id="theme-home-image"
            label="Homepage"
            required
            value={form.homeImage}
            error={err("homeImage.src") || err("homeImage.width")}
            onUpload={(file) => uploadImage("homeImage", file)}
            onChange={(value) => update("homeImage", value)}
          />
          <ImageField
            id="theme-product-image"
            label="Product page"
            required
            value={form.productImage}
            error={err("productImage.src") || err("productImage.width")}
            onUpload={(file) => uploadImage("productImage", file)}
            onChange={(value) => update("productImage", value)}
          />
        </div>
        <div className="border-t border-ops-line pt-4 md:max-w-[calc(50%-12px)]">
          <ImageField
            id="theme-mobile-image"
            label="Mobile"
            hint="(optional, homepage showcase)"
            value={form.mobileImage ?? EMPTY_IMAGE}
            error={err("mobileImage.src") || err("mobileImage.width")}
            onUpload={(file) => uploadImage("mobileImage", file)}
            // Clearing the URL removes the screenshot instead of failing validation.
            onChange={(value) => update("mobileImage", value.src ? value : null)}
          />
        </div>
        <div id="theme-gallery" tabIndex={-1} className="space-y-2 border-t border-ops-line pt-4 outline-none">
          <p className={fieldLabel}>
            More screenshots <span className="font-normal text-ops-muted">(optional, detail page)</span>
          </p>
          <GalleryEditor
            images={form.gallery}
            onChange={(images) => update("gallery", images)}
            onUpload={uploadScreenshot}
            error={Object.entries(errors).find(([key]) => key.startsWith("gallery"))?.[1]}
          />
        </div>
      </Section>

      <Section title="Card preview" description="How the theme appears on the catalog, with what you've entered so far.">
        {previewTheme ? (
          <div className="pointer-events-none max-w-[650px] select-none" aria-hidden>
            <ThemeCard theme={previewTheme} index={0} />
          </div>
        ) : (
          <p className="text-sm text-ops-muted">Add the homepage and product page screenshots to see the card.</p>
        )}
      </Section>

      {/* Sticky save bar */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-ops-line bg-white/95 backdrop-blur lg:left-60">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-end gap-3 px-4 py-3 md:px-8">
          {errorCount > 0 ? (
            <button type="button" onClick={() => scrollToFirstError(errors)} className="mr-auto text-sm text-[#B42318] underline underline-offset-2">
              {errorCount} {errorCount === 1 ? "field needs" : "fields need"} attention
            </button>
          ) : saveError ? (
            <p role="alert" className="mr-auto text-sm text-[#B42318]">
              {saveError}
            </p>
          ) : (
            dirty && <p className="mr-auto text-xs text-ops-muted">Unsaved changes · kept in this browser</p>
          )}
          <Button type="button" variant="outline" onClick={leave} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? "Saving" : isNew ? "Create theme" : "Save changes"}
          </Button>
        </div>
      </div>

      {/* History */}
      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="max-h-[80vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>History</DialogTitle>
            <DialogDescription>Earlier saved versions, newest first. Loading one fills the form; save to make it live.</DialogDescription>
          </DialogHeader>
          {historyError && <p className="rounded-md bg-[#B42318]/[0.07] px-3 py-2 text-sm text-[#B42318]">{historyError}</p>}
          {!versions && !historyError ? (
            <p className="flex items-center gap-2 text-sm text-ops-muted">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading
            </p>
          ) : versions?.length === 0 ? (
            <p className="text-sm text-ops-muted">No earlier versions yet. One is kept each time you save.</p>
          ) : (
            <ul className="divide-y divide-ops-line rounded-md border border-ops-line">
              {versions?.map((version) => (
                <li key={version.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                  <span className="min-w-0">
                    <span className="block font-medium">{formatDate(version.savedAt)}</span>
                    <span className="block truncate text-xs text-ops-muted">
                      {version.savedBy || "Unknown"} · {version.theme.status} · ${version.theme.price}
                    </span>
                  </span>
                  <Button type="button" size="sm" variant="outline" onClick={() => loadVersion(version)}>
                    Load
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </form>
  );
}

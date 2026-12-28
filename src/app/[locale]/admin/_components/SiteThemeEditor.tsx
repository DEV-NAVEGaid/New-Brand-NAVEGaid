"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, LoaderCircle, Monitor, RotateCcw, Shuffle, Smartphone, X } from "lucide-react";
import { fitsTemplate, templateById, TEMPLATES, thumbnailOf } from "@/lib/outreach/templates";
import { LAYOUT_PRESETS, presetInstruction } from "@/lib/outreach/layoutPresets";
import { LayoutSketch } from "./LayoutSketch";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils/cn";
import {
  COLOR_LABELS,
  COLOR_ROLES,
  FONT_NAMES,
  FONT_PAIRS,
  fontImports,
  nicheById,
  NICHES,
  RADIUS_SETS,
  themeCss,
  type ColorRole,
  type FontName,
  type RadiusRole,
  type SiteTheme,
} from "@/lib/outreach/theme";

const DISCARD_MESSAGE = "You have unsaved changes. Leave and discard them?"; // as OutreachPanel asks

interface ThemeData {
  html: string;
  css: string;
  theme: SiteTheme | null;
  baseUrl: string;
  blocked: string | null;
  /** The template the site is in now. kept: false when its content is read back from the page on the first switch. */
  template: { current: string; siteType: string | null; kept: boolean } | null;
}

/** The site in another template (Layout picker) before it is saved, or a template's demo (dummy content). */
interface LayoutPreview {
  template: string;
  demo: boolean;
  html: string;
  css: string;
  js: string;
  hidden: string[];
  warnings: string[];
}

/** The template's own script inline (as a deferred data: URL), so a switched or demo preview runs its own. */
function withScript(html: string, js: string) {
  const bytes = new TextEncoder().encode(js);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return html.replace(/(<script\b[^>]*\bsrc=)["']?script\.js["']?/i, (_, start: string) => `${start}"data:text/javascript;base64,${btoa(bin)}"`);
}

/** What the template itself uses, read from the preview (getComputedStyle), shown where the theme sets nothing. */
interface Defaults {
  colors: Partial<Record<ColorRole, string>>;
  fonts: { heading?: string; body?: string };
  radius: Partial<Record<RadiusRole, number>>;
  /** The template's niche (body data-style). */
  style?: string;
  /** Each page's sections (data-section of its direct children) in the built order. */
  pages?: Record<string, string[]>;
}

/** A page's order: the saved one (sections still there), then any section it doesn't list, in built order. */
function effectiveOrder(saved: string[] | undefined, built: string[]) {
  const kept = (saved ?? []).filter((s) => built.includes(s));
  return [...kept, ...built.filter((s) => !kept.includes(s))];
}

const humanize = (s: string) => s.replace(/[-/]+/g, " ").replace(/^./, (c) => c.toUpperCase());

const TEMPLATE = "__template";
const PILL = 999;
const RADIUS_MAX = 40;

const RADIUS_LABELS: Record<RadiusRole, string> = { button: "Buttons & inputs", card: "Cards & panels", image: "Images" };

/** The theme without empty parts, so "nothing set" always looks the same (for Save and the dirty check). */
function clean(theme: SiteTheme): SiteTheme {
  const out: SiteTheme = theme.niche ? { niche: theme.niche } : {};
  const pick = <T extends object>(o: T | undefined) => {
    const kept = Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => v !== undefined && v !== ""));
    return Object.keys(kept).length ? (kept as T) : undefined;
  };
  const colors = pick(theme.colors);
  const fonts = pick(theme.fonts);
  const radius = pick(theme.radius);
  if (colors) out.colors = colors;
  if (fonts) out.fonts = fonts;
  if (radius) out.radius = radius;
  const layout = Object.entries(theme.layout ?? {}).filter(([, l]) => l.order?.length || l.hidden?.length);
  if (layout.length) out.layout = Object.fromEntries(layout);
  return out;
}

const pickOther = <T,>(list: T[], current: (item: T) => boolean) => {
  const others = list.filter((x) => !current(x));
  return (others.length ? others : list)[Math.floor(Math.random() * (others.length || list.length))];
};

/**
 * The preview page: the published index.html with its template CSS inline (no theme), a <base> so its script,
 * images and links load from GitHub Pages, and two empty <style>s the editor fills over postMessage. It runs
 * sandboxed without same-origin, so the generated script can't reach the admin.
 */
function previewDoc({ html, css, baseUrl }: ThemeData) {
  const safeCss = css.replace(/<\/style/gi, "<\\/style");
  const bridge = `<style id="nv-fonts"></style><style id="nv-theme"></style>
<script>
(function () {
  // The sandbox has no origin, so localStorage, sessionStorage and cookies throw. Generated scripts use them
  // (cart, newsletter popup) and one uncaught throw stops the whole script: routing, menus, reveal animations.
  // In-memory stand-ins, set before the site's deferred script runs.
  ["localStorage", "sessionStorage"].forEach(function (name) {
    try { window[name].getItem("nv"); return; } catch (e) {}
    var data = {};
    var store = {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
      setItem: function (k, v) { data[k] = String(v); },
      removeItem: function (k) { delete data[k]; },
      clear: function () { data = {}; },
      key: function (i) { return Object.keys(data)[i] || null; },
      get length() { return Object.keys(data).length; }
    };
    try { Object.defineProperty(window, name, { value: store, configurable: true }); } catch (e) {}
  });
  try { void document.cookie; } catch (e) {
    try { Object.defineProperty(document, "cookie", { get: function () { return ""; }, set: function () {}, configurable: true }); } catch (e2) {}
  }
  var fonts = document.getElementById("nv-fonts"), theme = document.getElementById("nv-theme");
  addEventListener("message", function (e) {
    var d = e.data;
    if (!d) return;
    if (d.type === "nv-theme") {
      fonts.textContent = (d.fonts || []).map(function (u) { return "@import url('" + u + "');"; }).join("\\n");
      theme.textContent = d.css || "";
    } else if (d.type === "nv-goto") {
      if (location.hash.slice(1) !== d.page) location.hash = d.page;
    } else if (d.type === "nv-scroll") {
      var page = document.querySelector('.page[data-page="' + d.page + '"]');
      var el = page && page.querySelector(':scope > [data-section="' + d.section + '"]');
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
  // With <base> pointing at GitHub Pages, an in-page link (#about) would load the live site in this frame and
  // lose the preview: route it here instead.
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || a.getAttribute("href") === "#") return;
    e.preventDefault();
    location.hash = a.getAttribute("href").slice(1);
  }, true);
  function sections() {
    var out = {};
    document.querySelectorAll(".page[data-page]").forEach(function (p) {
      var list = [];
      p.querySelectorAll(":scope > [data-section]").forEach(function (s) {
        var n = s.getAttribute("data-section");
        if (list.indexOf(n) < 0) list.push(n);
      });
      if (list.length) out[p.getAttribute("data-page")] = list;
    });
    return out;
  }
  function hex(value) {
    var probe = document.createElement("span");
    probe.style.color = value;
    if (!probe.style.color) return "";
    document.body.appendChild(probe);
    var m = getComputedStyle(probe).color.match(/\\d+(\\.\\d+)?/g);
    probe.remove();
    if (!m || (m[3] !== undefined && Number(m[3]) < 1)) return "";
    return "#" + m.slice(0, 3).map(function (n) { return ("0" + Math.round(n).toString(16)).slice(-2); }).join("");
  }
  function report() {
    [fonts, theme].forEach(function (s) { if (s.sheet) s.sheet.disabled = true; });
    var s = getComputedStyle(document.body), get = function (n) { return s.getPropertyValue("--role-" + n).trim(); };
    var family = function (v) { return (v.split(",")[0] || "").replace(/['"]/g, "").trim(); };
    var px = function (v) { var n = parseFloat(v); return isNaN(n) ? undefined : Math.min(Math.round(n), ${PILL}); };
    var values = {
      colors: {
        accent: hex(get("color-accent")), button: hex(get("button-primary-background")), canvas: hex(get("color-canvas")),
        surface: hex(get("color-surface")), text: hex(get("color-text")), muted: hex(get("color-muted")), inverse: hex(get("color-inverse"))
      },
      fonts: { heading: family(get("font-heading")), body: family(get("font-body")) },
      radius: { button: px(get("radius-button")), card: px(get("radius-card")), image: px(get("radius-image")) },
      style: document.body.getAttribute("data-style") || undefined,
      pages: sections()
    };
    [fonts, theme].forEach(function (s) { if (s.sheet) s.sheet.disabled = false; });
    parent.postMessage({ type: "nv-defaults", values: values }, "*");
  }
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", report); else report();
})();
</script>`;
  let doc = html.replace(/<link\b[^>]*href=["']?styles\.css["']?[^>]*>/i, () => `<style>${safeCss}</style>`);
  const base = `<base href="${baseUrl.replace(/"/g, "&quot;")}">`;
  doc = /<head[^>]*>/i.test(doc) ? doc.replace(/<head[^>]*>/i, (head) => `${head}${base}`) : `${base}${doc}`;
  return /<\/head>/i.test(doc) ? doc.replace(/<\/head>/i, () => `${bridge}</head>`) : `${bridge}${doc}`;
}

export function SiteThemeEditor({
  id,
  name,
  csrfToken,
  onLogout,
  onToast,
  onClose,
}: {
  id: string;
  name: string;
  csrfToken: string;
  onLogout: () => void;
  onToast: (message: string) => void;
  /** saved: the site was republished, so the prospect should load again. */
  onClose: (saved: boolean) => void;
}) {
  const [data, setData] = useState<ThemeData | null>(null);
  const [loadError, setLoadError] = useState("");
  const [theme, setTheme] = useState<SiteTheme>({});
  const [initial, setInitial] = useState("{}");
  const [defaults, setDefaults] = useState<Defaults | null>(null);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [layoutPage, setLayoutPage] = useState("home");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [layout, setLayout] = useState<LayoutPreview | null>(null);
  const [layoutLoading, setLayoutLoading] = useState<string | null>(null);
  // Layout presets: one per area (area -> preset id), sent to Revise site together.
  const [presets, setPresets] = useState<Record<string, string>>({});
  const [revising, setRevising] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(`/api/admin/outreach/${id}/theme`, { signal: controller.signal });
        if (res.status === 401) return onLogout();
        const body = (await res.json().catch(() => ({}))) as ThemeData & { error?: string };
        if (!res.ok) throw new Error(body.error ?? "Could not load the site.");
        const start = clean(body.theme ?? {});
        setData(body);
        setTheme(start);
        setInitial(JSON.stringify(start));
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setLoadError(err instanceof Error ? err.message : "Could not load the site.");
      }
    })();
    return () => controller.abort();
  }, [id, onLogout]);

  const srcDoc = useMemo(
    () => (data ? previewDoc(layout ? { ...data, html: withScript(layout.html, layout.js), css: layout.css } : data) : ""),
    [data, layout],
  );
  const cleaned = useMemo(() => clean(theme), [theme]);
  // A demo is only looked at; a switch is a change Save publishes.
  const switching = layout && !layout.demo ? layout : null;
  const dirty = JSON.stringify(cleaned) !== initial || switching !== null;
  const [loadingDemo, setLoadingDemo] = useState(false);

  // Layout picker: the site's content in another template (or, with demo, the template's dummy content), rendered
  // by the site engine. A site whose content wasn't kept has it read back from its page first (a minute or two).
  const pickTemplate = async (template: string, demo = false) => {
    if (!data?.template || layoutLoading) return;
    setSaveError("");
    if (!demo && template === data.template.current) {
      setLayout(null);
      setDefaults(null);
      return;
    }
    setLayoutLoading(template);
    setLoadingDemo(demo);
    try {
      const res = await fetch(`/api/admin/outreach/${id}/layout`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
        body: JSON.stringify({ template, ...(demo ? { demo: true } : { preview: true }) }),
        credentials: "same-origin",
      });
      if (res.status === 401) return onLogout();
      const body = (await res.json().catch(() => ({}))) as Partial<LayoutPreview> & { error?: string };
      if (!res.ok || typeof body.html !== "string" || typeof body.css !== "string") throw new Error(body.error ?? "Could not render that layout.");
      setLayout({ template, demo, html: body.html, css: body.css, js: body.js ?? "", hidden: body.hidden ?? [], warnings: body.warnings ?? [] });
      setDefaults(null); // the new template reports its own
      if (!demo) {
        setTheme((t) => ({ ...t, layout: undefined })); // its sections differ: their order starts over
        if (!data.template.kept) setData((d) => (d?.template ? { ...d, template: { ...d.template, kept: true } } : d));
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "That didn't reach the server. Please try again.");
    } finally {
      setLayoutLoading(null);
      setLoadingDemo(false);
    }
  };

  const push = useCallback(() => {
    frame.current?.contentWindow?.postMessage({ type: "nv-theme", css: themeCss(cleaned), fonts: fontImports(cleaned) }, "*");
  }, [cleaned]);
  useEffect(push, [push]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      const d = e.data as { type?: string; values?: Defaults };
      if (d?.type === "nv-defaults" && d.values) setDefaults(d.values);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const close = useCallback(() => {
    if (dirty && !window.confirm(DISCARD_MESSAGE)) return;
    onClose(false);
  }, [dirty, onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        close();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [close]);

  // Hand changes go on top of the chosen niche (if any), which stays.
  const edit = (change: (t: SiteTheme) => SiteTheme) => setTheme(change);
  const setColor = (role: ColorRole, value: string | undefined) => edit((t) => ({ ...t, colors: { ...t.colors, [role]: value } }));
  const setFont = (role: "heading" | "body", value: FontName | undefined) => edit((t) => ({ ...t, fonts: { ...t.fonts, [role]: value } }));
  const setRadius = (role: RadiusRole, value: number | undefined) => edit((t) => ({ ...t, radius: { ...t.radius, [role]: value } }));

  const shuffleColors = () => {
    const next = pickOther(NICHES, (n) => JSON.stringify(n.summary.colors) === JSON.stringify(theme.colors));
    edit((t) => ({ ...t, colors: { ...next.summary.colors } }));
  };
  const shuffleFonts = () => {
    const [heading, body] = pickOther(FONT_PAIRS, ([h, b]) => h === theme.fonts?.heading && b === theme.fonts?.body);
    edit((t) => ({ ...t, fonts: { heading, body } }));
  };
  const shuffleRadius = () => {
    const next = pickOther(Object.values(RADIUS_SETS), (r) => JSON.stringify(r) === JSON.stringify(theme.radius));
    edit((t) => ({ ...t, radius: { ...next } }));
  };

  const save = async () => {
    setSaving(true);
    setSaveError("");
    try {
      const res = await fetch(`/api/admin/outreach/${id}/${switching ? "layout" : "theme"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
        body: JSON.stringify(switching ? { template: switching.template, theme: cleaned } : { theme: cleaned }),
        credentials: "same-origin",
      });
      if (res.status === 401) return onLogout();
      const body = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) throw new Error(body.error ?? "That didn't work. Please try again.");
      onToast(body.message ?? "Theme saved.");
      onClose(true);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "That didn't reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const presetIds = Object.values(presets);
  const revise = async () => {
    setRevising(true);
    setSaveError("");
    try {
      const res = await fetch(`/api/admin/outreach/${id}/revise`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
        body: JSON.stringify({ instruction: presetInstruction(presetIds) }),
        credentials: "same-origin",
      });
      if (res.status === 401) return onLogout();
      const body = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) throw new Error(body.error ?? "That didn't work. Please try again.");
      onToast(body.message ?? "Revising the site.");
      onClose(true);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "That didn't reach the server. Please try again.");
    } finally {
      setRevising(false);
    }
  };

  const blocked = data?.blocked ?? null;
  // What a colour, font or radius is when not set by hand: the chosen niche's, else the template's own.
  const niche = nicheById(theme.niche);
  const base: Defaults | null = niche
    ? {
        colors: niche.summary.colors,
        fonts: { heading: niche.summary.fonts.heading ?? undefined, body: niche.summary.fonts.body ?? undefined },
        radius: niche.summary.radius,
      }
    : defaults;
  const baseLabel = niche ? niche.name : "template";

  // Sections: one page at a time, the one the preview shows.
  const builtPages = defaults?.pages ?? {};
  const pageNames = Object.keys(builtPages).sort((a, b) => (a === "home" ? -1 : b === "home" ? 1 : a.localeCompare(b)));
  const page = builtPages[layoutPage] ? layoutPage : (pageNames[0] ?? "home");
  const built = builtPages[page] ?? [];
  const order = effectiveOrder(theme.layout?.[page]?.order, built);
  const hiddenSet = new Set(theme.layout?.[page]?.hidden ?? []);
  const setPageLayout = (nextOrder: string[], nextHidden: string[]) =>
    edit((t) => {
      const layout = { ...t.layout };
      const o = nextOrder.join() !== built.join() ? nextOrder : undefined;
      const h = nextHidden.length ? nextHidden : undefined;
      if (o || h) layout[page] = { ...(o && { order: o }), ...(h && { hidden: h }) };
      else delete layout[page];
      return { ...t, layout: Object.keys(layout).length ? layout : undefined };
    });
  const move = (i: number, by: -1 | 1) => {
    const next = [...order];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setPageLayout(next, [...hiddenSet]);
  };
  const toggle = (s: string) =>
    setPageLayout(order, hiddenSet.has(s) ? [...hiddenSet].filter((x) => x !== s) : [...hiddenSet, s]);
  const showPage = (p: string) => {
    setLayoutPage(p);
    frame.current?.contentWindow?.postMessage({ type: "nv-goto", page: p }, "*");
  };
  const scrollTo = (s: string) => frame.current?.contentWindow?.postMessage({ type: "nv-scroll", page, section: s }, "*");

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#f7f7f5]" role="dialog" aria-modal="true" aria-label={`Theme for ${name}`}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-ops-line bg-white px-5 py-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-ops-ink">Theme</h2>
          <p className="truncate text-[13px] text-ops-muted">{name}: layout, colours, fonts and corners, without a rebuild</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            disabled={!data || saving || !Object.keys(cleaned).length}
            onClick={() => setTheme({ layout: theme.layout })}
            title="Clear colours, fonts and corners: the template's own look"
          >
            <RotateCcw className="h-4 w-4" /> Template look
          </Button>
          <Button variant="outline" size="sm" onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button size="sm" onClick={save} disabled={!data || !dirty || saving || Boolean(blocked)}>
            {saving && <LoaderCircle className="h-4 w-4 animate-spin" />}
            Save & publish
          </Button>
          <Button variant="ghost" size="sm" onClick={close} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {(blocked || saveError || loadError) && (
        <p className="border-b border-ops-line bg-[#FFFAEB] px-5 py-2 text-[13px] text-[#93370D]">{loadError || saveError || blocked}</p>
      )}

      <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(380px,520px)_minmax(0,1fr)]">
        <div className="min-h-0 space-y-8 overflow-y-auto border-r border-ops-line bg-white p-5">
          {!data && !loadError ? (
            <div className="flex items-center gap-2 text-sm text-ops-muted">
              <LoaderCircle className="h-4 w-4 animate-spin" /> Loading the site…
            </div>
          ) : (
            <>
              <Group
                title="Layout"
                note="Click a template to see this site's own content in it (no rewrite); Save & publish applies it. Demo shows the template with its sample copy."
              >
                {data?.template && !data.template.kept && (
                  <p className="mb-3 rounded-md bg-ops-ink/[0.04] px-3 py-2 text-[12px] text-ops-muted">
                    The first template you pick reads this site&apos;s content back from its page: a minute or two, a few cents, once.
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {TEMPLATES.map((t) => {
                    const site = data?.template ?? null;
                    const chosen = (layout?.template ?? site?.current) === t.id;
                    const fits = site ? fitsTemplate(t, site.siteType) || t.id === site.current : false;
                    const kind = site?.siteType === "online_store" ? "store" : "company profile";
                    const busy = Boolean(layoutLoading) || saving;
                    return (
                      <div
                        key={t.id}
                        className={cn(
                          "group relative overflow-hidden rounded-lg border transition-colors",
                          chosen ? "border-ops-ink ring-1 ring-ops-ink" : "border-ops-line",
                          fits && !busy && "hover:border-ops-ink/40",
                        )}
                      >
                        <button
                          type="button"
                          disabled={!fits || busy}
                          title={fits ? t.note : `${t.note}. Not for a ${kind}.`}
                          onClick={() => pickTemplate(t.id)}
                          className="block w-full text-left disabled:cursor-not-allowed"
                        >
                          <span className={cn("relative block aspect-[4/3] overflow-hidden border-b border-ops-line bg-[#f1f1ee]", !fits && "opacity-40")}>
                            {/* eslint-disable-next-line @next/next/no-img-element -- a fixed local screenshot */}
                            <img src={thumbnailOf(t)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover object-top" />
                            {layoutLoading === t.id && (
                              <span className="absolute inset-0 flex items-center justify-center bg-white/70">
                                <LoaderCircle className="h-5 w-5 animate-spin text-ops-ink" />
                              </span>
                            )}
                          </span>
                          <span className={cn("block px-2 pb-2 pt-1.5", !fits && "opacity-50")}>
                            <span className="flex items-center gap-1.5 text-[13px] font-medium text-ops-ink">
                              <span className="truncate">{t.name}</span>
                              {site?.current === t.id && (
                                <span className="shrink-0 rounded bg-ops-ink/5 px-1 text-[10px] font-normal text-ops-muted">this site</span>
                              )}
                            </span>
                            <span className="line-clamp-2 text-[11px] text-ops-muted">{t.note}</span>
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => pickTemplate(t.id, true)}
                          title={`${t.name} with its sample copy`}
                          className={cn(
                            "absolute right-1.5 top-1.5 flex items-center gap-1 rounded-md bg-white/90 px-1.5 py-0.5 text-[11px] font-medium text-ops-ink shadow-sm ring-1 ring-black/5 hover:bg-white disabled:opacity-50",
                            layout?.demo && layout.template === t.id && "bg-ops-ink text-white hover:bg-ops-ink",
                          )}
                        >
                          <Eye className="h-3 w-3" /> Demo
                        </button>
                      </div>
                    );
                  })}
                </div>
                {layoutLoading && (
                  <p className="mt-3 text-[12px] text-ops-muted">
                    {loadingDemo
                      ? "Rendering the demo…"
                      : data?.template?.kept
                        ? "Putting this site's content in the template…"
                        : "Reading this site's content from its page (once, a minute or two)…"}
                  </p>
                )}
                {layout?.demo && (
                  <p className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md bg-ops-ink/[0.04] px-3 py-2 text-[12px] text-ops-muted">
                    <span>Demo of {templateById(layout.template)?.name}: sample copy with this business&apos;s name and contacts. Nothing to save.</span>
                    <button type="button" className="font-medium text-ops-ink underline" onClick={() => { setLayout(null); setDefaults(null); }}>
                      Back to this site
                    </button>
                  </p>
                )}
                {switching && (
                  <p className="mt-3 rounded-md bg-[#FFFAEB] px-3 py-2 text-[12px] text-[#93370D]">
                    Preview of this site in {templateById(switching.template)?.name ?? switching.template}. Save &amp; publish applies it. Changes made
                    with Revise site don&apos;t come along, and the sections start in the template&apos;s own order.
                    {switching.hidden.length > 0 && ` Hidden for lack of content: ${switching.hidden.map(humanize).join(", ")}.`}
                    {switching.warnings.length > 0 && ` Site check: ${switching.warnings.map((w) => w.replace(/^FAIL\s+/, "")).join("; ")}.`}
                  </p>
                )}
              </Group>

              <Group
                title="Layout presets"
                note="Structural changes the site engine writes into the site (Revise site): a few minutes, and it costs. One per row; the preview shows the idea, not the result."
              >
                <div className="space-y-4">
                  {LAYOUT_PRESETS.map(({ area, presets: options }) => (
                    <div key={area}>
                      <p className="mb-1.5 text-[12px] font-medium text-ops-muted">{area}</p>
                      <div className="grid grid-cols-3 gap-2">
                        {options.map((o) => {
                          const on = presets[area] === o.id;
                          return (
                            <button
                              key={o.id}
                              type="button"
                              title={o.instruction}
                              aria-pressed={on}
                              disabled={revising || saving}
                              onClick={() =>
                                setPresets((cur) => {
                                  const next = { ...cur };
                                  if (on) delete next[area];
                                  else next[area] = o.id;
                                  return next;
                                })
                              }
                              className={cn(
                                "overflow-hidden rounded-lg border text-left transition-colors hover:border-ops-ink/40",
                                on ? "border-ops-ink ring-1 ring-ops-ink" : "border-ops-line",
                              )}
                            >
                              <LayoutSketch id={o.id} className="block aspect-[8/5] w-full border-b border-ops-line" />
                              <span className="block truncate px-2 py-1.5 text-[12px] font-medium text-ops-ink">{o.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[12px] text-ops-muted">
                    {dirty
                      ? "Save or discard the changes above first."
                      : presetIds.length
                        ? `${presetIds.length} picked. The current site stays online until the revised one is ready.`
                        : "Pick one or more."}
                  </p>
                  <Button size="sm" variant="outline" onClick={revise} disabled={!presetIds.length || dirty || revising || saving || Boolean(blocked)}>
                    {revising && <LoaderCircle className="h-4 w-4 animate-spin" />}
                    Revise with presets
                  </Button>
                </div>
              </Group>

              <Group title="Presets" note="The site engine's niche styles (global.style.md). Colours, fonts and corners below go on top.">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {NICHES.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      title={n.tagline}
                      onClick={() => setTheme({ niche: n.id })}
                      className={cn(
                        "relative rounded-lg border p-2 text-left transition-colors hover:border-ops-ink/40",
                        theme.niche === n.id ? "border-ops-ink ring-1 ring-ops-ink" : "border-ops-line",
                      )}
                    >
                      <span className="flex h-6 overflow-hidden rounded border border-black/5" aria-hidden>
                        {(["canvas", "surface", "accent", "button", "inverse"] as const).map((r) => (
                          <span key={r} className="flex-1" style={{ background: n.summary.colors[r] }} />
                        ))}
                      </span>
                      <span className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-ops-ink">
                        <span className="truncate">{n.name}</span>
                        {defaults?.style === n.id && (
                          <span className="shrink-0 rounded bg-ops-ink/5 px-1 text-[10px] font-normal text-ops-muted">this site</span>
                        )}
                      </span>
                      <span className="block truncate text-[11px] text-ops-muted">{n.category}</span>
                      <span className="block truncate text-[11px] text-ops-muted">
                        {n.summary.fonts.heading} / {n.summary.fonts.body}
                      </span>
                    </button>
                  ))}
                </div>
              </Group>

              <Group title="Colors" onShuffle={shuffleColors}>
                <div className="grid grid-cols-2 gap-2">
                  {COLOR_ROLES.map((role) => {
                    const own = theme.colors?.[role];
                    const value = own ?? base?.colors[role] ?? "";
                    return (
                      <div key={role} className="flex items-center gap-2.5 rounded-lg border border-ops-line p-2">
                        <label className="relative h-10 w-10 shrink-0 cursor-pointer overflow-hidden rounded-md border border-black/10" style={{ background: value || "transparent" }}>
                          <input
                            type="color"
                            value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"}
                            onChange={(e) => setColor(role, e.target.value)}
                            className="absolute inset-0 cursor-pointer opacity-0"
                            aria-label={`${COLOR_LABELS[role].label} colour`}
                          />
                        </label>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[13px] font-medium text-ops-ink">{COLOR_LABELS[role].label}</span>
                            {own && (
                              <button type="button" onClick={() => setColor(role, undefined)} className="text-ops-muted hover:text-ops-ink" title="Back to the preset's or template's colour">
                                <RotateCcw className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                          <span className="block truncate text-[11px] uppercase tabular-nums text-ops-muted">
                            {value || "—"}
                            {!own && ` · ${baseLabel}`}
                          </span>
                          <span className="block truncate text-[11px] text-ops-muted">{COLOR_LABELS[role].hint}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Group>

              <Group title="Typography" onShuffle={shuffleFonts}>
                <div className="grid grid-cols-2 gap-3">
                  {(["heading", "body"] as const).map((role) => (
                    <div key={role} className="space-y-1.5">
                      <label className="text-[13px] font-medium text-ops-muted" htmlFor={`theme-font-${role}`}>
                        {role === "heading" ? "Heading" : "Body"}
                      </label>
                      <Select value={theme.fonts?.[role] ?? TEMPLATE} onValueChange={(v) => setFont(role, v === TEMPLATE ? undefined : (v as FontName))}>
                        <SelectTrigger id={`theme-font-${role}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="z-[60] max-h-80">
                          <SelectItem value={TEMPLATE}>{niche ? niche.name : "Template"}{base?.fonts[role] ? ` (${base.fonts[role]})` : ""}</SelectItem>
                          {FONT_NAMES.map((f) => (
                            <SelectItem key={f} value={f}>
                              {f}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-[12px] text-ops-muted">Labels and the menu follow the body font. Fonts load from Google Fonts.</p>
              </Group>

              <Group title="UI styling" onShuffle={shuffleRadius}>
                <div className="mb-4 flex flex-wrap gap-1.5">
                  {Object.entries(RADIUS_SETS).map(([label, set]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => edit((t) => ({ ...t, radius: { ...set } }))}
                      className={cn(
                        "rounded-md border px-2.5 py-1 text-[12px] font-medium text-ops-ink hover:border-ops-ink/40",
                        JSON.stringify(theme.radius) === JSON.stringify(set) ? "border-ops-ink bg-ops-ink text-white" : "border-ops-line",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="space-y-4">
                  {(["button", "card", "image"] as const).map((role) => {
                    const own = theme.radius?.[role];
                    const value = own ?? base?.radius[role] ?? 0;
                    const pill = value >= PILL;
                    return (
                      <div key={role}>
                        <div className="mb-1 flex items-center justify-between text-[13px]">
                          <label htmlFor={`theme-radius-${role}`} className="font-medium text-ops-muted">
                            {RADIUS_LABELS[role]}
                          </label>
                          <span className="flex items-center gap-2 tabular-nums text-ops-ink">
                            {pill ? "Pill" : `${value}px`}
                            {own === undefined ? <span className="text-ops-muted">{baseLabel}</span> : (
                              <button type="button" onClick={() => setRadius(role, undefined)} className="text-ops-muted hover:text-ops-ink" title="Back to the preset's or template's radius">
                                <RotateCcw className="h-3 w-3" />
                              </button>
                            )}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <input
                            id={`theme-radius-${role}`}
                            type="range"
                            min={0}
                            max={RADIUS_MAX}
                            value={pill ? RADIUS_MAX : Math.min(value, RADIUS_MAX)}
                            onChange={(e) => setRadius(role, Number(e.target.value))}
                            className="flex-1 accent-ops-ink"
                          />
                          {role === "button" && (
                            <button
                              type="button"
                              onClick={() => setRadius(role, pill ? 12 : PILL)}
                              className={cn("rounded-full border px-2.5 py-0.5 text-[12px]", pill ? "border-ops-ink bg-ops-ink text-white" : "border-ops-line text-ops-ink")}
                            >
                              Pill
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <RadiusSample radius={{ ...base?.radius, ...theme.radius }} accent={theme.colors?.button ?? base?.colors.button} />
              </Group>

              <Group title="Sections" note="Reorder or hide a page's sections. Instant and free; the site's HTML stays as built.">
                {layout ? (
                  <p className="text-[13px] text-ops-muted">Save the new layout first, then reorder its sections.</p>
                ) : !pageNames.length ? (
                  <p className="text-[13px] text-ops-muted">Reading the site&apos;s pages…</p>
                ) : (
                  <>
                    <div className="mb-3 flex items-center gap-2">
                      <label htmlFor="theme-layout-page" className="text-[13px] font-medium text-ops-muted">
                        Page
                      </label>
                      <Select value={page} onValueChange={showPage}>
                        <SelectTrigger id="theme-layout-page" className="h-8 flex-1">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="z-[60] max-h-80">
                          {pageNames.map((p) => (
                            <SelectItem key={p} value={p}>
                              {humanize(p)}
                              {theme.layout?.[p] ? " •" : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {theme.layout?.[page] && (
                        <Button variant="ghost" size="sm" onClick={() => setPageLayout(built, [])} title="This page's sections as built">
                          <RotateCcw className="h-3.5 w-3.5" /> Reset
                        </Button>
                      )}
                    </div>
                    <ol className="divide-y divide-ops-line overflow-hidden rounded-lg border border-ops-line">
                      {order.map((s, i) => {
                        const off = hiddenSet.has(s);
                        return (
                          <li key={s} className={cn("flex items-center gap-2 px-2.5 py-1.5", off && "bg-[#fafaf9]")}>
                            <span className="w-5 text-right text-[11px] tabular-nums text-ops-muted">{i + 1}</span>
                            <button
                              type="button"
                              onClick={() => scrollTo(s)}
                              className={cn("min-w-0 flex-1 truncate text-left text-[13px] hover:underline", off ? "text-ops-muted line-through" : "text-ops-ink")}
                              title="Show it in the preview"
                            >
                              {humanize(s)}
                            </button>
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${humanize(s)} up`}>
                              <ArrowUp className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" disabled={i === order.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${humanize(s)} down`}>
                              <ArrowDown className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => toggle(s)} aria-label={off ? `Show ${humanize(s)}` : `Hide ${humanize(s)}`} title={off ? "Show" : "Hide"}>
                              {off ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            </Button>
                          </li>
                        );
                      })}
                    </ol>
                  </>
                )}
              </Group>
            </>
          )}
        </div>

        <div className="flex min-h-0 flex-col p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[13px] text-ops-muted">Live preview{dirty ? " · not saved" : ""}</span>
            <div className="flex rounded-lg border border-ops-line bg-white p-0.5">
              {(
                [
                  ["desktop", Monitor],
                  ["mobile", Smartphone],
                ] as const
              ).map(([d, Icon]) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDevice(d)}
                  aria-label={`${d} preview`}
                  className={cn("rounded-md p-1.5", device === d ? "bg-ops-ink text-white" : "text-ops-muted hover:text-ops-ink")}
                >
                  <Icon className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>
          <div className="flex min-h-0 flex-1 justify-center overflow-hidden rounded-xl border border-ops-line bg-white">
            {data && (
              <iframe
                ref={frame}
                title={`Theme preview for ${name}`}
                srcDoc={srcDoc}
                onLoad={push}
                sandbox="allow-scripts"
                className={cn("block h-full bg-white", device === "mobile" ? "w-[390px] border-x border-ops-line" : "w-full")}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Group({ title, note, onShuffle, children }: { title: string; note?: string; onShuffle?: () => void; children: ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-medium text-ops-ink">{title}</h3>
          {note && <p className="mt-0.5 text-[12px] text-ops-muted">{note}</p>}
        </div>
        {onShuffle && (
          <Button variant="outline" size="sm" onClick={onShuffle}>
            <Shuffle className="h-3.5 w-3.5" /> Shuffle
          </Button>
        )}
      </div>
      {children}
    </section>
  );
}

/** A button, a card and an image at the chosen radii, for a feel before the preview scrolls to one. */
function RadiusSample({ radius, accent }: { radius: Partial<Record<RadiusRole, number>>; accent?: string }) {
  const r = (n?: number) => `${Math.min(n ?? 0, PILL)}px`;
  return (
    <div className="mt-5 flex items-end gap-3 rounded-lg border border-dashed border-ops-line p-3">
      <span className="px-4 py-2 text-[12px] font-medium text-white" style={{ background: accent || "#111", borderRadius: r(radius.button) }}>
        Button
      </span>
      <span className="flex h-16 w-20 items-end border border-ops-line bg-[#f4f4f2] p-1.5 text-[11px] text-ops-muted" style={{ borderRadius: r(radius.card) }}>
        Card
      </span>
      <span className="h-16 w-16 bg-gradient-to-br from-[#c9d6df] to-[#7d8f69]" style={{ borderRadius: r(radius.image) }} aria-label="Image" />
    </div>
  );
}

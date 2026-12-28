import { z } from "zod";
import nichePresets from "./nichePresets.json";

/**
 * A reviewer's theme for a generated site: colours, fonts and corner radii, set in the admin without a new
 * build. Every template styles itself through role tokens (--role-color-accent, --role-radius-card,
 * --role-font-heading, ...) declared on <body data-style="<niche>">, so a theme only overrides those tokens.
 * Anything left out keeps the template's own value.
 *
 * It lives in the site's styles.css between markers, with the theme itself as JSON in the start marker, so
 * the published file is the one source of truth and a later theme replaces the earlier one cleanly.
 */

export const COLOR_ROLES = ["accent", "button", "canvas", "surface", "text", "muted", "inverse"] as const;
export type ColorRole = (typeof COLOR_ROLES)[number];

export const COLOR_LABELS: Record<ColorRole, { label: string; hint: string }> = {
  accent: { label: "Accent", hint: "Highlights, links, markers" },
  button: { label: "Button", hint: "Primary buttons" },
  canvas: { label: "Background", hint: "Page and header" },
  surface: { label: "Surface", hint: "Cards and panels" },
  text: { label: "Text", hint: "Headings, body, borders" },
  muted: { label: "Muted", hint: "Secondary text" },
  inverse: { label: "Dark section", hint: "Footer, banners, inverted blocks" },
};

export const RADIUS_ROLES = ["button", "card", "image"] as const;
export type RadiusRole = (typeof RADIUS_ROLES)[number];

/** Google Fonts that serve every weight in `weights` (a missing weight makes the whole CSS request fail). */
export const FONTS = {
  Inter: { kind: "sans", weights: "300;400;500;600;700" },
  Geist: { kind: "sans", weights: "300;400;500;600;700" },
  "DM Sans": { kind: "sans", weights: "300;400;500;600;700" },
  Manrope: { kind: "sans", weights: "300;400;500;600;700" },
  "Plus Jakarta Sans": { kind: "sans", weights: "300;400;500;600;700" },
  Outfit: { kind: "sans", weights: "300;400;500;600;700" },
  "Space Grotesk": { kind: "sans", weights: "300;400;500;600;700" },
  Sora: { kind: "sans", weights: "300;400;500;600;700" },
  "Work Sans": { kind: "sans", weights: "300;400;500;600;700" },
  Figtree: { kind: "sans", weights: "300;400;500;600;700" },
  Poppins: { kind: "sans", weights: "300;400;500;600;700" },
  Montserrat: { kind: "sans", weights: "300;400;500;600;700" },
  Raleway: { kind: "sans", weights: "300;400;500;600;700" },
  Archivo: { kind: "sans", weights: "300;400;500;600;700" },
  "Bricolage Grotesque": { kind: "sans", weights: "300;400;500;600;700" },
  "IBM Plex Sans": { kind: "sans", weights: "300;400;500;600;700" },
  Syne: { kind: "sans", weights: "400;500;600;700" },
  Unbounded: { kind: "sans", weights: "300;400;500;600;700" },
  "Playfair Display": { kind: "serif", weights: "400;500;600;700" },
  Fraunces: { kind: "serif", weights: "300;400;500;600;700" },
  Lora: { kind: "serif", weights: "400;500;600;700" },
  "Cormorant Garamond": { kind: "serif", weights: "300;400;500;600;700" },
  "Libre Baskerville": { kind: "serif", weights: "400;700" },
  "DM Serif Display": { kind: "serif", weights: "400" },
  "Instrument Serif": { kind: "serif", weights: "400" },
  "Roboto Slab": { kind: "serif", weights: "300;400;500;600;700" },
  "Space Mono": { kind: "mono", weights: "400;700" },
} as const satisfies Record<string, { kind: "sans" | "serif" | "mono"; weights: string }>;
export type FontName = keyof typeof FONTS;
export const FONT_NAMES = Object.keys(FONTS) as FontName[];

/**
 * The site engine's niches (generator/global.style.md), each a complete look: its Role Tokens resolved to plain
 * values and the font imports they need. Built by scripts/outreach/style-presets.mjs; `summary` is what the
 * editor shows (hex colours, the font a visitor sees, radii in px).
 */
export interface NichePreset {
  id: string;
  name: string;
  category: string;
  tagline: string;
  imports: string[];
  tokens: Record<string, string>;
  summary: {
    colors: Partial<Record<ColorRole, string>>;
    fonts: { heading: string | null; body: string | null };
    radius: Partial<Record<RadiusRole, number>>;
  };
}
export const NICHES = nichePresets as NichePreset[];
const NICHE_IDS = NICHES.map((n) => n.id);
export const nicheById = (id: string | undefined) => NICHES.find((n) => n.id === id);

const hex = z.string().regex(/^#[0-9a-f]{6}$/i, "Colours are #rrggbb");
const font = z.enum(FONT_NAMES as [FontName, ...FontName[]]);
const radius = z.number().int().min(0).max(999);

/**
 * Section layout per page. Every generated page is `<section class="page" data-page="<name>">` with its sections
 * as children marked `data-section="<type>"` (generator AGENTS.md), and the site's router shows one page at a
 * time with the `hidden` attribute. So order and visibility are CSS over those hooks: the HTML stays as built.
 */
const PAGE_RE = /^[a-z0-9][a-z0-9/-]{0,79}$/;
const SECTION_RE = /^[a-z0-9][a-z0-9-]{0,59}$/;
const sectionList = z.array(z.string().regex(SECTION_RE)).max(40);
export const PageLayout = z.object({ order: sectionList.optional(), hidden: sectionList.optional() }).strict();
export type PageLayout = z.infer<typeof PageLayout>;
const layout = z
  .record(z.string().regex(PAGE_RE), PageLayout)
  .refine((pages) => Object.keys(pages).length <= 80, "Too many pages");

export const SiteTheme = z
  .object({
    /** A niche's whole look as the base; colours, fonts and radii below go on top of it. */
    niche: z.enum(NICHE_IDS as [string, ...string[]]).optional(),
    colors: z.object(Object.fromEntries(COLOR_ROLES.map((r) => [r, hex.optional()])) as Record<ColorRole, z.ZodOptional<typeof hex>>).strict().optional(),
    fonts: z.object({ heading: font.optional(), body: font.optional() }).strict().optional(),
    radius: z.object(Object.fromEntries(RADIUS_ROLES.map((r) => [r, radius.optional()])) as Record<RadiusRole, z.ZodOptional<typeof radius>>).strict().optional(),
    layout: layout.optional(),
  })
  .strict();
export type SiteTheme = z.infer<typeof SiteTheme>;

/** Shuffle: font pairs and radius sets that work together, for the per-section shuffle buttons. */
export const FONT_PAIRS: [FontName, FontName][] = [
  ["Inter", "Inter"],
  ["Geist", "Geist"],
  ["Fraunces", "DM Sans"],
  ["Plus Jakarta Sans", "Inter"],
  ["Lora", "Work Sans"],
  ["Playfair Display", "Manrope"],
  ["Outfit", "Outfit"],
  ["Space Grotesk", "Inter"],
  ["Archivo", "Archivo"],
  ["Instrument Serif", "Inter"],
  ["DM Serif Display", "Figtree"],
  ["Sora", "IBM Plex Sans"],
  ["Cormorant Garamond", "Archivo"],
];
export const RADIUS_SETS: Record<string, Record<RadiusRole, number>> = {
  Sharp: { button: 0, card: 0, image: 0 },
  Soft: { button: 6, card: 8, image: 6 },
  Rounded: { button: 12, card: 18, image: 14 },
  Pill: { button: 999, card: 24, image: 20 },
};

// ---- colour helpers ----

function rgb(color: string): [number, number, number] {
  const n = parseInt(color.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance(color: string) {
  const [r, g, b] = rgb(color).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Near-black or white, whichever reads better on `background`. */
export function onColor(background: string, dark = "#111111", light = "#ffffff") {
  const L = luminance(background);
  const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  return contrast(L, luminance(dark)) >= contrast(L, luminance(light)) ? dark : light;
}

const mix = (color: string, percent: number) => `color-mix(in srgb, ${color} ${percent}%, transparent)`;

function fontStack(name: FontName) {
  const fallback =
    FONTS[name].kind === "serif"
      ? 'ui-serif, Georgia, "Times New Roman", serif'
      : FONTS[name].kind === "mono"
        ? "ui-monospace, SFMono-Regular, Menlo, monospace"
        : 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  return `'${name}', ${fallback}`;
}

/** The role tokens a theme sets, in declaration order. Empty when the theme changes nothing. */
export function themeTokens(theme: SiteTheme): [string, string][] {
  // A Map: a colour, font or radius set by hand replaces the niche's value for the same token.
  const out = new Map<string, string>(Object.entries(nicheById(theme.niche)?.tokens ?? {}));
  const set = (name: string, value: string) => out.set(`--role-${name}`, value);
  const c = theme.colors ?? {};
  const text = c.text;
  if (c.canvas) {
    set("color-canvas", c.canvas);
    set("color-nav-surface", c.canvas);
  }
  if (c.surface) {
    set("color-surface", c.surface);
    set("color-surface-soft", c.surface);
    set("color-surface-alt", c.surface);
  }
  if (text) {
    set("color-text", text);
    set("color-heading", text);
    set("color-border", mix(text, 12));
    set("button-secondary-text", text);
  }
  if (c.muted) set("color-muted", c.muted);
  if (c.accent) {
    set("color-accent", c.accent);
    set("color-on-accent", onColor(c.accent, text && luminance(text) < 0.2 ? text : undefined));
  }
  if (c.button) {
    set("button-primary-background", c.button);
    set("button-primary-text", onColor(c.button));
    set("button-primary-border", "none");
  }
  if (c.inverse) {
    const on = onColor(c.inverse, undefined, c.canvas && luminance(c.canvas) > 0.6 ? c.canvas : undefined);
    set("color-inverse", c.inverse);
    set("color-on-inverse", on);
    set("color-announcement", c.inverse);
    set("color-on-announcement", on);
    set("color-field-on-inverse", mix(on, 10));
    set("color-divider-on-inverse", mix(on, 14));
  }
  if (c.canvas) set("button-secondary-background", c.canvas);

  const f = theme.fonts ?? {};
  if (f.heading) set("font-heading", fontStack(f.heading));
  if (f.body) for (const role of ["body", "label", "nav"]) set(`font-${role}`, fontStack(f.body));

  const r = theme.radius ?? {};
  const px = (n: number) => `${n}px`;
  if (r.button !== undefined) for (const role of ["button", "input", "badge"]) set(`radius-${role}`, px(r.button));
  if (r.card !== undefined) {
    set("radius-card", px(r.card));
    set("radius-panel", px(r.card));
    set("radius-glass", px(r.card));
    set("radius-small", px(Math.round(Math.min(r.card, 24) / 2)));
  }
  if (r.image !== undefined) set("radius-image", px(r.image));
  return [...out];
}

/** The font stylesheets a theme needs: its niche's, then Google Fonts for any font chosen by hand. */
export function fontImports(theme: SiteTheme): string[] {
  const urls = [...(nicheById(theme.niche)?.imports ?? [])];
  const names = [...new Set([theme.fonts?.heading, theme.fonts?.body].filter((n): n is FontName => Boolean(n)))];
  if (names.length) {
    const families = names.map((n) => `family=${n.replaceAll(" ", "+")}:wght@${FONTS[n].weights}`).join("&");
    urls.push(`https://fonts.googleapis.com/css2?${families}&display=swap`);
  }
  return urls;
}

// ---- styles.css ----

const START = "/* navegaid-theme:start ";
const END = "/* navegaid-theme:end */";
const FONTS_MARK = "/* navegaid-theme:fonts */";
const BLOCK_RE = /\n*\/\* navegaid-theme:start [\s\S]*?\/\* navegaid-theme:end \*\/\n?/g;
const FONTS_RE = /^\/\* navegaid-theme:fonts \*\/[^\n]*\n?/gm;

/**
 * Section order and visibility. A reordered page becomes a flex column (only while the router shows it, so
 * `hidden` still hides it) with its sections' `order` set; sections not in the list (say, one a later revision
 * added) go after them. Names are checked by SiteTheme, so they can't break out of the selector.
 */
export function layoutCss(theme: SiteTheme) {
  const rules: string[] = [];
  for (const [page, { order, hidden }] of Object.entries(theme.layout ?? {})) {
    const sel = `body[data-style] .page[data-page="${page}"]`;
    if (order?.length) {
      rules.push(`${sel}:not([hidden]) { display: flex; flex-direction: column; }`);
      rules.push(`${sel} > * { order: ${order.length}; }`);
      order.forEach((s, i) => rules.push(`${sel} > [data-section="${s}"] { order: ${i}; }`));
    }
    for (const s of hidden ?? []) rules.push(`${sel} > [data-section="${s}"] { display: none; }`);
  }
  return rules.join("\n");
}

/** The CSS a theme adds (without its font import), as used in both the published file and the live preview. */
export function themeCss(theme: SiteTheme) {
  const tokens = themeTokens(theme);
  // body[data-style] outranks the template's [data-style="<niche>"], wherever this block ends up.
  const block = tokens.length ? `body[data-style] {\n${tokens.map(([k, v]) => `  ${k}: ${v};`).join("\n")}\n}` : "";
  return [block, layoutCss(theme)].filter(Boolean).join("\n");
}

/** True when the theme changes nothing. */
export const isEmptyTheme = (theme: SiteTheme) => themeCss(theme) === "";

/** styles.css without any theme a reviewer applied: the template as the site engine wrote it. */
export function stripTheme(css: string) {
  return css.replace(FONTS_RE, "").replace(BLOCK_RE, "\n").replace(/\n+$/, "\n");
}

/** styles.css with `theme` applied in place of any earlier one; an empty theme only removes the old one. */
export function applyTheme(css: string, theme: SiteTheme) {
  const base = stripTheme(css);
  if (isEmptyTheme(theme)) return base;
  // @import has to come before every other rule, so the font imports go on the first lines.
  const head = fontImports(theme)
    .map((url) => `${FONTS_MARK}@import url('${url}');\n`)
    .join("");
  // The JSON is checked by SiteTheme (a niche id, hex colours, listed font names, numbers), so it can't close the comment.
  const block = `${START}${JSON.stringify(SiteTheme.parse(theme))} */\n${themeCss(theme)}\n${END}\n`;
  return `${head}${base.replace(/\n*$/, "\n")}\n${block}`;
}

/** The theme stored in styles.css, or null when it has none (or one this code can't read). */
export function readTheme(css: string): SiteTheme | null {
  const at = css.indexOf(START);
  if (at < 0) return null;
  const end = css.indexOf(" */", at + START.length);
  try {
    const parsed = SiteTheme.safeParse(JSON.parse(css.slice(at + START.length, end)));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

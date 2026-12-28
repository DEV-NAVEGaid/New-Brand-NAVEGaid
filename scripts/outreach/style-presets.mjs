#!/usr/bin/env node
/**
 * Builds src/lib/outreach/nichePresets.json, the theme editor's presets, from the site engine's
 * generator/global.style.md: one preset per niche, holding that niche's Role Tokens with every var() resolved
 * through its Quick Start tokens, and its fonts as the generator writes them ('Original', 'Substitute', fallback,
 * with a web-font import for the substitute).
 *
 *   npm run outreach:style-presets -- [path/to/global.style.md]
 *
 * Default path: ../generator/global.style.md (this repo checked out inside the site-engine repo). Run it again
 * after global.style.md changes, and commit the JSON.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const source = resolve(process.argv[2] ?? resolve(root, "../generator/global.style.md"));
const out = resolve(root, "src/lib/outreach/nichePresets.json");

const google = (name, weights = "300;400;500;600;700") =>
  `https://fonts.googleapis.com/css2?family=${name.replaceAll(" ", "+")}:wght@${weights}&display=swap`;

/** Substitutes the generator may name that a web page can load. Anything else falls through to the next one. */
const WEBFONTS = {
  Inter: google("Inter"),
  Geist: google("Geist"),
  "Geist Mono": google("Geist Mono"),
  Archivo: google("Archivo"),
  "Cormorant Garamond": google("Cormorant Garamond"),
  "IBM Plex Mono": google("IBM Plex Mono"),
  "Playfair Display": google("Playfair Display", "400;500;600;700"),
  "JetBrains Mono": google("JetBrains Mono"),
  "General Sans": "https://api.fontshare.com/v2/css?f[]=general-sans@300,400,500,600,700&display=swap",
};
const SYSTEM_FONTS = new Set(["Arial", "Helvetica", "Helvetica Neue", "system-ui"]);

const md = readFileSync(source, "utf8").replace(/\r\n/g, "\n");

/** `--name: value;` declarations of the first ```css block after `heading`. */
function cssBlock(section, heading) {
  const at = section.indexOf(heading);
  if (at < 0) return null;
  const block = section.slice(at).match(/```css\n([\s\S]*?)```/);
  if (!block) return null;
  const vars = {};
  for (const m of block[1].matchAll(/^\s*(--[a-z0-9-]+)\s*:\s*([^;]+);/gim)) vars[m[1]] = m[2].trim();
  return vars;
}

/** The font a page will actually show for a niche font: its first loadable substitute. */
function substitute(text) {
  const names = text
    .replace(/\([^)]*\)/g, "")
    .split(/,|\bor\b/)
    .map((s) => s.trim())
    .filter(Boolean);
  const web = names.find((n) => WEBFONTS[n]);
  if (web) return { name: web, url: WEBFONTS[web] };
  const system = names.find((n) => SYSTEM_FONTS.has(n));
  return system ? { name: system, url: null } : null;
}

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const toHex = (v) => {
  if (!v || !HEX.test(v)) return null;
  const h = v.slice(1).toLowerCase();
  return `#${h.length === 3 ? [...h].map((c) => c + c).join("") : h}`;
};
const toPx = (v) => {
  const m = /^(\d+(?:\.\d+)?)px$/.exec(v ?? "");
  return m ? Math.min(Math.round(Number(m[1])), 999) : null;
};

const sections = [...md.matchAll(/^# Niche (\d+) — (.+?) — (.+)$/gm)];
const presets = sections.map((m, i) => {
  const section = md.slice(m.index, sections[i + 1]?.index ?? md.length);
  const [, number, category, name] = m;
  const id = section.match(/\[data-style="([a-z0-9-]+)"\]/)?.[1];
  const base = cssBlock(section, "### Quick Start");
  const roles = cssBlock(section, "### Role Tokens");
  if (!id || !base || !roles) throw new Error(`Niche ${number} (${name}): scope, Quick Start or Role Tokens not found`);

  // Fonts: `#### Name · \`--font-x\`` then `- **Substitute:** ...`.
  const fonts = {};
  for (const f of section.matchAll(/^#### (.+?) — .*?· `(--font-[a-z0-9-]+)`\n(?:- .*\n)*?- \*\*Substitute:\*\* (.+)$/gm)) {
    fonts[f[2]] = { original: f[1].trim(), sub: substitute(f[3]) };
  }
  const imports = new Set();
  const stack = (varName) => {
    const declared = base[varName] ?? "";
    const fallback = declared.split(",").slice(1).join(",").trim() || "sans-serif";
    const font = fonts[varName];
    if (!font) return declared || null;
    const sub = font.sub;
    if (sub?.url) imports.add(sub.url);
    const names = [font.original, sub && sub.name !== font.original ? sub.name : null].filter(Boolean);
    return [...names.map((n) => `'${n}'`), fallback].join(", ");
  };

  const resolveValue = (value, depth = 0) =>
    depth > 8
      ? value
      : value.replace(/var\((--[a-z0-9-]+)\)/gi, (whole, ref) => {
          if (ref.startsWith("--font-") && !ref.startsWith("--font-weight")) return stack(ref) ?? whole;
          return base[ref] !== undefined ? resolveValue(base[ref], depth + 1) : whole;
        });
  const tokens = Object.fromEntries(Object.entries(roles).map(([k, v]) => [k, resolveValue(v)]));

  const shown = (role) => {
    const ref = /var\((--font-[a-z0-9-]+)\)/.exec(roles[role] ?? "")?.[1];
    const f = ref && fonts[ref];
    return f ? (f.sub && !SYSTEM_FONTS.has(f.sub.name) ? f.sub.name : f.original) : null;
  };
  const t = (role) => tokens[`--role-${role}`];
  const colors = {
    accent: toHex(t("color-accent")),
    button: toHex(t("button-primary-background")) ?? toHex(t("button-primary-text")),
    canvas: toHex(t("color-canvas")),
    surface: toHex(t("color-surface")),
    text: toHex(t("color-text")),
    muted: toHex(t("color-muted")),
    inverse: toHex(t("color-inverse")),
  };
  const tagline = section.match(/^> (?!Scope)(.+)$/m)?.[1].trim() ?? "";
  return {
    id,
    name: name.trim(),
    category: category.trim(),
    tagline: tagline.length > 160 ? `${tagline.slice(0, 157)}…` : tagline,
    imports: [...imports],
    tokens,
    summary: {
      colors: Object.fromEntries(Object.entries(colors).filter(([, v]) => v)),
      fonts: { heading: shown("--role-font-heading"), body: shown("--role-font-body") },
      radius: Object.fromEntries(
        [
          ["button", toPx(t("radius-button"))],
          ["card", toPx(t("radius-card"))],
          ["image", toPx(t("radius-image"))],
        ].filter(([, v]) => v !== null),
      ),
    },
  };
});

writeFileSync(out, `${JSON.stringify(presets, null, 2)}\n`);
console.log(`${presets.length} niche presets -> ${out}`);
for (const p of presets) console.log(`  ${p.id.padEnd(14)} ${p.name} · ${Object.keys(p.tokens).length} tokens · ${p.summary.fonts.heading} / ${p.summary.fonts.body}`);

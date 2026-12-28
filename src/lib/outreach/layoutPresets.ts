/**
 * Layout presets for Revise site: structural changes (hero, header, grids, spacing, footer) that CSS over the
 * role tokens can't make, because every generated site names its classes differently. Each is a ready
 * instruction for the site engine's revision (a Claude edit of the published files: minutes, and it costs).
 * Section order and visibility don't need this: the theme editor does them instantly (theme.ts layoutCss).
 */
export interface LayoutPreset {
  id: string; // also picks its wireframe in the theme editor (LayoutSketch)
  label: string;
  instruction: string;
}

/** One preset per area at most: they'd contradict each other (a split hero is not a minimal one). */
export const LAYOUT_PRESETS: { area: string; presets: LayoutPreset[] }[] = [
  {
    area: "Hero",
    presets: [
      {
        id: "hero-split",
        label: "Split",
        instruction:
          "Home hero: split layout, headline, text and buttons on the left half, the hero image on the right half (stacked on mobile, image first).",
      },
      {
        id: "hero-centred",
        label: "Centred on image",
        instruction:
          "Home hero: full-width background image with var(--role-overlay-image) over it, headline, text and buttons centred on top.",
      },
      {
        id: "hero-minimal",
        label: "Minimal",
        instruction: "Home hero: no image, a very large centred headline with the text and buttons below it and generous whitespace.",
      },
    ],
  },
  {
    area: "Header",
    presets: [
      {
        id: "header-centred",
        label: "Logo centred",
        instruction: "Header: logo centred on its own row, menu links centred in a row below it; search, cart and the CTA stay on the right.",
      },
      { id: "header-classic", label: "Classic", instruction: "Header: logo on the left, menu links on the right in one row, the CTA button last." },
      {
        id: "header-over",
        label: "Over the hero",
        instruction:
          "Header: transparent over the home hero (text in var(--role-color-on-inverse)), turning solid var(--role-color-nav-surface) once the page scrolls 40px.",
      },
    ],
  },
  {
    area: "Grids",
    presets: [
      { id: "grid-3", label: "3 per row", instruction: "Card and product grids: 3 per row on desktop, 2 on tablet, 1 on mobile." },
      { id: "grid-4", label: "4 per row", instruction: "Card and product grids: 4 per row on desktop, 2 on tablet and mobile." },
      { id: "grid-2", label: "2 large", instruction: "Card and product grids: 2 large cards per row on desktop and tablet, 1 on mobile, with taller images." },
    ],
  },
  {
    area: "Spacing",
    presets: [
      { id: "space-airy", label: "Airy", instruction: "Spacing: about 50% more vertical padding in every section and larger gaps between cards." },
      { id: "space-compact", label: "Compact", instruction: "Spacing: about 30% less vertical padding in every section and tighter gaps between cards." },
    ],
  },
  {
    area: "Width",
    presets: [
      {
        id: "width-narrow",
        label: "Narrow",
        instruction: "Content width: the main content container at most 1120px wide (full-bleed images and backgrounds stay full width).",
      },
      { id: "width-wide", label: "Wide", instruction: "Content width: the main content container up to 1440px wide." },
    ],
  },
  {
    area: "Footer",
    presets: [
      { id: "footer-minimal", label: "Minimal", instruction: "Footer: one compact row with the logo, a few key links and the copyright; no large wordmark or extra columns." },
      {
        id: "footer-columns",
        label: "Columns",
        instruction: "Footer: 4 columns (brand with a short line, pages, contact, opening hours) above a thin copyright bar.",
      },
    ],
  },
];

/** Added once, last, whenever a preset is in the instruction: what the revision must leave alone. */
export const LAYOUT_GUARD =
  "Change the layout only: keep every text, image, link, colour and font as it is, use only var(--role-*) for colours, radii and fonts, and keep it working at the tablet and mobile breakpoints.";

/** The instruction with `line` added (or removed if it's there), the guard kept last. */
export function toggleLayoutPreset(instruction: string, line: string) {
  const lines = instruction
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && l !== LAYOUT_GUARD);
  const next = lines.includes(line) ? lines.filter((l) => l !== line) : [...lines, line];
  const anyPreset = next.some((l) => LAYOUT_PRESETS.some((g) => g.presets.some((p) => p.instruction === l)));
  return [...next, ...(anyPreset ? [LAYOUT_GUARD] : [])].join("\n");
}

/** The revision instruction for the presets picked in the theme editor (by id), the guard last; "" for none. */
export function presetInstruction(ids: string[], note = "") {
  const lines = LAYOUT_PRESETS.flatMap((g) => g.presets.filter((p) => ids.includes(p.id)).map((p) => p.instruction));
  const own = note.trim();
  return lines.length ? [...(own ? [own] : []), ...lines, LAYOUT_GUARD].join("\n") : own;
}

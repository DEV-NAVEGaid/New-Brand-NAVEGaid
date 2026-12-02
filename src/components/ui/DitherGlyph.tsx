"use client";

import { useEffect, useRef, type ComponentType } from "react";

/**
 * Any icon, logo or procedural shape drawn as an ordered-dither dot grid (8x8 Bayer).
 *
 * Sources, one of:
 * - `icon`: a lucide-style icon; it renders hidden, its SVG markup is rasterised.
 * - `src`: a same-origin image (the platform logos).
 * - `field`: ink as a function of position and time, redrawn every frame (the hero globe).
 *
 * On first view the dots sweep in from dim. While `active` (the card is hovered or focused)
 * or the pointer is over the canvas, it twinkles, runs a scanline and swells dots under
 * the pointer, and the palette turns to the brand blue. Still otherwise: no frames are drawn.
 */

export type DitherField = (u: number, v: number, t: number, hash: number) => number;
type Tone = "light" | "dark" | "mint" | "forest";
type IconLike = ComponentType<{ strokeWidth?: number; absoluteStrokeWidth?: boolean }>;

const PALETTES: Record<Tone | `${Tone}Active`, string[]> = {
  light: ["#3a3b41", "#5b5d66", "#8c8e99", "#c6c7ce", "#fafafa"],
  dark: ["#c9cad1", "#9a9ca6", "#6b6d77", "#3d3e45", "#171719"],
  lightActive: ["#22406f", "#2d5fb8", "#3b82f6", "#93bbf9", "#eef4ff"],
  darkActive: ["#bcd3fb", "#8ab3f7", "#5f95f2", "#3a7bec", "#1d5bd6"],
  // Light greens for the product optimizer's dark teal hero.
  mint: ["#1f4a3e", "#2e6b55", "#3f9a75", "#4edea3", "#d6faea"],
  mintActive: ["#2e6b55", "#3f9a75", "#4edea3", "#8ff0c6", "#f2fff9"],
  // Teal greens for light grounds (the optimizer's feature cards).
  forest: ["#a9c9bd", "#6fa893", "#3a8468", "#1b624c", "#0b3a2e"],
  forestActive: ["#8fe6bf", "#4fd197", "#25ad76", "#137a55", "#0b4a39"],
};
const RADII = [0.22, 0.28, 0.34, 0.4, 0.46];
const LEVELS = RADII.length;
const REVEAL_MS = 1100;
const SCAN_MS = 2600;
const HOVER_RADIUS = 56;
const SUPERSAMPLE = 6;

const BAYER = (() => {
  let m = [[0]];
  for (let s = 1; s < 8; s *= 2) {
    const next: number[][] = [];
    for (let y = 0; y < s * 2; y++) {
      next[y] = [];
      for (let x = 0; x < s * 2; x++) {
        const quadrant = [0, 2, 3, 1][(y >= s ? 2 : 0) + (x >= s ? 1 : 0)];
        next[y][x] = m[y % s][x % s] * 4 + quadrant;
      }
    }
    m = next;
  }
  return Float32Array.from(m.flat(), (v) => (v + 0.5) / 64);
})();

interface Grid {
  cols: number;
  rows: number;
  ink: Float32Array;
  hash: Float32Array;
}

const hashes = new Map<number, Float32Array>();
function hashFor(n: number) {
  let h = hashes.get(n);
  if (!h) {
    h = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
      h[i] = s - Math.floor(s);
    }
    hashes.set(n, h);
  }
  return h;
}

const rasterCache = new Map<string, Promise<Grid>>();

/**
 * Averages the image's ink (opaque and dark = more ink) over each grid cell. `floor` is the ink an
 * opaque white pixel still carries: high for logos, low for illustrations with pale panels.
 * `gamma` below 1 lifts faint ink (pale lines and panels) so it still shows as dots.
 */
function rasterize(url: string, cells: number, floor = 0.35, gamma = 1): Promise<Grid> {
  const key = `${cells}|${floor}|${gamma}|${url}`;
  const cached = rasterCache.get(key);
  if (cached) return cached;
  const job = (async () => {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    const aspect = img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1;
    const cols = aspect >= 1 ? cells : Math.max(1, Math.round(cells * aspect));
    const rows = aspect >= 1 ? Math.max(1, Math.round(cells / aspect)) : cells;
    const w = cols * SUPERSAMPLE;
    const h = rows * SUPERSAMPLE;
    const off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    const ctx = off.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    const ink = new Float32Array(cols * rows);
    const area = SUPERSAMPLE * SUPERSAMPLE;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        let sum = 0;
        for (let sy = 0; sy < SUPERSAMPLE; sy++) {
          for (let sx = 0; sx < SUPERSAMPLE; sx++) {
            const p = ((y * SUPERSAMPLE + sy) * w + x * SUPERSAMPLE + sx) * 4;
            const a = data[p + 3] / 255;
            const lum = (0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]) / 255;
            sum += a * (floor + (1 - floor) * (1 - lum));
          }
        }
        ink[y * cols + x] = Math.min(1, ((sum / area) * 1.25) ** gamma);
      }
    }
    return { cols, rows, ink, hash: hashFor(cols * rows) };
  })();
  rasterCache.set(key, job);
  job.catch(() => rasterCache.delete(key));
  return job;
}

function svgToUrl(markup: string, strokeWidth: number) {
  let svg = markup
    .replace(/currentColor/g, "#000")
    .replace(/stroke-width="[^"]*"/, `stroke-width="${strokeWidth}"`);
  if (!svg.includes("xmlns=")) svg = svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
  // Rasterise larger than the 24px viewBox so the supersampling has detail to average.
  svg = svg.replace(/width="[^"]*"/, 'width="96"').replace(/height="[^"]*"/, 'height="96"');
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export default function DitherGlyph({
  icon: Icon,
  src,
  field,
  cells = 24,
  tone = "light",
  active = false,
  strokeWidth = 2.25,
  inkFloor,
  inkGamma,
  className = "",
}: {
  icon?: IconLike;
  src?: string;
  field?: DitherField;
  /** Grid columns along the longer side. */
  cells?: number;
  /** "light" = light dots for dark grounds, "dark" = dark dots for light grounds, "mint" = green dots for dark teal grounds, "forest" = teal dots for light grounds. */
  tone?: Tone;
  active?: boolean;
  strokeWidth?: number;
  /** For `src`: ink of opaque white areas (default 0.35); lower keeps pale panels sparse. */
  inkFloor?: number;
  /** For `src`: below 1 lifts faint ink so pale details still read (default 1). */
  inkGamma?: number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const iconRef = useRef<HTMLSpanElement>(null);
  const activeRef = useRef(active);
  const syncRef = useRef<() => void>(() => {});
  const fieldRef = useRef(field);

  useEffect(() => {
    fieldRef.current = field;
  });

  useEffect(() => {
    activeRef.current = active;
    syncRef.current();
  }, [active]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let grid: Grid | null = null;
    if (fieldRef.current) {
      grid = { cols: cells, rows: cells, ink: new Float32Array(cells * cells), hash: hashFor(cells * cells) };
    }
    let width = 0;
    let height = 0;
    let pitch = 0;
    let ox = 0;
    let oy = 0;
    let inView = false;
    let revealStart = -1;
    let activeSince = 0;
    let raf = 0;
    let disposed = false;
    const pointer = { x: 0, y: 0, on: false };

    const layout = () => {
      if (!grid) return;
      pitch = Math.max(0, Math.min(width / grid.cols, height / grid.rows));
      ox = (width - grid.cols * pitch) / 2;
      oy = (height - grid.rows * pitch) / 2;
    };

    const draw = (now: number) => {
      const dpr = window.devicePixelRatio || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      if (!grid || !pitch) return;
      const { cols, rows, ink, hash } = grid;
      const fn = fieldRef.current;
      const hot = activeRef.current || pointer.on;
      const palette = PALETTES[hot ? (`${tone}Active` as const) : tone];
      const paths = palette.map(() => new Path2D());
      const radii = RADII.map((r) => r * pitch);
      const revealing = revealStart >= 0 && now - revealStart < REVEAL_MS + 300;
      const elapsed = now - revealStart;
      const scan = hot ? (((now - activeSince) % SCAN_MS) / SCAN_MS) * 1.4 - 0.2 : -9;
      const twinkle = now * 0.003;
      const hoverR2 = HOVER_RADIUS * HOVER_RADIUS;

      for (let i = 0; i < cols * rows; i++) {
        const x = i % cols;
        const y = (i / cols) | 0;
        let v = fn ? fn((x + 0.5) / cols, (y + 0.5) / rows, reduced ? 0 : now, hash[i]) : ink[i];
        if (v <= 0.02 && !hot) continue;
        const px = ox + (x + 0.5) * pitch;
        const py = oy + (y + 0.5) * pitch;
        let threshold = BAYER[(y & 7) * 8 + (x & 7)];

        if (revealing) {
          const u = (x / cols) * 0.75 + (y / rows) * 0.25;
          const p = elapsed / REVEAL_MS - u * 0.8 - hash[i] * 0.15;
          if (p < 0) v *= 0.15;
          else if (p < 0.25) v += 0.5 * (1 - p / 0.25);
        }
        if (hot) {
          const d = (y / rows - scan) / 0.08;
          v += 0.28 * Math.exp(-d * d) * (v > 0.02 ? 1 : 0.4);
          threshold += 0.14 * Math.sin(twinkle + hash[i] * 6.2832);
          if (pointer.on) {
            const dx = px - pointer.x;
            const dy = py - pointer.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < hoverR2) v += 0.45 * (1 - Math.sqrt(d2) / HOVER_RADIUS);
          }
        }

        const scaled = Math.min(v, 1) * LEVELS;
        let level = Math.floor(scaled);
        if (scaled - level > threshold) level++;
        if (level <= 0) continue;
        level = Math.min(level, LEVELS) - 1;
        const r = radii[level];
        paths[level].moveTo(px + r, py);
        paths[level].arc(px, py, r, 0, Math.PI * 2);
      }

      for (let l = 0; l < LEVELS; l++) {
        ctx.fillStyle = palette[l];
        ctx.fill(paths[l]);
      }
    };

    const animating = (now: number) =>
      !reduced &&
      inView &&
      !document.hidden &&
      (!!fieldRef.current || activeRef.current || pointer.on || (revealStart >= 0 && now - revealStart < REVEAL_MS + 300));

    const tick = (now: number) => {
      draw(now);
      raf = animating(now) ? requestAnimationFrame(tick) : 0;
    };

    const sync = () => {
      if (disposed) return;
      const now = performance.now();
      if (activeRef.current && !raf) activeSince = now;
      if (animating(now)) {
        if (!raf) raf = requestAnimationFrame(tick);
      } else {
        cancelAnimationFrame(raf);
        raf = 0;
        draw(now);
      }
    };
    syncRef.current = sync;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      layout();
      sync();
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView && revealStart < 0 && grid && !reduced) revealStart = performance.now();
      sync();
    });
    io.observe(canvas);

    // Load the raster for icon/src sources; the field source needs none.
    if (!grid) {
      let url: string | null = null;
      if (src) url = src;
      else if (iconRef.current?.innerHTML) url = svgToUrl(iconRef.current.innerHTML, strokeWidth);
      if (url) {
        rasterize(url, cells, inkFloor, inkGamma)
          .then((g) => {
            if (disposed) return;
            grid = g;
            layout();
            if (inView && revealStart < 0 && !reduced) revealStart = performance.now();
            sync();
          })
          .catch(() => {});
      }
    }

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      if (!pointer.on) {
        pointer.on = true;
        activeSince = performance.now();
        sync();
      }
    };
    const onLeave = () => {
      pointer.on = false;
      sync();
    };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", sync);

    return () => {
      disposed = true;
      syncRef.current = () => {};
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [src, cells, tone, strokeWidth, inkFloor, inkGamma, Icon]);

  return (
    <span aria-hidden className={`${/\b(absolute|fixed)\b/.test(className) ? "" : "relative"} block ${className}`}>
      {Icon && (
        <span ref={iconRef} hidden>
          <Icon strokeWidth={strokeWidth} />
        </span>
      )}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </span>
  );
}

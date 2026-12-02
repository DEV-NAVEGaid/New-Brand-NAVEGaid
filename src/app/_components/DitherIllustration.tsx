"use client";

import { useEffect, useRef } from "react";
import grids from "./services-dither.json";

export type DitherName = keyof typeof grids;

/* Six blues, paper-light to ink-deep; heavier tones also get bigger dots. */
const TONES = ["#d8e5fc", "#b6cffa", "#8ab3f7", "#5f95f2", "#3a7bec", "#1d5bd6"];
const RADII = [0.27, 0.31, 0.35, 0.39, 0.43, 0.46];
const LEVELS = TONES.length;
const PAD = 24;

/** Activation: a bright front sweeps across and settles the image from dim to full. */
const REVEAL_MS = 1400;
/** Idle: a soft scanline runs top to bottom on this period. */
const SCAN_MS = 3600;
const HOVER_RADIUS = 64;

/** 8x8 Bayer thresholds in (0, 1), built by the usual recursive doubling. */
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

interface Prepared {
  cols: number;
  rows: number;
  ink: Float32Array;
  hash: Float32Array;
  /** Cells with any ink; paper cells never get a dot, so they are skipped. */
  cells: Uint32Array;
}

const prepared = new Map<DitherName, Prepared>();

function prepare(name: DitherName): Prepared {
  const cached = prepared.get(name);
  if (cached) return cached;
  const { c, r, d } = grids[name];
  const ink = new Float32Array(c * r);
  const hash = new Float32Array(c * r);
  const cells: number[] = [];
  for (let i = 0; i < c * r; i++) {
    ink[i] = parseInt(d[i], 36) / 35;
    const h = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    hash[i] = h - Math.floor(h);
    if (ink[i] > 0.02) cells.push(i);
  }
  const p = { cols: c, rows: r, ink, hash, cells: Uint32Array.from(cells) };
  prepared.set(name, p);
  return p;
}

/**
 * The rail swaps a clone for its original copy right after a slide settles. Both
 * copies share one timeline per illustration, so the handover never restarts it.
 */
const timelines = new Map<DitherName, { start: number; seen: number }>();

function timelineFor(name: DitherName, now: number) {
  const t = timelines.get(name);
  if (t && now - t.seen < 500) {
    t.seen = now;
    return t;
  }
  const fresh = { start: now, seen: now };
  timelines.set(name, fresh);
  return fresh;
}

/**
 * A service illustration drawn as a live ordered-dither dot grid. Inactive cards
 * hold a still frame; the active card plays a reveal sweep, then idles with a
 * scanline, a twinkle along tone edges, and dots that swell under the pointer.
 */
export default function DitherIllustration({ name, active }: { name: DitherName; active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const grid = prepare(name);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let pitch = 0;
    let ox = 0;
    let oy = 0;
    let inView = false;
    let raf = 0;
    const pointer = { x: 0, y: 0, on: false };

    const draw = (now: number, animate: boolean) => {
      const dpr = window.devicePixelRatio || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      if (!pitch) return;

      const { cols, rows, ink, hash, cells } = grid;
      const paths = TONES.map(() => new Path2D());
      const radii = RADII.map((r) => r * pitch);

      let elapsed = 0;
      let scan = -1;
      if (animate) {
        elapsed = now - timelineFor(name, now).start;
        if (elapsed > REVEAL_MS) scan = (((elapsed - REVEAL_MS) % SCAN_MS) / SCAN_MS) * 1.4 - 0.2;
      }
      const twinkle = now * 0.0021;
      const hoverR2 = HOVER_RADIUS * HOVER_RADIUS;

      for (let k = 0; k < cells.length; k++) {
        const i = cells[k];
        const x = i % cols;
        const y = (i / cols) | 0;
        const px = ox + (x + 0.5) * pitch;
        const py = oy + (y + 0.5) * pitch;
        let v = ink[i];
        let threshold = BAYER[(y & 7) * 8 + (x & 7)];

        if (animate) {
          if (elapsed < REVEAL_MS + 400) {
            // Local progress of the sweep at this cell: behind it dim, at it bright.
            const u = (x / cols) * 0.8 + (y / rows) * 0.2;
            const p = elapsed / REVEAL_MS - u * 0.75 - hash[i] * 0.12;
            if (p < 0) v *= 0.45;
            else if (p < 0.22) v += 0.55 * (1 - p / 0.22);
          }
          if (scan > -1) {
            const d = (y / rows - scan) / 0.07;
            v += 0.3 * Math.exp(-d * d);
          }
          threshold += 0.16 * Math.sin(twinkle + hash[i] * 6.2832);
          if (pointer.on) {
            const dx = px - pointer.x;
            const dy = py - pointer.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < hoverR2) v += 0.5 * (1 - Math.sqrt(d2) / HOVER_RADIUS);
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
        ctx.fillStyle = TONES[l];
        ctx.fill(paths[l]);
      }
    };

    const shouldRun = () => active && inView && !reduced && !document.hidden;

    const tick = (now: number) => {
      draw(now, true);
      raf = shouldRun() ? requestAnimationFrame(tick) : 0;
    };

    const sync = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (shouldRun()) raf = requestAnimationFrame(tick);
      else draw(performance.now(), false);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      pitch = Math.max(0, Math.min((width - PAD * 2) / grid.cols, (height - PAD * 2) / grid.rows));
      ox = (width - grid.cols * pitch) / 2;
      oy = (height - grid.rows * pitch) / 2;
      sync();
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    io.observe(canvas);

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.on = true;
    };
    const onLeave = () => {
      pointer.on = false;
    };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", sync);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [name, active]);

  return <canvas ref={canvasRef} aria-hidden className="absolute inset-0 h-full w-full" />;
}

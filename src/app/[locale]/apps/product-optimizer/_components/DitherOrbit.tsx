"use client";

import { useEffect, useRef } from "react";

/**
 * The optimizer hero's backdrop: the three concentric rings (r 239 / 351 / 480, centred just past
 * the right edge) drawn as an ordered-dither dot field, like the homepage scenes. Ripples roll out
 * from the centre, dots twinkle, and they swell under the pointer.
 *
 * With `orbit` (desktop landing, ≥1280px) the middle ring also carries the bright arc between the
 * three step nodes the page lays over it, and a pulse runs down it from the raw export to the clean
 * file, setting off a ripple at each node it reaches.
 */

// Dark to bright on the #0d1f1f ground; brighter tones also get bigger dots.
const TONES = ["#163a31", "#1d4a3e", "#2a6b55", "#3f9a75", "#4edea3", "#c6f6e1"];
const RADII = [0.2, 0.25, 0.3, 0.35, 0.41, 0.46];
const LEVELS = TONES.length;

const RINGS = [239, 351, 480];
const ORBIT_R = 351;
/** The orbit box the page lays the nodes in: 420px wide, right-aligned, node centres below. */
const ORBIT_BOX = 420;
const NODES: [number, number][] = [
  [205, 58],
  [75, 331],
  [205, 604],
];
const NODE_R = 38;
const PULSE_MS = 3600;
const HOVER_RADIUS = 90;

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

function smooth(e0: number, e1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

export default function DitherOrbit({
  compact = false,
  orbit = false,
  className,
}: {
  /** The shorter hero (processing / results): the rings' centre sits near the top. */
  compact?: boolean;
  /** Draw the arc and pulse for the desktop orbit nodes. */
  orbit?: boolean;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wideQuery = window.matchMedia("(min-width: 1280px)");
    let width = 0;
    let height = 0;
    let pitch = 8;
    let cols = 0;
    let rows = 0;
    let hash = new Float32Array(0);
    let cx = 0;
    let cy = 0;
    let showOrbit = false;
    let nodes: { x: number; y: number; a: number }[] = [];
    let inView = false;
    let raf = 0;
    let last = 0;
    let rect = canvas.getBoundingClientRect();
    const start = performance.now();
    const pointer = { x: 0, y: 0, on: false };

    const resize = () => {
      rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      pitch = width < 1024 ? 7 : 8;
      cols = Math.ceil(width / pitch);
      rows = Math.ceil(height / pitch);
      hash = new Float32Array(cols * rows);
      for (let i = 0; i < hash.length; i++) {
        const h = Math.sin(i * 127.1 + 311.7) * 43758.5453;
        hash[i] = h - Math.floor(h);
      }
      cx = width + 6;
      cy = compact ? 81 : 331;
      showOrbit = orbit && wideQuery.matches;
      nodes = NODES.map(([bx, by]) => {
        const x = width - ORBIT_BOX + bx;
        return { x, y: by, a: Math.atan2(by - cy, x - cx) };
      });
    };

    const draw = (now: number) => {
      const dpr = window.devicePixelRatio || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      if (!cols) return;

      const t = reduced ? 2.4 : (now - start) / 1000;
      const paths = TONES.map(() => new Path2D());
      const radii = RADII.map((r) => r * pitch);
      const twinkle = t * 2.1;
      const hoverR2 = HOVER_RADIUS * HOVER_RADIUS;
      const outer = RINGS[RINGS.length - 1] + 12;

      // The arc runs round the left side of the ring, through angle π. Angles are unwrapped to
      // (0, 2π) so it is continuous there; s runs 0 at the top node to 1 at the bottom one.
      const unwrap = (a: number) => (a < 0 ? a + Math.PI * 2 : a);
      const aTop = unwrap(nodes[0]?.a ?? 0);
      const aBottom = unwrap(nodes[2]?.a ?? 0);
      const aSpan = aTop - aBottom || 1;
      const phase = reduced ? 0.5 : ((now - start) % PULSE_MS) / PULSE_MS;
      // The head runs a little past the bottom node so its tail drains into it.
      const head = phase * 1.25;

      for (let y = 0; y < rows; y++) {
        const py = (y + 0.5) * pitch;
        const dy = py - cy;
        for (let x = 0; x < cols; x++) {
          const px = (x + 0.5) * pitch;
          const dx = px - cx;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d > outer) continue;
          const i = y * cols + x;

          // Stacked discs: each ring inward adds density, so the halves read as steps.
          let v =
            0.13 * (1 - smooth(RINGS[2] - 3, RINGS[2] + 3, d)) +
            0.11 * (1 - smooth(RINGS[1] - 3, RINGS[1] + 3, d)) +
            0.13 * (1 - smooth(RINGS[0] - 3, RINGS[0] + 3, d));
          // Brighter towards the bottom, like the Figma gradients.
          v *= 0.75 + 0.5 * (py / Math.max(height, 1));
          // Ring edges.
          for (let k = 0; k < RINGS.length; k++) {
            const e = (d - RINGS[k]) / 4.5;
            v += (k === 1 ? 0.3 : 0.22) * Math.exp(-e * e);
          }
          // Slow ripples rolling outwards.
          if (!reduced) v += 0.07 * Math.sin(d * 0.05 - t * 1.4) * (1 - d / outer);

          if (showOrbit) {
            const onRing = Math.exp(-(((d - ORBIT_R) / 5) ** 2));
            const s = (aTop - unwrap(Math.atan2(dy, dx))) / aSpan;
            if (onRing > 0.02 && s >= 0 && s <= 1) {
              // The arc between the nodes, brighter going down.
              v += onRing * (0.2 + 0.4 * s);
              // The pulse: a bright head with a tail behind it.
              const behind = head - s;
              if (behind > -0.02 && behind < 0.22)
                v += onRing * 1.1 * (behind < 0 ? 1 + behind / 0.02 : 1 - behind / 0.22);
            }
            // Ripples around the nodes as the pulse passes, and a steady halo.
            for (let n = 0; n < nodes.length; n++) {
              const node = nodes[n];
              const nd = Math.hypot(px - node.x, py - node.y);
              if (nd < NODE_R) {
                v = 0;
                break;
              }
              const local = head - n * 0.5;
              if (local >= 0 && local < 0.45 && !reduced) {
                const rr = NODE_R + local * 140;
                const e = (nd - rr) / 5;
                v += 0.5 * (1 - local / 0.45) * Math.exp(-e * e);
              }
              // Steady halo.
              const halo = (nd - NODE_R - 6) / 6;
              v += 0.22 * Math.exp(-halo * halo) * (n === 2 ? 1.4 : n === 0 ? 0.7 : 1);
            }
          }

          // Intro: the field fills in from the centre outwards.
          if (!reduced) v *= smooth(0, 1, t * 1.3 - (outer - d) / outer);

          let threshold = BAYER[(y & 7) * 8 + (x & 7)];
          if (!reduced) threshold += 0.14 * Math.sin(twinkle + hash[i] * 6.2832);
          if (pointer.on) {
            const hx = px - pointer.x;
            const hy = py - pointer.y;
            const h2 = hx * hx + hy * hy;
            if (h2 < hoverR2) v += 0.45 * (1 - Math.sqrt(h2) / HOVER_RADIUS);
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
      }

      for (let l = 0; l < LEVELS; l++) {
        ctx.fillStyle = TONES[l];
        ctx.fill(paths[l]);
      }
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      // ~30 fps is plenty for slow ripples.
      if (now - last < 32) return;
      last = now;
      draw(now);
    };

    const sync = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (inView && !reduced && !document.hidden) raf = requestAnimationFrame(loop);
      else draw(performance.now());
    };

    const ro = new ResizeObserver(() => {
      resize();
      draw(performance.now());
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    io.observe(canvas);

    // The canvas sits under the copy with pointer events off, so track the window.
    const onMove = (e: PointerEvent) => {
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.on = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= width && pointer.y <= height;
    };
    const onScroll = () => {
      rect = canvas.getBoundingClientRect();
    };
    const onWide = () => {
      resize();
      draw(performance.now());
    };
    if (!reduced) {
      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("scroll", onScroll, { passive: true });
    }
    wideQuery.addEventListener("change", onWide);
    document.addEventListener("visibilitychange", sync);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
      wideQuery.removeEventListener("change", onWide);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [compact, orbit]);

  return <canvas ref={canvasRef} aria-hidden className={className} />;
}

"use client";

import { useEffect, useRef } from "react";
import { BLUE, BLUE_DEEP, BLUE_LIGHT, BLUE_RAMP, PALE_RAMP, TEAL, WHITE, bt, hash, segDist, smooth } from "./pixelArt";

/**
 * A megaphone broadcasting into orbit, drawn as dithered pixel art on white. Same
 * language as PixelCompass on the home page: a low-res canvas scaled up with
 * `image-rendering: pixelated`, everything ordered-dithered through an 8x8 Bayer matrix, the
 * teal tones from #134e4a with blue accents.
 *
 * The megaphone points up and to the right with its mouth turned to the viewer: a pale bell, a
 * blue body and a dark handle, outlined in the deep teal, rocking gently. Three tilted orbits loop around it, passing behind and
 * in front, each with a light running along it. Sound waves leave the mouth, and four badges
 * (Google Ads, Facebook, Meta, campaign target) bob on the right among sparkles and dots.
 *
 * Purely decorative: the canvas is aria-hidden and holds no content.
 */

type Glyph = "googleAds" | "facebook" | "meta" | "campaign";

// Badges on the right, as fractions of the canvas: [x, y, glyph, blue fill].
const BADGES: [number, number, Glyph, boolean][] = [
  [0.78, 0.14, "googleAds", false],
  [0.92, 0.24, "facebook", true],
  [0.9, 0.48, "meta", false],
  [0.88, 0.72, "campaign", true],
];

// Orbits around the megaphone, sizes in megaphone lengths: semi-axes, tilt, light speed, start.
const ORBITS = [
  { ax: 0.9, ay: 0.2, rot: -0.32, speed: 0.5, off: 0 },
  { ax: 0.8, ay: 0.3, rot: -0.2, speed: -0.38, off: 2.1 },
  { ax: 0.86, ay: 0.12, rot: -0.44, speed: 0.62, off: 4.2 },
];

// Is badge-local point (x, y), in badge radii (y down), inside the glyph? One-colour marks,
// simplified to read at about 14 canvas pixels across.
function inGlyph(g: Glyph, x: number, y: number) {
  switch (g) {
    case "googleAds":
      // Two rounded bars meeting at the top, the left one stopping short of a dot.
      return (
        segDist(x, y, 0.05, -0.38, 0.38, 0.3) < 0.15 ||
        segDist(x, y, -0.07, -0.36, -0.24, -0.02) < 0.13 ||
        Math.hypot(x + 0.36, y - 0.3) < 0.17
      );
    case "facebook": {
      // A lower-case "f": stem, arched top and crossbar.
      if (x > -0.06 && x < 0.14 && y > -0.22 && y < 0.6) return true;
      if (y > -0.1 && y < 0.06 && x > -0.24 && x < 0.34) return true;
      const r = Math.hypot(x - 0.36, y + 0.22);
      if (x <= 0.36 && y <= -0.22 && r > 0.22 && r < 0.42) return true;
      return x > 0.36 && x < 0.46 && y > -0.64 && y < -0.44;
    }
    case "meta": {
      // The infinity loop: a lemniscate, stretched tall so the loops read at this size, stroked
      // by its distance estimate |f| / |grad f|.
      const a = 0.62;
      const sy = 0.5; // the plain curve is only ~0.2 tall; this doubles its height
      const Y = y * sy;
      const q = x * x + Y * Y;
      const f = q * q - a * a * (x * x - Y * Y);
      const fx = 4 * x * q - 2 * a * a * x;
      const fy = (4 * Y * q + 2 * a * a * Y) * sy;
      return Math.abs(f) / (Math.hypot(fx, fy) + 1e-6) < 0.07;
    }
    case "campaign": {
      // Target with an arrow in it.
      const r = Math.hypot(x, y);
      if (r < 0.14 || (r > 0.3 && r < 0.44)) return true;
      if (segDist(x, y, 0.06, -0.06, 0.5, -0.5) < 0.06) return true;
      // Fletching at the arrow's tail.
      return segDist(x, y, 0.5, -0.5, 0.5, -0.32) < 0.06 || segDist(x, y, 0.5, -0.5, 0.32, -0.5) < 0.06;
    }
  }
}

export default function PixelMegaphone({
  className,
  pixel = 2.5,
}: {
  className?: string;
  /** CSS pixels per canvas pixel. */
  pixel?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = 0;
    let H = 0;
    let L = 0; // megaphone length, in canvas pixels
    let mcx = 0;
    let mcy = 0;
    let image: ImageData | null = null;
    let buf: Uint32Array | null = null;
    let intro = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      W = Math.max(1, Math.round(rect.width / pixel));
      H = Math.max(1, Math.round(rect.height / pixel));
      canvas.width = W;
      canvas.height = H;
      image = ctx.createImageData(W, H);
      buf = new Uint32Array(image.data.buffer);
      L = Math.min(W * 0.44, H * 0.6);
      mcx = W * 0.46;
      mcy = H * 0.54;
    };

    // Every mark fades in through the dither pattern while the intro runs.
    const set = (x: number, y: number, c: number) => {
      if (!buf) return;
      x |= 0;
      y |= 0;
      if (x < 0 || x >= W || y < 0 || y >= H || intro < bt(x, y)) return;
      buf[y * W + x] = c;
    };
    const stipple = (x: number, y: number, cover: number, c: number) => {
      if (cover > bt(x | 0, y | 0)) set(x, y, c);
    };
    // Pick a tone from a ramp, dithering between neighbours: lum 0 is the first tone, 1 the last.
    const ramp = (tones: number[], lum: number, x: number, y: number) => {
      const i = Math.floor(lum * (tones.length - 1) + bt(x, y));
      return tones[i < 0 ? 0 : i >= tones.length ? tones.length - 1 : i];
    };

    const drawOrbits = (t: number, front: boolean) => {
      for (const o of ORBITS) {
        const ax = o.ax * L;
        const ay = o.ay * L;
        const cr = Math.cos(o.rot);
        const sr = Math.sin(o.rot);
        const head = reduce ? o.off : o.off + t * o.speed;
        const steps = Math.ceil(Math.PI * 2 * ax * 1.4);
        for (let k = 0; k < steps; k++) {
          const phi = (k / steps) * Math.PI * 2;
          // Lower half of each ellipse passes in front of the megaphone.
          if (Math.sin(phi) > 0 !== front) continue;
          const lx = Math.cos(phi) * ax;
          const ly = Math.sin(phi) * ay;
          const x = mcx + lx * cr - ly * sr;
          const y = mcy + lx * sr + ly * cr;
          const fade = smooth(0, 8, Math.min(x, W - 1 - x, y, H - 1 - y));
          // Distance behind the light, along its direction of travel.
          const tau = Math.PI * 2;
          const behind = ((((o.speed >= 0 ? head - phi : phi - head) % tau) + tau) % tau);
          if (behind < 0.9) {
            const k2 = 1 - behind / 0.9;
            stipple(x, y, (0.25 + k2) * fade, behind < 0.07 ? BLUE_DEEP : behind < 0.3 ? BLUE : BLUE_LIGHT);
          } else {
            stipple(x, y, (front ? 0.85 : 0.6) * fade, front ? TEAL[3] : TEAL[1]);
          }
        }
      }
    };

    const render = (now: number) => {
      if (!image || !buf) return;
      const t = reduce ? 2 : (now - start) / 1000;
      intro = reduce ? 1 : smooth(0, 1.2, t);
      buf.fill(0);

      // Faint chart grid, thinning out from the centre.
      for (let y = 3; y < H; y += 7)
        for (let x = 3; x < W; x += 7) {
          const d = Math.hypot((x - mcx) / W, (y - mcy) / H);
          if (hash(x, y) < 0.7 * (1 - smooth(0.15, 0.62, d))) set(x, y, TEAL[1]);
        }

      drawOrbits(t, false);

      // ---- Megaphone, in its own frame: a along the axis, b across it, both in lengths. ----
      const theta = -0.58 + (reduce ? 0 : Math.sin(t * 0.9) * 0.035);
      const cy = mcy + (reduce ? 0 : Math.sin(t * 1.1) * L * 0.015);
      const ux = Math.cos(theta);
      const uy = Math.sin(theta);
      const nx = -uy;
      const ny = ux;
      const A0 = 0.48; // mouth position
      const MA = 0.11; // mouth semi-axis along the axis (foreshortened)
      const MB = 0.4; // mouth semi-axis across
      const pad = L * 0.75;
      for (let y = Math.max(0, Math.floor(cy - pad)); y < Math.min(H, cy + pad); y++) {
        for (let x = Math.max(0, Math.floor(mcx - pad)); x < Math.min(W, mcx + pad); x++) {
          const px = x + 0.5 - mcx;
          const py = y + 0.5 - cy;
          const a = (px * ux + py * uy) / L;
          const b = (px * nx + py * ny) / L;
          const g = (hash(x, y) - 0.5) * 0.18;
          let c = 0;

          const em = ((a - A0) / MA) ** 2 + (b / MB) ** 2;
          if (em <= 1) {
            if (em > 0.9) {
              c = TEAL[4]; // outline
            } else if (em > 0.7) {
              // Rim, lit on its upper-left edge.
              c = ramp(PALE_RAMP, 0.35 + (b / MB) * 0.35 + g, x, y);
            } else {
              const es = ((a - A0 + 0.015) / 0.055) ** 2 + ((b + 0.04) / 0.16) ** 2;
              if (es <= 1) {
                // Speaker cone, glossy on its upper side.
                c = es < 0.3 && b < -0.08 ? WHITE : ramp(BLUE_RAMP, 0.3 + (b / 0.16) * 0.4 + g, x, y);
              } else {
                c = ramp([TEAL[3], TEAL[4]], 0.3 - (b / MB) * 0.5 + es * 0.02, x, y);
              }
            }
          } else if (a >= -0.14 && a < A0) {
            const hw = 0.13 + ((a + 0.14) / (A0 + 0.14)) * (MB - 0.13);
            if (Math.abs(b) <= hw) {
              const s = b / hw;
              if (Math.abs(s) > 0.93) {
                c = TEAL[4];
              } else if (a < -0.09) {
                // Blue collar where the bell meets the body.
                c = ramp(BLUE_RAMP, 0.25 + (s + 1) * 0.35 + g, x, y);
              } else {
                // Bell: lit from the upper-left, darkening to an edge line.
                const lum = 0.05 + (s + 1) * 0.28 + g;
                c = ramp(PALE_RAMP, lum, x, y);
                const glare = 1 - Math.abs(s + 0.5) / 0.12;
                if (glare > 0 && glare > bt(x, y)) c = WHITE;
              }
            }
          }
          if (!c && a >= -0.5 && a < -0.14 && Math.abs(b) <= 0.115) {
            // Body.
            const s = b / 0.115;
            c = Math.abs(s) > 0.86 ? TEAL[4] : ramp(BLUE_RAMP, 0.1 + (s + 1) * 0.42 + g, x, y);
            const glare = 1 - Math.abs(s + 0.55) / 0.14;
            if (glare > 0 && glare * 0.7 > bt(x, y)) c = BLUE_LIGHT;
          }
          if (!c && a >= -0.55 && a < -0.5 && Math.abs(b) <= 0.13) {
            // Back cap.
            c = ramp([TEAL[3], TEAL[4]], 0.2 + (b / 0.13 + 1) * 0.4, x, y);
          }
          if (!c && b > 0.1 && b < 0.42) {
            // Handle, raked back.
            const ac = -0.27 - (b - 0.1) * 0.3;
            const s = (a - ac) / 0.05;
            if (Math.abs(s) <= 1 && (b < 0.38 || Math.hypot(s, (b - 0.38) / 0.05) <= 1))
              c = ramp([TEAL[2], TEAL[3], TEAL[4]], 0.45 + s * 0.4 + g, x, y);
          }
          if (c) set(x, y, c);
        }
      }

      // Sound waves leaving the mouth.
      const mx = mcx + A0 * L * ux;
      const my = cy + A0 * L * uy;
      for (let i = 0; i < 3; i++) {
        const ph = reduce ? (i + 0.5) / 3 : (t * 0.45 + i / 3) % 1;
        const d = L * (0.16 + ph * 0.22);
        const span = MB * L * 0.75 + d * 0.3;
        const steps = Math.ceil(span * 4);
        for (let k = -steps; k <= steps; k++) {
          const f = k / steps;
          const along = d * (1 - 0.35 * f * f);
          const x = mx + ux * along + nx * f * span;
          const y = my + uy * along + ny * f * span;
          stipple(x, y, (1 - ph) * (1 - Math.abs(f) * 0.6) * 1.1, ph < 0.35 ? BLUE_LIGHT : BLUE);
        }
      }

      drawOrbits(t, true);

      // Sparkles: four-point stars that breathe.
      const sparkles: [number, number, number, number][] = [
        [0.12, 0.78, 0.075, TEAL[4]],
        [0.52, 0.92, 0.04, BLUE],
        [0.06, 0.38, 0.035, TEAL[4]],
      ];
      sparkles.forEach(([fx, fy, fs, col], i) => {
        const s = fs * L * (reduce ? 1 : 0.8 + 0.2 * Math.sin(t * 1.8 + i * 2));
        const sx = fx * W;
        const sy = fy * H;
        const r = Math.ceil(s);
        for (let dy = -r; dy <= r; dy++)
          for (let dx = -r; dx <= r; dx++) {
            const ax = Math.abs(dx) / s;
            const ay = Math.abs(dy) / s;
            // Concave star: |x|^0.5 + |y|^0.5 <= 1.
            if (Math.sqrt(ax) + Math.sqrt(ay) <= 1) set(sx + dx, sy + dy, col);
          }
      });

      // Dots.
      const dots: [number, number, number, number][] = [
        [0.12, 0.14, 0.05, TEAL[4]],
        [0.25, 0.24, 0.025, BLUE],
        [0.66, 0.88, 0.022, BLUE],
      ];
      for (const [fx, fy, fr, col] of dots) {
        const r = Math.max(1.5, fr * L);
        const ox = fx * W;
        const oy = fy * H;
        for (let dy = -Math.ceil(r); dy <= r; dy++)
          for (let dx = -Math.ceil(r); dx <= r; dx++) if (Math.hypot(dx, dy) <= r) set(ox + dx, oy + dy, col);
      }

      // Badges, bobbing out of step.
      const rb = Math.max(7, Math.round(L * 0.125));
      BADGES.forEach(([fx, fy, glyph, blue], i) => {
        const bx = Math.round(fx * W);
        const by = Math.round(fy * H + (reduce ? 0 : Math.sin(t * 1.3 + i * 1.7) * 1.2));
        for (let dy = -rb - 3; dy <= rb + 3; dy++)
          for (let dx = -rb - 3; dx <= rb + 3; dx++) {
            const r = Math.hypot(dx, dy);
            const x = bx + dx;
            const y = by + dy;
            if (r > rb) {
              // Soft stippled halo.
              if (r < rb + 3) stipple(x, y, (1 - (r - rb) / 3) * 0.5, TEAL[1]);
              continue;
            }
            const lit = (dx + dy) / rb; // -1.4 upper-left .. 1.4 lower-right
            if (inGlyph(glyph, dx / rb, dy / rb)) {
              set(x, y, WHITE);
            } else if (r > rb - 1) {
              set(x, y, blue ? BLUE_DEEP : TEAL[4]);
            } else {
              set(x, y, blue ? ramp(BLUE_RAMP, 0.35 + lit * 0.3, x, y) : ramp([TEAL[3], TEAL[4]], 0.55 + lit * 0.3, x, y));
            }
          }
      });

      ctx.putImageData(image, 0, 0);
    };

    const start = performance.now();
    resize();
    const ro = new ResizeObserver(() => {
      resize();
      render(performance.now());
    });
    ro.observe(canvas);

    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 32) return; // ~30 fps
      last = now;
      render(now);
    };
    const io = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(raf);
      if (entry.isIntersecting && !reduce) raf = requestAnimationFrame(loop);
    });
    io.observe(canvas);
    if (reduce) render(performance.now());

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [pixel]);

  return (
    <div className={className} aria-hidden="true">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full [image-rendering:pixelated]" />
    </div>
  );
}

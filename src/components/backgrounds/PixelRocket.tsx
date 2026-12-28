"use client";

import { useEffect, useRef } from "react";
import { BLUE, BLUE_DEEP, BLUE_LIGHT, BLUE_RAMP, TEAL, WHITE, bt, hash, segDist, smooth } from "./pixelArt";

/**
 * A rocket launching into orbit, drawn as dithered pixel art on white: the pricing page's
 * companion to PixelMegaphone, in the same palette and dither.
 *
 * The rocket is a sleek, rounded hull in glossy deep teal with a specular streak, a large
 * porthole ringed in pulsing blue, curved fins flaring out at the base around a centre fin, and
 * a soft white-and-blue flame.
 *
 * On first view it rises in from below and settles into a hover, standing upright and filling
 * most of the frame. Its flame flickers, smoke pours down from the nozzle and billows out
 * sideways at the bottom like a launch plume, speed lines and far stars stream past, and two
 * tilted orbits carry a running light around it. Four badges for the platforms on the page
 * (Shopify, WordPress, Wix, custom code) bob around the scene among sparkles.
 *
 * Purely decorative: the canvas is aria-hidden and holds no content.
 */

type Glyph = "shopify" | "wordpress" | "wix" | "code";

// Badges as fractions of the canvas: [x, y, glyph, blue fill]. Two on each side, clear of the
// rocket (the middle third) and of the plume along the bottom.
const BADGES: [number, number, Glyph, boolean][] = [
  [0.15, 0.22, "shopify", true],
  [0.86, 0.3, "wordpress", false],
  [0.84, 0.6, "wix", true],
  [0.14, 0.56, "code", false],
];

// Orbits around the rocket, in scene lengths: semi-axes, tilt, light speed, start.
const ORBITS = [
  { ax: 0.92, ay: 0.2, rot: -0.18, speed: 0.55, off: 0.6 },
  { ax: 0.8, ay: 0.28, rot: -0.08, speed: -0.4, off: 3.4 },
];

// "Wix" set in a 5-row bitmap: one canvas pixel per cell reads cleanly at badge size.
const WIX = ["X...X.X....", "X...X......", "X.X.X.X.X.X", "X.X.X.X..X.", ".X.X..X.X.X"];
// The "S" cut out of the Shopify bag.
const S_MARK = ["XXX", "X..", "XXX", "..X", "XXX"];

// Is the badge pixel (dx, dy) inside the glyph? x, y are the same point in badge radii (y down).
function inGlyph(g: Glyph, dx: number, dy: number, rb: number) {
  const x = dx / rb;
  const y = dy / rb;
  switch (g) {
    case "shopify": {
      // Shopping bag with an "S" cut out of it, under a small looped handle.
      if (y > -0.2 && y < 0.58 && Math.abs(x) <= 0.4 + (y + 0.2) * 0.08) {
        const col = dx + 1;
        const row = dy - Math.round(rb * 0.19) + 2;
        return !(row >= 0 && row < 5 && col >= 0 && col < 3 && S_MARK[row][col] === "X");
      }
      const r = Math.hypot(x, y + 0.2);
      return y < -0.2 && r > 0.13 && r < 0.25;
    }
    case "wordpress": {
      // A "W" inside a ring.
      const r = Math.hypot(x, y);
      if (r > 0.52 && r < 0.66) return true;
      const pts: [number, number][] = [
        [-0.32, -0.2],
        [-0.15, 0.3],
        [0, -0.06],
        [0.15, 0.3],
        [0.32, -0.2],
      ];
      for (let i = 0; i < pts.length - 1; i++)
        if (segDist(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) < 0.075) return true;
      return false;
    }
    case "wix": {
      const col = dx + (WIX[0].length >> 1);
      const row = dy + (WIX.length >> 1);
      return row >= 0 && row < WIX.length && col >= 0 && col < WIX[0].length && WIX[row][col] === "X";
    }
    case "code":
      // "</>".
      return (
        segDist(x, y, -0.22, -0.3, -0.52, 0) < 0.075 ||
        segDist(x, y, -0.52, 0, -0.22, 0.3) < 0.075 ||
        segDist(x, y, 0.22, -0.3, 0.52, 0) < 0.075 ||
        segDist(x, y, 0.52, 0, 0.22, 0.3) < 0.075 ||
        segDist(x, y, 0.1, -0.4, -0.1, 0.4) < 0.065
      );
  }
}

// Far stars streaming past: [x, y, size] as fractions; they drift along the trail and wrap.
const STARS: [number, number, number][] = Array.from({ length: 14 }, (_, i) => [
  hash(i, 1),
  hash(i, 2),
  hash(i, 3) < 0.25 ? 2 : 1,
]);

export default function PixelRocket({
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
    let L = 0; // scene length, in canvas pixels
    let S = 0; // the rocket's half-length unit, in canvas pixels
    let ccx = 0; // where the rocket hovers
    let ccy = 0;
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
      // Upright and large: nose near the top, nozzle about two-thirds of the way down, leaving the
      // bottom third for the flame and the plume.
      S = Math.min(H * 0.27, W * 0.3);
      ccx = W * 0.5;
      ccy = H * 0.07 + S;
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
        const tau = Math.PI * 2;
        for (let k = 0; k < steps; k++) {
          const phi = (k / steps) * tau;
          if (Math.sin(phi) > 0 !== front) continue;
          const lx = Math.cos(phi) * ax;
          const ly = Math.sin(phi) * ay;
          const x = ccx + lx * cr - ly * sr;
          const y = ccy + lx * sr + ly * cr;
          const fade = smooth(0, 8, Math.min(x, W - 1 - x, y, H - 1 - y));
          const behind = (((o.speed >= 0 ? head - phi : phi - head) % tau) + tau) % tau;
          if (behind < 0.9) {
            const k2 = 1 - behind / 0.9;
            stipple(x, y, (0.25 + k2) * fade, behind < 0.07 ? BLUE_DEEP : behind < 0.3 ? BLUE : BLUE_LIGHT);
          } else {
            stipple(x, y, (front ? 0.8 : 0.55) * fade, front ? TEAL[3] : TEAL[1]);
          }
        }
      }
    };

    // A smoke puff lit from the upper left, stippled away towards its rim.
    const puff = (px: number, py: number, r: number, k: number) => {
      const R = Math.ceil(r);
      for (let dy = -R; dy <= R; dy++)
        for (let dx = -R; dx <= R; dx++) {
          const q = Math.hypot(dx, dy) / r;
          if (q > 1) continue;
          const lit = (dx + dy) / r;
          // On white the lit side is the palest teal; the rim on the shadow side carries the outline.
          const c = lit < -0.3 ? TEAL[0] : lit < 0.45 ? (q > 0.85 ? TEAL[1] : TEAL[0]) : q > 0.75 ? TEAL[2] : TEAL[1];
          stipple(px + dx, py + dy, (1.15 - q * q) * k * 1.6, c);
        }
    };

    const start = performance.now();

    const render = (now: number) => {
      if (!image || !buf) return;
      const t = reduce ? 3 : (now - start) / 1000;
      intro = reduce ? 1 : smooth(0, 1, t);
      // Lift-off: the rocket climbs in from the lower left and eases into its hover.
      const climb = reduce ? 1 : 1 - Math.pow(1 - Math.min(1, t / 1.8), 3);
      buf.fill(0);

      const ang = -Math.PI / 2 + (reduce ? 0 : Math.sin(t * 1.3) * 0.02);
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      const px = -dy; // across the rocket, towards its lower right
      const py = dx;
      const bob = reduce ? 0 : Math.sin(t * 1.7) * S * 0.03;
      const surge = reduce ? 0 : Math.sin(t * 1.1) * S * 0.04;
      const back = (1 - climb) * H * 0.9;
      const rx = ccx + px * bob + dx * (surge - back);
      const ry = ccy + py * bob + dy * (surge - back);

      // Faint chart grid, thinning out from the centre.
      for (let y = 3; y < H; y += 7)
        for (let x = 3; x < W; x += 7) {
          const d = Math.hypot((x - ccx) / W, (y - ccy) / H);
          if (hash(x, y) < 0.7 * (1 - smooth(0.15, 0.62, d))) set(x, y, TEAL[1]);
        }

      // Far stars streaming past along the trail.
      const span = W + H;
      for (const [fx, fy, size] of STARS) {
        const travel = reduce ? 0 : ((t * (size === 2 ? 0.09 : 0.05) * L + fx * span) % span) - fx * span;
        let sx = (fx * W - dx * travel) % W;
        let sy = (fy * H - dy * travel) % H;
        if (sx < 0) sx += W;
        if (sy < 0) sy += H;
        if (size === 2) {
          set(sx, sy, TEAL[2]);
          set(sx - 1, sy, TEAL[1]);
          set(sx + 1, sy, TEAL[1]);
          set(sx, sy - 1, TEAL[1]);
          set(sx, sy + 1, TEAL[1]);
        } else set(sx, sy, TEAL[2]);
      }

      drawOrbits(t, false);

      // Smoke: puffs pour down from the nozzle, swell, and near the bottom roll out to either
      // side like a launch plume. Far ones first, each puff keeping its own side.
      const nx = rx - dx * S;
      const ny = ry - dy * S;
      const PUFFS = 22;
      // Room between where the smoke starts and the bottom edge, so the plume rolls out on screen.
      const drop = Math.max(S * 0.3, H * 0.95 - (ny + S * 0.6)) * (0.3 + 0.7 * climb);
      const puffs = Array.from({ length: PUFFS }, (_, i) => ({
        i,
        p: reduce ? (i + 0.5) / PUFFS : (t * 0.45 + i / PUFFS) % 1,
      }));
      puffs.sort((a, b) => b.p - a.p);
      for (const { i, p } of puffs) {
        const side = i % 2 ? 1 : -1;
        const fall = Math.min(p / 0.55, 1);
        const roll = smooth(0.4, 1, p);
        const sway = Math.sin(i * 2.3 + t * 0.9) * p * S * 0.12;
        const x = nx + side * roll * W * 0.36 + sway;
        const y = ny + S * 0.6 + fall * drop - roll * S * 0.12;
        const r = S * 0.1 + p * S * 0.32;
        const k = Math.pow(1 - p, 0.7) * smooth(0, 0.05, p);
        puff(x, y, r, k);
      }

      // ---- Rocket, in its own frame: u along the axis (nose at 1.1), v across, both in S. ----
      // A rounded, bulbous hull in glossy deep teal with a specular streak, a big porthole ringed
      // in glowing blue, curved fins flaring out at the base, a centre fin, and a soft flame.
      const flameLen = reduce ? 0.95 : 0.88 + Math.sin(t * 23) * 0.1 + hash(Math.floor(t * 20), 7) * 0.2;
      const glow = reduce ? 0.6 : 0.5 + 0.5 * Math.sin(t * 2.4); // porthole ring pulse
      // Hull half-width: an ellipse arc, rounder towards the nose, cut off at the tail.
      const hull = (u: number) =>
        u < -0.85 || u > 1.1 ? -1 : u >= -0.05 ? 0.36 * Math.sqrt(1 - ((u + 0.05) / 1.15) ** 2) : 0.36 * Math.sqrt(1 - ((u + 0.05) / 1.3) ** 2);
      const reach = Math.ceil(S * (1.1 + flameLen) + 2);
      for (let y = Math.max(0, Math.floor(ry - reach)); y < Math.min(H, ry + reach); y++) {
        for (let x = Math.max(0, Math.floor(rx - reach)); x < Math.min(W, rx + reach); x++) {
          const ox = x + 0.5 - rx;
          const oy = y + 0.5 - ry;
          const u = (ox * dx + oy * dy) / S;
          const v = (ox * px + oy * py) / S;
          const av = Math.abs(v);
          const g = (hash(x, y) - 0.5) * 0.15;
          let c = 0;

          const hw = hull(u);
          if (hw > 0 && av <= hw) {
            const s = v / hw;
            const pr = Math.hypot(u - 0.22, v);
            if (u < -0.35 && av < 0.05) {
              // Centre fin, edge-on, catching a line of light on its left.
              c = v < -0.02 ? TEAL[2] : TEAL[4];
            } else if (pr < 0.21) {
              // Porthole: glowing ring, dark bezel, glass lit from within.
              if (pr > 0.165) c = ramp(BLUE_RAMP, 0.7 - glow * 0.6 + (pr - 0.165) * 6, x, y);
              else if (pr > 0.135) c = TEAL[4];
              else c = pr < 0.05 ? WHITE : ramp([WHITE, BLUE_LIGHT, BLUE, BLUE_DEEP], 0.1 + pr * 5 + (v > 0 ? 0.2 : 0), x, y);
              if (pr < 0.12 && u - 0.22 > 0.03 && v < -0.03 && pr > 0.07) c = WHITE; // glint
            } else if (Math.abs(u - 0.66) < 0.016 || Math.abs(u + 0.62) < 0.016) {
              c = s < -0.2 ? TEAL[2] : TEAL[3]; // seams near the nose and the tail
            } else {
              // Glossy deep teal: dark across the middle, a bright streak on the left, a rim light
              // on the right, and the nose catching the light.
              c = ramp([TEAL[2], TEAL[3], TEAL[4]], 0.72 + s * 0.3 + g * 0.3 - Math.max(0, u - 0.75) * 1.2, x, y);
              const streak = 1 - Math.abs(s + 0.55) / 0.13;
              if (streak > 0 && streak * 1.1 > bt(x, y)) c = streak > 0.55 ? WHITE : TEAL[0];
              const rim = 1 - Math.abs(s - 0.82) / 0.08;
              if (rim > 0 && rim * 0.8 > bt(x, y)) c = TEAL[1];
            }
          }

          // Side fins: a leading edge curving out from the hull to the tip, trailing edge
          // tucking back up into the tail.
          if (!c && u > -1 && u < -0.05 && av > 0.15) {
            const outer = 0.33 + 0.31 * Math.pow((-0.05 - u) / 0.9, 0.75);
            const tail = -0.97 + ((0.64 - Math.min(av, 0.64)) / 0.4) * 0.3;
            if (av <= outer && u >= tail && av > hw) {
              const edge = outer - av;
              c =
                edge < 0.035
                  ? TEAL[2]
                  : u - tail < 0.03
                    ? TEAL[4]
                    : ramp([TEAL[2], TEAL[3], TEAL[4]], 0.6 + (v > 0 ? 0.35 : 0) + g * 0.3 + (edge < 0.08 ? -0.3 : 0), x, y);
            }
          }

          // Centre fin's foot below the hull.
          if (!c && u >= -1 && u < -0.85 && av < 0.05) c = v < -0.02 ? TEAL[2] : TEAL[4];

          // Nozzle, its lip glowing.
          if (!c && u >= -1 && u < -0.85 && av <= 0.15) {
            c = u < -0.965 ? BLUE_LIGHT : av > 0.12 ? TEAL[4] : ramp([TEAL[2], TEAL[3], TEAL[4]], 0.3 + (v / 0.15 + 1) * 0.3, x, y);
          }

          // Flame: white core, blue skin, a soft glow around it.
          if (!c && u < -1 && u > -1 - flameLen) {
            const f = (-1 - u) / flameLen;
            const w = 0.14 * (1 - f * 0.55) + (reduce ? 0 : Math.sin(u * 30 + t * 40) * 0.01);
            const jitter = (hash(x, y + Math.floor(t * 30)) - 0.5) * 0.3;
            if (av <= w) {
              const core = av / w;
              if (1.35 - f > bt(x, y) + jitter) c = core < 0.4 && f < 0.6 ? WHITE : core < 0.75 ? BLUE_LIGHT : f < 0.5 ? BLUE : BLUE_LIGHT;
            } else if (av <= w * 1.9 && (1 - f) * 0.55 * (1 - (av - w) / (w * 0.9)) > bt(x, y)) {
              c = BLUE_LIGHT;
            }
          }
          if (c) set(x, y, c);
        }
      }

      drawOrbits(t, true);

      // Speed lines streaming past on either side.
      if (!reduce && climb > 0.6)
        for (let i = 0; i < 6; i++) {
          const ph = (t * 0.9 + i / 6 + hash(i, 9) * 0.3) % 1;
          const off = (i % 2 ? 1 : -1) * S * (0.8 + hash(i, 4) * 0.5);
          const along = S * (1.2 - ph * 2.6);
          const len = S * 0.35;
          for (let s = 0; s < len; s += 0.7) {
            const x = rx + px * off + dx * (along - s);
            const y = ry + py * off + dy * (along - s);
            stipple(x, y, (1 - ph) * (1 - s / len) * 1.2, TEAL[2]);
          }
        }

      // Sparkles that breathe.
      const sparkles: [number, number, number, number][] = [
        [0.07, 0.4, 0.075, TEAL[4]],
        [0.28, 0.08, 0.045, BLUE],
        [0.94, 0.14, 0.05, TEAL[4]],
      ];
      sparkles.forEach(([fx, fy, fs, col], i) => {
        const s = fs * L * (reduce ? 1 : 0.75 + 0.25 * Math.sin(t * 1.8 + i * 2));
        const sx = fx * W;
        const sy = fy * H;
        const r = Math.ceil(s);
        for (let yy = -r; yy <= r; yy++)
          for (let xx = -r; xx <= r; xx++)
            if (Math.sqrt(Math.abs(xx) / s) + Math.sqrt(Math.abs(yy) / s) <= 1) set(sx + xx, sy + yy, col);
      });

      // Badges, bobbing out of step.
      const rb = Math.max(7, Math.round(L * 0.125));
      BADGES.forEach(([fx, fy, glyph, blue], i) => {
        const bx = Math.round(fx * W);
        const by = Math.round(fy * H + (reduce ? 0 : Math.sin(t * 1.3 + i * 1.7) * 1.2));
        for (let yy = -rb - 3; yy <= rb + 3; yy++)
          for (let xx = -rb - 3; xx <= rb + 3; xx++) {
            const r = Math.hypot(xx, yy);
            const x = bx + xx;
            const y = by + yy;
            if (r > rb) {
              if (r < rb + 3) stipple(x, y, (1 - (r - rb) / 3) * 0.5, TEAL[1]);
              continue;
            }
            const lit = (xx + yy) / rb;
            if (inGlyph(glyph, xx, yy, rb)) set(x, y, WHITE);
            else if (r > rb - 1) set(x, y, blue ? BLUE_DEEP : TEAL[4]);
            else set(x, y, blue ? ramp(BLUE_RAMP, 0.35 + lit * 0.3, x, y) : ramp([TEAL[3], TEAL[4]], 0.55 + lit * 0.3, x, y));
          }
      });

      ctx.putImageData(image, 0, 0);
    };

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

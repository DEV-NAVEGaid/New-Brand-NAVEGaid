"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { activeMarker } from "./markerTimeline";

/**
 * A lighthouse on a rock above a moving sea, drawn as dithered pixel art on a low-res canvas
 * and scaled up with `image-rendering: pixelated`.
 *
 * The sea is a perspective wave field: each row below the horizon is a slice of water further
 * or nearer the viewer, shaded by the slope facing the camera and quantised through a 4x4
 * Bayer matrix into five teal tones (all from #134e4a). Distant rows thin out into scattered
 * dots. The lighthouse beam sweeps round in blue, lighting the crests it passes over, and the
 * lamp leaves a shimmering blue reflection on the water. Two buoys bob on the swell.
 *
 * `labels` are pinned to anchors: 0 and 1 are the buoys, 2 is the lamp.
 */

/** `side: "left"` runs the stem sideways, for an anchor too close to the header to stack above. */
// "down" is accepted for type parity with CompassLabel; this scene draws it like "up".
export type SeaLabel = { anchor: 0 | 1 | 2; lift: number; side?: "up" | "left" | "down"; content: ReactNode };

const pack = (r: number, g: number, b: number) => (255 << 24) | (b << 16) | (g << 8) | r;

// Five tones from #134e4a: pale wash, light, mid, base, deep.
const TEAL = [pack(214, 232, 229), pack(150, 193, 188), pack(72, 131, 125), pack(19, 78, 74), pack(9, 45, 43)];
const BLUE = pack(59, 130, 246);
const BLUE_LIGHT = pack(147, 197, 253);
const BLUE_DEEP = pack(29, 78, 216);

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

// Buoys as (fraction of width, depth below the horizon from 0 far to 1 near).
const BUOYS = [
  [0.2, 0.5],
  [0.45, 0.26],
] as const;

function smooth(e0: number, e1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export default function PixelSea({
  labels = [],
  className,
  onActive,
  pixel = 2.5,
}: {
  labels?: SeaLabel[];
  className?: string;
  /** Called with the anchor whose label should be highlighted, as the lamp turns. */
  onActive?: (anchor: SeaLabel["anchor"]) => void;
  /** CSS pixels per canvas pixel. */
  pixel?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef<(HTMLDivElement | null)[]>([]);
  // Read through a ref so new label content (e.g. a highlight) does not restart the scene.
  const labelsRef = useRef(labels);
  const onActiveRef = useRef(onActive);
  useEffect(() => {
    labelsRef.current = labels;
    onActiveRef.current = onActive;
  });
  const labelCount = labels.length;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = 0;
    let H = 0;
    let scale = pixel;
    let wide = true;
    let image: ImageData | null = null;
    let buf: Uint32Array | null = null;
    let horizon = 0;
    let lx = 0; // lighthouse centre
    let base = 0; // where the tower meets the rock
    let T = 0; // tower height
    let seaH = 0; // depth of the sea band below the horizon

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      scale = rect.width < 640 ? pixel * 0.8 : pixel;
      W = Math.max(1, Math.round(rect.width / scale));
      H = Math.max(1, Math.round(rect.height / scale));
      canvas.width = W;
      canvas.height = H;
      image = ctx.createImageData(W, H);
      buf = new Uint32Array(image.data.buffer);
      wide = W > H;
      // The sea is a band, not the whole lower half: the copy sits below it.
      seaH = Math.round(H * (wide ? 0.22 : 0.16));
      T = Math.round(wide ? Math.min(H * 0.48, W * 0.22) : Math.min(H * 0.2, W * 0.5));
      // The lighthouse stands bottom-right on the nearest water, its rock running off the edge.
      const sink = wide ? 0.88 : 0.7;
      // Keep the lantern clear of the header (~110 CSS px).
      horizon = Math.round(Math.max(H * (wide ? 0.3 : 0.24), 110 / scale + T - seaH * sink));
      lx = Math.round(W * (wide ? 0.9 : 0.8));
      base = Math.round(horizon + seaH * sink);
    };

    let mouse = 0;
    let mouseTarget = 0;
    const start = performance.now();
    let active: SeaLabel["anchor"] | undefined;

    const dither = (lum: number, x: number, y: number) => {
      const q = Math.floor(lum * 4 + BAYER[(x & 3) + ((y & 3) << 2)]);
      return q < 0 ? 0 : q > 4 ? 4 : q;
    };

    const grain = (lum: number, x: number, y: number) => dither(lum + (hash(x, y) - 0.5) * 0.35, x, y);
    const LANTERN = [pack(219, 234, 254), BLUE_LIGHT, BLUE];

    const seaHeight = (wx: number, wz: number, t: number) =>
      0.5 * Math.sin(wx * 1.3 + wz * 0.8 + t * 0.9) +
      0.32 * Math.sin(-wx * 0.7 + wz * 1.9 - t * 1.25) +
      0.18 * Math.sin(wx * 3.1 + wz * 2.7 + t * 1.7);

    const render = (now: number) => {
      if (!image || !buf) return;
      const t = reduce ? 4 : (now - start) / 1000;
      const intro = reduce ? 1 : smooth(0, 1.6, t);
      mouse += (mouseTarget - mouse) * 0.05;
      buf.fill(0);

      const lampY = base - T;

      // Beam: a rotating lamp seen from the side, so it swings left and right and is
      // brightest as it turns towards the viewer.
      const phi = reduce ? 2.4 : t * 0.55 + 2;
      // The lamp's label is active while it faces the viewer, then each buoy's in turn.
      const reached = activeMarker((phi / (Math.PI * 2)) % 1, [0.5, 0.75, 0]) as SeaLabel["anchor"];
      if (reached !== active) {
        active = reached;
        onActiveRef.current?.(reached);
      }
      const bxr = Math.cos(phi);
      const byr = Math.sin(phi) * 0.16;
      const bl = Math.hypot(bxr, byr);
      const bdx = bxr / bl;
      const bdy = byr / bl;
      const facing = 0.5 + 0.5 * Math.sin(phi);
      const beamLen = W * (0.22 + 0.5 * Math.abs(Math.cos(phi)));
      const spread = 0.035 + 0.05 * (1 - Math.abs(Math.cos(phi)));
      const beamPower = (0.45 + 0.55 * facing) * intro;
      const beam = (x: number, y: number) => {
        const px = x - lx;
        const py = y - lampY;
        const along = px * bdx + py * bdy;
        if (along <= 0 || along > beamLen) return 0;
        const perp = Math.abs(-px * bdy + py * bdx);
        const half = 1 + along * spread;
        if (perp > half) return 0;
        return (1 - along / beamLen) ** 1.1 * (1 - perp / half) * beamPower;
      };

      // Sea.
      for (let y = horizon + 1; y < Math.min(H, horizon + seaH); y++) {
        const d = (y - horizon) / seaH;
        const z = 1 / (d * 0.55 + 0.08);
        const wz = z * 3.2;
        // Thin at the horizon, densest mid-band, dissolving again at the near edge.
        const cov = (0.18 + 0.82 * d ** 0.6) * (1 - smooth(0.35, 1, d)) * intro;
        const row = y * W;
        for (let x = 0; x < W; x++) {
          const th = BAYER[(x & 3) + ((y & 3) << 2)];
          if (cov < th) continue;
          const wx = ((x - W / 2) / W) * z * 7 + mouse * 0.4;
          const h = seaHeight(wx, wz, t);
          const slope = seaHeight(wx, wz + 0.15, t) - h;
          let lum = 0.12 + slope * 1.4 + (h > 0.62 ? 0.55 : 0) + d * 0.25;
          if (h < -0.55) lum -= 0.2;
          const q = dither(lum, x, y);
          if (q === 0) continue;
          // Lamp reflection: a shimmering blue column straight below the light.
          const refl = Math.abs(x - lx) < 1.5 + d * 9 && h > 0.15 && hash(x, Math.floor(y + t * 6)) < 0.55 * facing;
          const lit = beam(x, y);
          if (refl || (lit > 0.08 && q >= 2 && lit * 1.6 > th)) {
            buf[row + x] = q >= 3 ? BLUE_DEEP : BLUE;
          } else {
            buf[row + x] = TEAL[q];
          }
        }
      }

      // Faint horizon line.
      for (let x = 0; x < W; x++) {
        if (BAYER[(x & 3) + ((horizon & 3) << 2)] < 0.45 * intro) buf[horizon * W + x] = TEAL[1];
      }

      // Beam through the air, over the empty sky.
      const reach = Math.ceil(beamLen + 4);
      for (let y = Math.max(0, lampY - reach); y < Math.min(horizon, lampY + reach); y++) {
        for (let x = Math.max(0, lx - reach); x < Math.min(W, lx + reach); x++) {
          const a = beam(x, y);
          if (a <= 0) continue;
          if (a * 0.85 > BAYER[(x & 3) + ((y & 3) << 2)]) buf[y * W + x] = a > 0.55 ? BLUE : BLUE_LIGHT;
        }
      }

      // Buoys, bobbing with the swell; their tops anchor two labels.
      const px = buf; // narrowed for the closure below
      const anchors: [number, number][] = [];
      BUOYS.forEach(([fx, fd], i) => {
        const by = horizon + fd * seaH + (reduce ? 0 : Math.sin(t * 1.6 + i * 2) * (0.6 + fd * 1.4));
        const bx = Math.round(W * fx);
        const s = Math.max(2, Math.round(2 + fd * 6));
        const top = Math.round(by - s * 2.2);
        for (let y = top; y < by; y++) {
          const k = (y - top) / (by - top);
          const w = Math.max(1, Math.round(s * (0.35 + 0.65 * k)));
          for (let x = bx - w; x <= bx + w; x++) {
            if (x < 0 || x >= W || y < 0 || y >= H) continue;
            const band = k > 0.45 && k < 0.65;
            const q = band ? 1 : dither(0.75 + (x - bx) / (w * 4), x, y);
            px[y * W + x] = TEAL[Math.max(1, q)];
          }
        }
        // Mast and light, blinking.
        for (let y = top - s; y < top; y++) if (y >= 0) px[y * W + bx] = TEAL[4];
        const on = reduce || Math.sin(t * 3 + i * 1.7) > -0.2;
        if (top - s - 1 >= 0) px[(top - s - 1) * W + bx] = on ? BLUE : TEAL[2];
        anchors.push([bx, top - s - 2]);
      });

      // Rock island.
      const rx = T * 0.6;
      const ry = T * 0.1;
      for (let y = Math.round(base - ry * 1.6); y < Math.round(base + ry * 1.2); y++) {
        for (let x = Math.round(lx - rx); x <= Math.round(lx + rx); x++) {
          if (x < 0 || x >= W || y < 0 || y >= H) continue;
          const u = (x - lx) / rx;
          const crag = (hash(Math.floor(x / 3), 7) - 0.5) * ry * 0.9;
          const topY = base - ry * 1.4 * Math.sqrt(Math.max(0, 1 - u * u)) + crag;
          if (y < topY || u * u > 1) continue;
          const below = y > base + ry * (0.2 + 0.8 * Math.sqrt(Math.max(0, 1 - u * u)));
          if (below) continue;
          const lum = 0.55 + u * 0.3 + (y - topY) * 0.03 + (hash(x, y) - 0.5) * 0.3;
          buf[y * W + x] = TEAL[Math.max(1, dither(lum, x, y))];
        }
      }

      // Tower: tapered, banded, lit from the left.
      const towerTop = base - T * 0.8;
      const wBase = T * 0.1;
      const wTop = T * 0.065;
      for (let y = Math.round(towerTop); y < base - ry * 0.4; y++) {
        const k = (y - towerTop) / (base - towerTop);
        const w = wTop + (wBase - wTop) * k;
        const band = Math.floor(k * 5) % 2 === 1;
        for (let x = Math.round(lx - w); x <= Math.round(lx + w); x++) {
          if (x < 0 || x >= W || y < 0) continue;
          const side = (x - lx) / w;
          const lum = (band ? 0.6 : 0.06) + (side + 1) * 0.22;
          buf[y * W + x] = TEAL[grain(lum, x, y)];
        }
      }
      // Door.
      for (let y = Math.round(base - ry * 0.4 - T * 0.08); y < base - ry * 0.4; y++)
        for (let x = lx - 1; x <= lx + 1; x++) if (y >= 0) buf[y * W + x] = TEAL[Math.max(3, grain(0.95, x, y))];
      // Gallery.
      const gy = Math.round(towerTop);
      for (let y = gy - 1; y <= gy; y++)
        for (let x = Math.round(lx - wTop * 1.5); x <= Math.round(lx + wTop * 1.5); x++)
          if (y >= 0 && x >= 0 && x < W) buf[y * W + x] = TEAL[Math.max(2, grain(0.85, x, y))];
      // Lantern room: dark frame, blue light inside.
      const lanternTop = Math.round(towerTop - T * 0.1);
      const lw = Math.max(2, Math.round(wTop * 0.9));
      for (let y = lanternTop; y < gy - 1; y++) {
        for (let x = lx - lw; x <= lx + lw; x++) {
          if (y < 0 || x < 0 || x >= W) continue;
          const frame = x === lx - lw || x === lx + lw || y === lanternTop;
          if (frame) {
            buf[y * W + x] = TEAL[Math.max(2, grain(0.9, x, y))];
          } else {
            // Light stippled from pale to full blue, brighter as the lamp turns to face us.
            const v = 0.2 + 0.45 * facing + ((y - lanternTop) / (gy - lanternTop)) * 0.25 + (hash(x, y + Math.floor(t * 4)) - 0.5) * 0.3;
            const q = Math.floor(v * 2 + BAYER[(x & 3) + ((y & 3) << 2)]);
            buf[y * W + x] = LANTERN[q < 0 ? 0 : q > 2 ? 2 : q];
          }
        }
      }
      // Roof and spire.
      const roofH = Math.max(2, Math.round(T * 0.07));
      for (let r = 0; r < roofH; r++) {
        const y = lanternTop - 1 - r;
        const half = Math.round((lw + 1) * (1 - r / roofH));
        for (let x = lx - half; x <= lx + half; x++) if (y >= 0) buf[y * W + x] = TEAL[Math.max(1, grain(0.55 + (x - lx) / (lw + 1) * 0.3, x, y))];
      }
      const spire = lanternTop - roofH - 1;
      if (spire - 1 >= 0) {
        buf[spire * W + lx] = TEAL[4];
        buf[(spire - 1) * W + lx] = TEAL[4];
      }
      anchors.push([lx - lw - 2, Math.round((lanternTop + gy) / 2)]);

      ctx.putImageData(image, 0, 0);

      labelsRef.current.forEach((label, idx) => {
        const el = labelRefs.current[idx];
        const a = anchors[label.anchor];
        if (!el || !a) return;
        el.style.transform = `translate3d(${(a[0] * scale).toFixed(1)}px, ${(a[1] * scale).toFixed(1)}px, 0)`;
        // Portrait screens are too narrow for the pills; the scene stands alone there.
        el.style.opacity = wide ? "1" : "0";
      });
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
      // ~30 fps is plenty for a slow swell, and halves the work.
      if (now - last < 32) return;
      last = now;
      render(now);
    };

    const io = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(raf);
      if (entry.isIntersecting && !reduce) raf = requestAnimationFrame(loop);
    });
    io.observe(canvas);

    const onMove = (e: PointerEvent) => {
      mouseTarget = (e.clientX / window.innerWidth) * 2 - 1;
    };
    if (!reduce) window.addEventListener("pointermove", onMove, { passive: true });
    if (reduce) render(performance.now());

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
    };
  }, [labelCount, pixel]);

  return (
    <div className={className}>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full [image-rendering:pixelated]" />
      {labels.map((label, idx) => (
        <div
          key={idx}
          ref={(el) => {
            labelRefs.current[idx] = el;
          }}
          className="absolute left-0 top-0 transition-opacity duration-500 will-change-transform"
          style={{ transform: "translate3d(-999px,-999px,0)" }}
        >
          {/* Stem from the anchor to the pill. */}
          {label.side === "left" ? (
            <>
              <div className="absolute right-0 top-0 h-px bg-[#134e4a]/25" style={{ width: label.lift }} />
              <div className="absolute top-0 -translate-x-full -translate-y-1/2" style={{ left: -label.lift }}>
                {label.content}
              </div>
            </>
          ) : (
            <>
              <div className="absolute bottom-0 left-0 w-px bg-[#134e4a]/25" style={{ height: label.lift }} />
              <div className="absolute left-0 -translate-x-1/2 -translate-y-full" style={{ bottom: label.lift }}>
                {label.content}
              </div>
            </>
          )}
        </div>
      ))}
    </div>
  );
}

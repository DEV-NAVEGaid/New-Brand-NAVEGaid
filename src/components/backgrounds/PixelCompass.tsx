"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { activeMarker } from "./markerTimeline";

/**
 * A large compass floating on a calm sea, drawn as dithered pixel art on a low-res canvas and
 * scaled up with `image-rendering: pixelated`. Companion to PixelSea, with the same palette (five
 * teal tones from #134e4a, blue accents) and the same label API.
 *
 * Everything is ordered-dithered through an 8x8 Bayer matrix, so gradients read as fine
 * stipple rather than flat bands. The sea is a perspective wave field in the compass's tilted
 * plane: thick, choppy swell with grain, crests that catch blue glints, and ripples rolling out
 * from the compass, which bobs on the water. The route cuts a clear channel through it: open
 * water inside, a shimmering pale-blue wake along both edges. The compass is a tilted disc: bezel, side wall, shaded face, ticks,
 * glass glare and a needle whose north half is blue; it swings towards the pointer and settles
 * with a little wobble. A dotted route with two buoy waypoints leads in from the left, a blue
 * pulse running along it.
 *
 * `labels` are pinned to anchors: 0 and 1 are the waypoints, 2 is the top of the compass.
 * `onActive` reports the anchor the pulse reached last, from the same clock that draws it.
 */

/** `side: "left"` runs the stem sideways, for an anchor too close to the header to stack above;
 * `"down"` hangs the pill below its anchor, for narrow screens where the pills would collide.
 * `offset` ([x, y] in CSS px) shifts the whole label, stem included, off its anchor. */
export type CompassLabel = {
  anchor: 0 | 1 | 2;
  lift: number;
  side?: "up" | "left" | "down";
  offset?: readonly [number, number];
  content: ReactNode;
};

const pack = (r: number, g: number, b: number) => (255 << 24) | (b << 16) | (g << 8) | r;

// Five tones from #134e4a: pale wash, light, mid, base, deep.
const TEAL = [pack(214, 232, 229), pack(150, 193, 188), pack(72, 131, 125), pack(19, 78, 74), pack(9, 45, 43)];
const BLUE = pack(59, 130, 246);
const BLUE_LIGHT = pack(147, 197, 253);
const BLUE_DEEP = pack(29, 78, 216);
const WHITE = pack(255, 255, 255);

// Each teal tone and its blue twin, for the flash when the pulse reaches the compass. Keyed
// unsigned (>>> 0): pack() yields signed ints but the Uint32Array buffer reads back unsigned.
const FLASH = new Map<number, number>([
  [TEAL[0] >>> 0, pack(219, 234, 254)],
  [TEAL[1] >>> 0, BLUE_LIGHT],
  [TEAL[2] >>> 0, pack(96, 165, 250)],
  [TEAL[3] >>> 0, BLUE],
  [TEAL[4] >>> 0, BLUE_DEEP],
]);
const PULSE_SPEED = 0.16; // route lengths per second
// Longest step the scene clock takes per frame. A hidden tab or a scrolled-away hero stops the
// frames; on return the scene carries on from where it stopped instead of jumping ahead.
const MAX_STEP_MS = 100;

// 8x8 ordered-dither thresholds in (0, 1): 64 levels, finer stipple than a 4x4 matrix.
const BAYER = (() => {
  let m = [[0]];
  while (m.length < 8) {
    const n = m.length;
    const next: number[][] = Array.from({ length: n * 2 }, () => new Array<number>(n * 2));
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const v = m[y][x] * 4;
        next[y][x] = v;
        next[y][x + n] = v + 2;
        next[y + n][x] = v + 3;
        next[y + n][x + n] = v + 1;
      }
    m = next;
  }
  return m.flat().map((v) => (v + 0.5) / 64);
})();
const bt = (x: number, y: number) => BAYER[(x & 7) + ((y & 7) << 3)];

const TILT = 0.55; // vertical squash of the disc: how far it leans back

function smooth(e0: number, e1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// Shortest signed angle from a to b.
function angleTo(a: number, b: number) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export default function PixelCompass({
  labels = [],
  className,
  onActive,
  pixel = 2.5,
}: {
  labels?: CompassLabel[];
  className?: string;
  onActive?: (anchor: CompassLabel["anchor"]) => void;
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
    let rect = canvas.getBoundingClientRect();
    let image: ImageData | null = null;
    let buf: Uint32Array | null = null;
    let cx = 0;
    let cy = 0;
    let cyRest = 0;
    let R = 0;
    // How much each pixel lies inside the route's channel: 1 open water, fading to 0 at the wake.
    let channel = new Float32Array(0);
    // Where along the route the pulse first touches the compass rim.
    let hitAt = 1;
    // The two buoys' places along the route.
    let waypoints = [0.26, 0.6];

    const resize = () => {
      rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      scale = rect.width < 640 ? pixel * 0.8 : pixel;
      W = Math.max(1, Math.round(rect.width / scale));
      H = Math.max(1, Math.round(rect.height / scale));
      canvas.width = W;
      canvas.height = H;
      image = ctx.createImageData(W, H);
      buf = new Uint32Array(image.data.buffer);
      wide = W > H;
      R = Math.round(wide ? Math.min(H * 0.38, W * 0.21) : Math.min(H * 0.17, W * 0.4));
      // Top-right, running a little off the edge, clear of the header and the pill above the
      // compass (~150 CSS px).
      cx = Math.round(W * (wide ? 0.88 : 0.76));
      cyRest = Math.round(Math.max(H * (wide ? 0.36 : 0.24), 150 / scale + R * TILT));
      cy = cyRest;
      buildChannel();
    };

    // Stamp the route into the channel mask, widening towards the compass. Built once per size;
    // the compass's bob is too small to matter.
    const buildChannel = () => {
      channel = new Float32Array(W * H);
      hitAt = 1;
      for (let s = 0; s <= 1; s += 0.002) {
        const [x, y] = route(s);
        if (Math.hypot(x - cx, (y - cy) / TILT) < R) {
          hitAt = s;
          break;
        }
      }
      // On phones the compass covers the usual second spot: move both buoys back into open water, so
      // the pulse still reaches them before the compass.
      waypoints = [Math.min(0.26, hitAt - 0.36), Math.min(0.6, hitAt - 0.16)];
      for (let s = 0; s <= 1; s += 0.002) {
        const [x0, y0] = route(s);
        const hw = R * (0.035 + s * 0.025);
        const reach = Math.ceil(hw + 2);
        for (let dy = -reach; dy <= reach; dy++) {
          const y = Math.round(y0) + dy;
          if (y < 0 || y >= H) continue;
          for (let dx = -reach; dx <= reach; dx++) {
            const x = Math.round(x0) + dx;
            if (x < 0 || x >= W) continue;
            const v = 1 - smooth(hw * 0.6, hw + 1.5, Math.hypot(x - x0, y - y0));
            if (v > channel[y * W + x]) channel[y * W + x] = v;
          }
        }
      }
    };

    const dither = (lum: number, x: number, y: number) => {
      const q = Math.floor(lum * 4 + bt(x, y));
      return q < 0 ? 0 : q > 4 ? 4 : q;
    };
    const grain = (lum: number, x: number, y: number) => dither(lum + (hash(x, y) - 0.5) * 0.22, x, y);
    const set = (x: number, y: number, c: number) => {
      if (!buf) return;
      x |= 0;
      y |= 0;
      if (x >= 0 && x < W && y >= 0 && y < H) buf[y * W + x] = c;
    };
    // Plot only where a coverage value beats the dither threshold: a stippled, soft-edged mark.
    const stipple = (x: number, y: number, cover: number, c: number) => {
      x |= 0;
      y |= 0;
      if (cover > bt(x, y)) set(x, y, c);
    };

    // Route from beyond the left edge to under the compass, so neither end shows a rounded cap.
    const route = (s: number) => {
      const p0x = -W * 0.06;
      const p0y = H * (wide ? 0.5 : 0.36);
      const p1x = W * 0.28;
      const p1y = H * (wide ? 0.22 : 0.18);
      const p2x = W * 0.55;
      const p2y = H * (wide ? 0.6 : 0.4);
      const p3x = cx - R * 0.55;
      const p3y = cy + R * TILT * 0.2;
      const u = 1 - s;
      return [
        u * u * u * p0x + 3 * u * u * s * p1x + 3 * u * s * s * p2x + s * s * s * p3x,
        u * u * u * p0y + 3 * u * u * s * p1y + 3 * u * s * s * p2y + s * s * s * p3y,
      ];
    };

    // Sea surface height at a canvas pixel: three crossing swells seen in perspective (rows
    // further up are further away), plus ripples rolling out from the compass.
    let drift = 0;
    let driftTarget = 0;
    const seaHeight = (x: number, y: number, t: number) => {
      const d = y / H;
      const z = 1 / (d + 0.3);
      // Depth coordinate: rows bunch up towards the top (further away), so swells read as long,
      // thin horizontal lines that tighten into the distance.
      const wz = Math.log(d + 0.3) * 46;
      const wx = ((x - W * 0.5) / W) * z * 2.4 + drift;
      let h =
        0.5 * Math.sin(wx * 1.6 + wz + t * 0.9) +
        0.3 * Math.sin(-wx * 2.3 + wz * 1.35 - t * 1.2) +
        0.2 * Math.sin(wx * 5.2 + wz * 0.6 + t * 1.7) +
        // Chop: short, crossing wavelets that roughen every swell.
        0.28 * Math.sin(wx * 8.3 - wz * 1.7 + t * 2.1) +
        0.18 * Math.sin(wx * 13.7 + wz * 2.9 - t * 2.8);
      const du = x - cx;
      const dv = (y - cy) / TILT;
      const r = Math.sqrt(du * du + dv * dv);
      if (r > R * 0.9) h += 0.75 * Math.sin(r * 0.32 - t * 3) * Math.exp(-(r - R) / (R * 0.8));
      return h;
    };

    let needle = Math.atan2(-0.4, -1);
    let target = needle;
    let pointerSeen = false;
    let aimed = false;
    let clock = 0; // scene time in ms; only the loop advances it
    let active: CompassLabel["anchor"] | undefined;

    // Resting direction: the centre of the pill pinned to the top of the compass (anchor 2),
    // measured in the compass's tilted plane. Falls back to the route without such a pill.
    const restAngle = () => {
      const idx = labelsRef.current.findIndex((l) => l.anchor === 2);
      const label = labelsRef.current[idx];
      const pill = labelRefs.current[idx]?.lastElementChild as HTMLElement | null | undefined;
      if (!label || !pill || !pill.offsetWidth) return Math.atan2(-0.4, -1);
      let px = cx + (label.offset?.[0] ?? 0) / scale;
      let py = cy - R * TILT - 1 + (label.offset?.[1] ?? 0) / scale;
      if (label.side === "left") px -= (label.lift + pill.offsetWidth / 2) / scale;
      else if (label.side === "down") py += (label.lift + pill.offsetHeight / 2) / scale;
      else py -= (label.lift + pill.offsetHeight / 2) / scale;
      return Math.atan2((py - cy) / TILT, px - cx);
    };

    const render = () => {
      if (!image || !buf) return;
      const t = reduce ? 3 : clock / 1000;
      const intro = reduce ? 1 : smooth(0, 1.4, t);
      drift += (driftTarget - drift) * 0.04;
      // The compass rides the swell.
      cy = cyRest + (reduce ? 0 : Math.sin(t * 1.1) * R * 0.018);
      buf.fill(0);

      // ---- Sea: thick, messy stipple, densest mid-scene, dissolving towards the copy. ----
      const seaEnd = Math.min(H, Math.round(H * 0.7));
      for (let y = 0; y < seaEnd; y++) {
        const d = y / H;
        // Light under the header, fullest around the route, gone before the copy.
        const cov = (0.5 + 0.5 * d) * smooth(0.02, 0.16, d) * (1 - smooth(0.42, 0.62, d)) * intro;
        if (cov <= 0) continue;
        const row = y * W;
        const grainT = Math.floor(t * 2) * 131;
        for (let x = 0; x < W; x++) {
          const th = bt(x, y);
          const ch = channel[row + x];
          if (ch > 0.05) {
            // The route's channel: clear water, edged by a shimmering pale-blue wake.
            const edge = 1 - Math.abs(ch - 0.28) / 0.24;
            if (edge > 0 && edge * cov * 1.4 > th && hash(x, y + grainT) < 0.85) buf[row + x] = BLUE_LIGHT;
            continue;
          }
          if (cov < th) continue;
          const h = seaHeight(x, y, t);
          const slope = seaHeight(x, y - 1, t) - h;
          // The back of each swell is shaded, troughs stay open white, crests carry a darker line.
          let lum = 0.12 + slope * 2.2 + (h > 0.72 ? 0.45 : 0) + d * 0.12;
          if (h < -0.45) lum -= 0.3;
          // Grain that reshuffles twice a second: the surface never settles.
          lum += (hash(x >> 1, y + grainT) - 0.5) * 0.55;
          const q = dither(lum, x, y);
          if (q === 0) continue;
          // Sun glints flickering on the crests.
          if (h > 0.85 && hash(x, y + Math.floor(t * 5)) > 0.9) {
            buf[row + x] = hash(x + 3, y) > 0.5 ? BLUE_LIGHT : BLUE;
            continue;
          }
          buf[row + x] = TEAL[q >= 3 ? 3 - (h < 0.75 ? 1 : 0) : q];
        }
      }

      // Chart grid dots over the water, fading out towards the copy.
      for (let y = 4; y < H; y += 8) {
        const fade = 1 - smooth(H * 0.35, H * 0.62, y);
        if (fade <= 0) break;
        for (let x = 4; x < W; x += 8)
          if (channel[y * W + x] < 0.05 && hash(x, y) < 0.8 * fade * intro) set(x, y, TEAL[1]);
      }

      // Sonar rings spreading out from the compass, in its tilted plane, with a dithered fall-off.
      for (let i = 0; i < 3; i++) {
        const ph = reduce ? i / 3 : (t * 0.18 + i / 3) % 1;
        const rr = R * (1.15 + ph * 1.9);
        const a = (1 - ph) * intro;
        const steps = Math.ceil(rr * 6);
        for (let k = 0; k < steps; k++) {
          const th = (k / steps) * Math.PI * 2;
          for (let w = 0; w < 3; w++) {
            const x = cx + Math.cos(th) * (rr - w);
            const y = cy + Math.sin(th) * (rr - w) * TILT;
            if (y > H * 0.66 || channel[(y | 0) * W + (x | 0)] > 0.05) continue;
            stipple(x, y, a * (w === 0 ? 1.1 : w === 1 ? 0.55 : 0.25), ph < 0.3 && w === 0 ? TEAL[2] : TEAL[1]);
          }
        }
      }

      // Dotted route with a blue pulse running along it and a stippled tail behind the head.
      // Without motion it rests on the second waypoint, whose label is then the active one.
      const pulse = reduce ? waypoints[1] : (t * PULSE_SPEED) % 1;
      const reached = activeMarker(pulse, [...waypoints, hitAt]) as CompassLabel["anchor"];
      if (reached !== active) {
        active = reached;
        onActiveRef.current?.(reached);
      }
      for (let s = 0; s <= 1; s += 0.0025) {
        const [x, y] = route(s);
        const near = pulse - s;
        if (near >= 0 && near < 0.2) {
          const k = 1 - near / 0.2; // 1 at the head, 0 at the end of the tail
          const c = near < 0.02 ? BLUE_DEEP : near < 0.06 ? BLUE : BLUE_LIGHT;
          stipple(x, y, 0.2 + k * 1.2, c);
          stipple(x, y + 1, k * 1.1, near < 0.04 ? BLUE : BLUE_LIGHT);
          stipple(x, y - 1, k * 0.6, BLUE_LIGHT);
          stipple(x, y + 2, k * 0.35, BLUE_LIGHT);
        } else if (((s * 400) | 0) % 2 === 0 && s < intro) {
          // Centre line of the channel.
          set(x, y, TEAL[3]);
        }
      }

      // Waypoints: buoys bobbing on the swell, each with a ripple ring; anchors for two labels.
      const anchors: [number, number][] = [];
      waypoints.forEach((s, bi) => {
        const [x0, y0] = route(s);
        const x = x0;
        const y = y0 + (reduce ? 0 : Math.sin(t * 1.6 + bi * 2) * 0.8);
        const r = Math.max(3, Math.round(R * 0.05));
        // Ripple: a stippled ring that widens and fades.
        const ph = reduce ? 0.5 : (t * 0.45 + bi * 0.5) % 1;
        const rr = r + 2 + ph * r * 3.2;
        const steps = Math.ceil(rr * 8);
        for (let k = 0; k < steps; k++) {
          const th = (k / steps) * Math.PI * 2;
          stipple(x + Math.cos(th) * rr, y + Math.sin(th) * rr * TILT, (1 - ph) * 0.9 * intro, TEAL[2]);
        }
        // Soft dithered halo, then the diamond.
        for (let dy = -r - 3; dy <= r + 3; dy++)
          for (let dx = -r - 3; dx <= r + 3; dx++) {
            const m = Math.abs(dx) + Math.abs(dy);
            if (m <= r) set(x + dx, y + dy, m >= r - 1 ? TEAL[4] : m === 0 ? BLUE : m === 1 ? BLUE_LIGHT : WHITE);
            else if (m <= r + 3) stipple(x + dx, y + dy, (1 - (m - r) / 4) * 0.55 * intro, TEAL[1]);
          }
        anchors.push([Math.round(x), Math.round(y - r - 1)]);
      });

      // Needle: swing towards the pointer, or rest on the pill pinned to the compass, with a light wobble.
      if (!pointerSeen) {
        target = restAngle() + (reduce ? 0 : Math.sin(t * 0.5) * 0.12);
        // Start already aimed, so the first frames don't show it swinging over.
        if (!aimed) {
          needle = target;
          aimed = true;
        }
      }
      if (!reduce) needle += angleTo(needle, target) * 0.05;
      const na = needle + (reduce ? 0 : Math.sin(t * 2.3) * 0.025);
      const ncos = Math.cos(na);
      const nsin = Math.sin(na);
      const nLen = R * 0.74;
      const nWid = R * 0.1;

      // Shadow on the water under the compass: dense at the centre, stippling away at the edge.
      const D = Math.max(3, Math.round(R * 0.14)); // depth of the side wall
      for (let y = Math.round(cy - R * TILT); y < cy + R * TILT + D + R * 0.22; y++) {
        for (let x = Math.round(cx - R * 1.15); x < cx + R * 1.3; x++) {
          const u = (x - cx - R * 0.12) / (R * 1.12);
          const v = (y - cy - D - R * 0.08) / (R * TILT * 1.1);
          const e = u * u + v * v;
          if (e >= 1) continue;
          const k = (1 - e) ** 1.4 * intro;
          stipple(x, y, k * 0.95, k > 0.55 ? TEAL[2] : TEAL[1]);
        }
      }

      // Disc: side wall, bezel, face, ticks, glare, needle and shadow.
      const top = Math.round(cy - R * TILT) - 1;
      const bottom = Math.round(cy + R * TILT + D) + 1;
      for (let y = top; y <= bottom; y++) {
        if (y < 0 || y >= H) continue;
        for (let x = Math.round(cx - R) - 1; x <= cx + R + 1; x++) {
          if (x < 0 || x >= W) continue;
          const u = x - cx;
          const v = (y - cy) / TILT;
          const r = Math.hypot(u, v);
          const th = bt(x, y);

          if (r > R) {
            // Side wall below the rim: a cylinder lit from the left, with a wet line at the base.
            if (Math.abs(u) > R) continue;
            const rimY = cy + Math.sqrt(R * R - u * u) * TILT;
            if (y < rimY || y > rimY + D) continue;
            if (intro < th) continue;
            const down = (y - rimY) / D;
            const lum = 0.42 + (u / R) * 0.45 + down * 0.25 + Math.sin(u * 0.9) * 0.04;
            buf[y * W + x] = down > 0.86 && hash(x, y + Math.floor(t * 3)) < 0.4 ? BLUE_LIGHT : TEAL[Math.max(2, grain(lum, x, y))];
            continue;
          }
          if (intro < th) continue;
          const rn = r / R;
          const ang = Math.atan2(v, u);

          if (rn > 0.9) {
            // Bezel, catching light on its upper-left, with a stippled specular band.
            const lit = -Math.cos(ang + Math.PI / 4);
            const band = Math.abs(rn - 0.95) < 0.025;
            if (band && lit > 0.55 && lit - 0.55 > th * 0.5) {
              buf[y * W + x] = WHITE;
              continue;
            }
            buf[y * W + x] = TEAL[Math.max(2, grain(0.72 - lit * 0.38 + (rn - 0.9) * 2, x, y))];
            continue;
          }
          if (rn > 0.87) {
            buf[y * W + x] = TEAL[4];
            continue;
          }

          // Face: lit from the upper-left, shading into a vignette under the rim.
          const light = (u + v) / R; // -1.4 upper-left .. 1.4 lower-right
          const vignette = smooth(0.6, 0.87, rn);
          let c = TEAL[grain(0.04 + rn * 0.1 + light * 0.09 + vignette * 0.32, x, y)];
          if (c === TEAL[0] && hash(x * 0.37, y * 0.91) < 0.55) c = 0;

          // Ticks every 15°, longer and bolder on the cardinals.
          const deg = ((ang * 180) / Math.PI + 360) % 15;
          const offTick = Math.min(deg, 15 - deg) * (r * 0.0174);
          const cardinal = Math.abs((((ang / (Math.PI / 2)) % 1) + 1) % 1 - 0.5) > 0.47;
          if (rn > (cardinal ? 0.6 : 0.72) && rn < 0.84 && offTick < (cardinal ? 1.4 : 0.7)) c = TEAL[cardinal ? 4 : 3];
          // Inner ring, dotted.
          if (Math.abs(rn - 0.5) < 0.012) c = (x + y) % 2 === 0 ? TEAL[2] : c;
          // Fine minute ring just inside the ticks.
          if (Math.abs(rn - 0.855) < 0.01 && (x + y) % 3 === 0) c = TEAL[3];

          // Needle shadow on the face, soft-edged, then the needle itself.
          const su = u - R * 0.05;
          const sv = v - R * 0.07;
          const sAlong = su * ncos + sv * nsin;
          const sPerp = -su * nsin + sv * ncos;
          const sHalf = nWid * 1.3 * (1 - Math.abs(sAlong) / nLen);
          if (Math.abs(sAlong) < nLen && Math.abs(sPerp) < sHalf && (1 - Math.abs(sPerp) / sHalf) * 0.8 > th)
            c = TEAL[1];

          const along = u * ncos + v * nsin;
          const perp = -u * nsin + v * ncos;
          if (Math.abs(along) < nLen && Math.abs(perp) < nWid * (1 - Math.abs(along) / nLen)) {
            if (along >= 0) {
              // North half: blue, shaded across the ridge and towards the tip.
              const q = dither(perp < 0 ? 0.25 + (along / nLen) * 0.45 : 0.75 + (along / nLen) * 0.2, x, y);
              c = q >= 3 ? BLUE_DEEP : q >= 2 ? BLUE : q >= 1 ? BLUE_LIGHT : WHITE;
            } else {
              c = TEAL[Math.max(1, grain(perp < 0 ? 0.4 - (along / nLen) * 0.2 : 0.8, x, y))];
            }
          }
          if (rn < 0.07) c = rn < 0.035 ? WHITE : TEAL[4];

          // Glass glare: a diagonal streak whose density peaks in the middle and stipples away.
          const g = (u - v) / R;
          const glare = 1 - Math.abs(g - 0.33) / 0.11;
          if (glare > 0 && rn < 0.86 && glare * 0.9 > th) c = WHITE;
          // A second, thinner streak.
          const glare2 = 1 - Math.abs(g - 0.55) / 0.035;
          if (glare2 > 0 && rn < 0.8 && glare2 * 0.7 > th) c = WHITE;

          if (c) buf[y * W + x] = c;
        }
      }
      // Top of the compass, at the north mark.
      anchors.push([Math.round(cx), Math.round(cy - R * TILT - 1)]);

      // Flash: when the pulse reaches the compass, it and then the sea turn blue for a moment.
      // The blue spreads out from the compass as a ring, each pixel switching through the dither
      // pattern so the change is stippled rather than a hard cut.
      const since = (((pulse - hitAt) % 1) + 1) % 1 / PULSE_SPEED; // seconds since the hit
      if (!reduce && since < 1.4) {
        for (let y = 0; y < H; y++) {
          const dv = (y - cy) / TILT;
          for (let x = 0; x < W; x++) {
            const i = y * W + x;
            const blue = FLASH.get(buf[i]);
            if (blue === undefined) continue;
            const r = Math.hypot(x - cx, dv) / R;
            const local = since - Math.max(0, r - 1) * 0.12;
            if (local <= 0) continue;
            const k = local < 0.06 ? local / 0.06 : 1 - (local - 0.06) / 0.34;
            if (k > bt(x, y)) buf[i] = blue;
          }
        }
      }

      ctx.putImageData(image, 0, 0);

      labelsRef.current.forEach((label, idx) => {
        const el = labelRefs.current[idx];
        const a = anchors[label.anchor];
        if (!el || !a) return;
        const ax = a[0] * scale + (label.offset?.[0] ?? 0);
        const ay = a[1] * scale + (label.offset?.[1] ?? 0);
        el.style.transform = `translate3d(${ax.toFixed(1)}px, ${ay.toFixed(1)}px, 0)`;
        // Keep the pill inside the scene on narrow screens: nudge it sideways if centring it on
        // its anchor would run it off an edge.
        const pill = el.lastElementChild as HTMLElement | null;
        if (pill && pill.offsetWidth) {
          const w = pill.offsetWidth;
          const gutter = 12;
          const left = label.side === "left" ? ax - label.lift - w : ax - w / 2;
          let shift = 0;
          if (left < gutter) shift = gutter - left;
          else if (left + w > rect.width - gutter) shift = rect.width - gutter - (left + w);
          pill.style.marginLeft = shift ? `${shift.toFixed(1)}px` : "";
        }
        el.style.opacity = "1";
      });
    };

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      render();
    });
    ro.observe(canvas);

    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      // ~30 fps is plenty for a slow swing, and halves the work.
      if (now - last < 32) return;
      clock += Math.min(now - last, MAX_STEP_MS);
      last = now;
      render();
    };

    const io = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(raf);
      if (entry.isIntersecting && !reduce) raf = requestAnimationFrame(loop);
    });
    io.observe(canvas);

    // The needle points at the cursor, measured in the compass's tilted plane; the sea drifts a
    // little with it.
    const onMove = (e: PointerEvent) => {
      pointerSeen = true;
      const x = (e.clientX - rect.left) / scale - cx;
      const y = ((e.clientY - rect.top) / scale - cy) / TILT;
      target = Math.atan2(y, x);
      driftTarget = ((e.clientX - rect.left) / rect.width - 0.5) * 0.8;
    };
    const onScroll = () => {
      rect = canvas.getBoundingClientRect();
    };
    if (!reduce) {
      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("scroll", onScroll, { passive: true });
    }
    if (reduce) render();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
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
          // z-[5]: above any fade the page lays over the canvas, below its copy.
          className="absolute left-0 top-0 z-[5] transition-opacity duration-500 will-change-transform"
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
          ) : label.side === "down" ? (
            <>
              <div className="absolute left-0 top-0 w-px bg-[#134e4a]/25" style={{ height: label.lift }} />
              <div className="absolute left-0 -translate-x-1/2" style={{ top: label.lift }}>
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

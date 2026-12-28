/**
 * Shared palette and helpers for the dithered pixel-art scenes on the service pages
 * (PixelMegaphone, PixelRocket). Colours match PixelCompass on the home page: five teal tones
 * from #134e4a with blue accents, packed as little-endian RGBA for a Uint32Array over ImageData.
 */

export const pack = (r: number, g: number, b: number) => (255 << 24) | (b << 16) | (g << 8) | r;

// Five tones from #134e4a: pale wash, light, mid, base, deep.
export const TEAL = [pack(214, 232, 229), pack(150, 193, 188), pack(72, 131, 125), pack(19, 78, 74), pack(9, 45, 43)];
export const BLUE = pack(59, 130, 246);
export const BLUE_LIGHT = pack(147, 197, 253);
export const BLUE_DEEP = pack(29, 78, 216);
export const WHITE = pack(255, 255, 255);

export const PALE_RAMP = [WHITE, TEAL[0], TEAL[1], TEAL[2]];
export const BLUE_RAMP = [BLUE_LIGHT, BLUE, BLUE_DEEP];

// 8x8 ordered-dither thresholds in (0, 1).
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

/** Dither threshold for a canvas pixel. */
export const bt = (x: number, y: number) => BAYER[(x & 7) + ((y & 7) << 3)];

export function smooth(e0: number, e1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

export function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Distance from (x, y) to the segment (ax, ay)-(bx, by): a capsule is everything within its width. */
export function segDist(x: number, y: number, ax: number, ay: number, bx: number, by: number) {
  const vx = bx - ax;
  const vy = by - ay;
  const k = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(x - ax - vx * k, y - ay - vy * k);
}

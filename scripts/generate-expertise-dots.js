// Generates the dot-matrix scenes for the home page Our Services cards.
// Usage: node scripts/generate-expertise-dots.js public/services/expertise
// Tones are one blue at three opacities, so CSS filters can recolor them (e.g. white on hover).
const fs = require("fs");
const path = require("path");

const out = process.argv[2];
const STEP = 8;
const R = 2.7;
const FILL = "#3b82f6";
const OPACITY = { d: 1, m: 0.55, l: 0.28 };
const RANK = { l: 1, m: 2, d: 3 };

function scene(W, H, draw) {
  const g = new Map();
  const set = (x, y, v) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const k = `${x},${y}`;
    if (!g.has(k) || RANK[v] > RANK[g.get(k)]) g.set(k, v);
  };
  const api = {
    set,
    rect(x0, y0, x1, y1, fill = "l", edge = "d") {
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++)
          set(x, y, x === x0 || x === x1 || y === y0 || y === y1 ? edge : fill);
    },
    fillRect(x0, y0, x1, y1, v) {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, v);
    },
    circle(cx, cy, r, { ring = 1.3, fill = "l", edge = "d", hole = 0 } = {}) {
      for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++)
        for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
          const d = Math.hypot(x - cx, y - cy);
          if (d > r + 0.3 || d < hole) continue;
          set(x, y, d >= r - ring ? edge : fill);
        }
    },
    line(x0, y0, x1, y1, v = "d", dashed = false) {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let i = 0; i <= n; i++) {
        if (dashed && i % 2) continue;
        set(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, v);
      }
    },
    star(cx, cy, r, { fill = "m", edge = "d", p = 0.72 } = {}) {
      for (let y = Math.floor(cy - r); y <= cy + r; y++)
        for (let x = Math.floor(cx - r); x <= cx + r; x++) {
          const f = (Math.abs(x - cx) / r) ** p + (Math.abs(y - cy) / r) ** p;
          if (f <= 1) set(x, y, f > 0.72 || r < 3.5 ? edge : fill);
        }
    },
    storefront(x0, y0, w, h) {
      // awning stripes + scallop, walls, door, windows
      for (let y = y0; y <= y0 + 2; y++)
        for (let x = x0; x < x0 + w; x++) set(x, y, Math.floor((x - x0) / 3) % 2 === 0 ? "d" : "l");
      for (let x = x0; x < x0 + w; x++) if ((x - x0) % 3 === 1) set(x, y0 + 3, "d");
      const l = x0 + 1, r = x0 + w - 2, b = y0 + h - 1;
      for (let y = y0 + 4; y <= b; y++) { set(l, y, "d"); set(r, y, "d"); }
      for (let x = l; x <= r; x++) set(x, b, "d");
      const mid = Math.floor((l + r) / 2);
      api.rect(mid - 2, b - Math.floor(h * 0.45), mid + 2, b, "l");
      api.fillRect(l + 2, y0 + 6, mid - 4, y0 + 8, "m");
      api.fillRect(mid + 4, y0 + 6, r - 2, y0 + 8, "m");
    },
  };
  draw(api);
  return { W, H, g };
}

const scenes = {
  // Custom AI agent: chip with sparkle core, chat bubbles, gear, check, sparkles
  "ai-ops": scene(34, 30, (s) => {
    s.rect(11, 9, 22, 20, "l");
    s.fillRect(12, 10, 21, 19, "l");
    s.star(16.5, 14.5, 4.6, { fill: "d", edge: "d", p: 0.6 });
    for (const p of [13, 15, 18, 20]) {
      s.line(p, 6, p, 8); s.line(p, 21, p, 23);
    }
    for (const p of [11, 13, 16, 18]) {
      s.line(8, p, 10, p); s.line(23, p, 25, p);
    }
    // chat bubble (question)
    s.rect(0, 0, 9, 5, "l");
    s.set(2, 6, "d"); s.set(1, 7, "d");
    s.line(2, 2, 7, 2, "m"); s.line(2, 3, 5, 3, "m");
    // reply bubble
    s.rect(24, 1, 33, 6, "l");
    s.set(31, 7, "d"); s.set(32, 8, "d");
    s.line(26, 3, 31, 3, "m"); s.line(26, 4, 29, 4, "m");
    // gear
    s.circle(28, 24.5, 3.2, { fill: "m", ring: 1, hole: 1.1 });
    for (let a = 0; a < 8; a++) {
      const c = Math.cos((a * Math.PI) / 4), n = Math.sin((a * Math.PI) / 4);
      s.set(28 + c * 4.3, 24.5 + n * 4.3, "d");
      s.set(28 + c * 5.2, 24.5 + n * 5.2, "d");
    }
    // check badge
    s.circle(4.5, 24.5, 4.4, { fill: "l", edge: "m", ring: 1 });
    s.line(2, 24.5, 4, 26.5, "d"); s.line(4, 26.5, 7.5, 23, "d");
    // wiring
    s.line(5, 9, 5, 19, "m", true);
    s.line(29, 10, 29, 19, "m", true);
    s.line(14, 26, 22, 26, "m", true);
    s.star(17, 28.5, 1.6);
  }),

  // Store build: storefront, shopping bag, card, coin, sparkle
  "shopify-store-build": scene(40, 24, (s) => {
    s.storefront(0, 2, 19, 21);
    // shopping bag
    s.rect(22, 10, 31, 22, "l");
    for (let a = 0; a <= 8; a++) s.set(26.5 + Math.cos(Math.PI + (a * Math.PI) / 8) * 2.8, 10 - Math.sin((a * Math.PI) / 8) * 3.2, "d");
    s.star(26.5, 16.5, 2.6);
    // payment card
    s.rect(32, 1, 39, 7, "l");
    s.line(33, 3, 38, 3, "d");
    s.line(33, 5, 34, 5, "m");
    // coin
    s.circle(36, 18, 3.2, { fill: "m" });
    s.set(36, 18, "d");
    s.star(23, 3, 2);
    s.line(33, 11, 37, 11, "m", true);
  }),

  // Migration: database + product boxes -> new storefront, check badge
  "store-migration": scene(28, 24, (s) => {
    // database: three stacked discs
    s.fillRect(1, 2, 8, 11, "l");
    for (const y of [2, 6, 10]) s.line(1, y, 8, y);
    s.line(0, 3, 0, 11); s.line(9, 3, 9, 11); s.line(1, 12, 8, 12);
    s.set(7, 4, "m"); s.set(7, 8, "m");
    // product boxes
    s.rect(1, 16, 4, 19, "m"); s.rect(5, 19, 8, 22, "m"); s.rect(1, 20, 4, 23, "l");
    // route arrow
    s.line(11, 7, 21, 7, "d", true);
    s.line(22, 7, 22, 10, "d");
    s.set(21, 9, "d"); s.set(23, 9, "d");
    s.rect(12, 14, 14, 16, "m");
    s.line(10, 19, 14, 19, "m", true);
    // destination store
    s.storefront(17, 12, 11, 12);
    // check
    s.circle(24.5, 2.8, 2.8, { fill: "l", ring: 1 });
  }),

  // SEO: rising bars + trend line, magnifier, sparkle
  "seo-optimization": scene(28, 24, (s) => {
    const bars = [[0, 4], [3, 7], [6, 10], [9, 13]];
    for (const [x, h] of bars) {
      s.fillRect(x, 23 - h, x + 1, 22, "l");
      s.line(x, 23 - h, x + 1, 23 - h, "m");
    }
    s.line(0, 23, 27, 23, "m");
    s.line(0, 13, 11, 3, "d");
    s.set(9, 3, "d"); s.set(10, 3, "d"); s.set(11, 4, "d"); s.set(11, 5, "d");
    s.circle(19, 10, 5.6, { fill: "l" });
    s.line(15.5, 9, 17, 7.5, "m");
    s.line(23, 14, 27, 18, "d");
    s.line(24, 14, 27, 17, "d");
    s.star(25.5, 2, 2);
    s.line(15, 20, 23, 20, "m", true);
  }),
};

fs.mkdirSync(out, { recursive: true });
for (const [name, { W, H, g }] of Object.entries(scenes)) {
  const dots = [...g].map(([k, v]) => {
    const [x, y] = k.split(",").map(Number);
    return `<circle cx="${x * STEP + R + 1}" cy="${y * STEP + R + 1}" r="${R}" fill="${FILL}" fill-opacity="${OPACITY[v]}"/>`;
  });
  const w = (W - 1) * STEP + 2 * R + 2;
  const h = (H - 1) * STEP + 2 * R + 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w.toFixed(1)} ${h.toFixed(1)}" fill="none">${dots.join("")}</svg>\n`;
  fs.writeFileSync(path.join(out, `${name}-dots.svg`), svg);
  console.log(name, `${W}x${H}`, dots.length, "dots", `${w.toFixed(1)}x${h.toFixed(1)}`);
}

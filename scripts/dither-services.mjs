/**
 * Samples the "What we do" illustrations into dither grids for <DitherIllustration>.
 *
 *   node scripts/dither-services.mjs
 *
 * Each SVG in public/services/ is rasterised and area-averaged down to a grid. Every
 * cell keeps its ink amount (0 = paper, z = solid) as one base-36 character, so the
 * component can dither and animate it live instead of baking a fixed pattern.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const SRC = "public/services";
const OUT = "src/app/_components/services-dither.json";
// The card shows each illustration contained in this box (CSS px at lg) with dots
// this far apart, so every card ends up with the same dot size on screen.
const BOX = [300, 268];
const DOT_PITCH = 3.4;
// Lifts faint greys so outlines and soft fills still read as light dots.
const GAMMA = 0.72;

async function sample(file) {
  const svg = fs.readFileSync(path.join(SRC, file));
  const meta = await sharp(svg).metadata();
  const vb = /viewBox="([\d.\s-]+)"/.exec(svg.toString())?.[1].trim().split(/\s+/).map(Number);
  const [w, h] = vb ? [vb[2], vb[3]] : [meta.width, meta.height];

  const pitch = DOT_PITCH / Math.min(BOX[0] / w, BOX[1] / h);
  const cols = Math.round(w / pitch);
  const rows = Math.round(h / pitch);

  // Render large, then area-average down so each cell holds its mean tone.
  const scale = Math.max(1, (cols * 8) / meta.width);
  const { data } = await sharp(svg, { density: 72 * scale })
    .flatten({ background: "#ffffff" })
    .resize(cols, rows, { fit: "fill", kernel: "linear" })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  let d = "";
  for (let i = 0; i < cols * rows; i++) {
    const ink = Math.pow(1 - data[i] / 255, GAMMA);
    d += Math.round(ink * 35).toString(36);
  }
  return { c: cols, r: rows, d };
}

const out = {};
for (const file of fs.readdirSync(SRC).filter((f) => f.endsWith(".svg"))) {
  const key = file.replace(/\.svg$/, "");
  out[key] = await sample(file);
  console.log(key, `${out[key].c}x${out[key].r}`);
}
fs.writeFileSync(OUT, JSON.stringify(out) + "\n");
console.log(`${OUT}: ${(fs.statSync(OUT).size / 1024).toFixed(1)} KB`);

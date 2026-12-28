/**
 * Pre-builds smaller WebP copies of public/ images for next/image.
 *
 * Vercel Hobby caps its image optimizer at 5K transformations a month (past
 * that /_next/image returns 402), so next.config.ts uses a custom loader
 * (src/lib/image-loader.ts) that picks one of these files instead.
 *
 * For every public/**\/*.webp wider than a rung it writes `name-<rung>w.webp`
 * next to the original and lists the widths in src/lib/image-variants.json.
 * JPG/PNG files matching NON_WEBP also get a WebP copy at their own width,
 * listed last, which the loader serves in place of the original.
 * Old variants are deleted first, so re-running after adding, replacing or
 * removing an image keeps everything in sync:
 *
 *   npm run images:variants
 */

import { readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = join(ROOT, "public");
const MANIFEST = join(ROOT, "src", "lib", "image-variants.json");

// Keep in sync with images.deviceSizes / imageSizes in next.config.ts (1920 is served as the original).
const RUNGS = [384, 640, 828, 1200];
const VARIANT = /-\d+w\.webp$/;
// Not rendered through next/image: email images, and the ProductSpin 360 frames (plain <img>).
const SKIP = /^\/(email-assets\/|prodspin-pictures\/.+\/)/;
// JPG/PNG that next/image renders. Theme documents in Firestore store these paths,
// so the files cannot be renamed to .webp. Widen the pattern if another folder needs it.
const NON_WEBP = /^\/our-shopify-themes\/.+\.(jpe?g|png)$/;

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  );

const files = walk(PUBLIC);
for (const file of files) if (VARIANT.test(file)) rmSync(file);

const manifest = {};
let written = 0;
for (const file of files) {
  const src = "/" + relative(PUBLIC, file).split(sep).join("/");
  const isWebp = src.endsWith(".webp");
  if (!(isWebp || NON_WEBP.test(src)) || VARIANT.test(src) || SKIP.test(src)) continue;
  if (!isWebp && files.includes(file.replace(/\.\w+$/, ".webp")))
    throw new Error(`${src}: a .webp with the same name exists, their variants would overwrite each other`);
  const { width } = await sharp(file).metadata();
  const widths = RUNGS.filter((w) => w < width);
  if (!isWebp) widths.push(width);
  if (!widths.length) continue;
  for (const w of widths) {
    await sharp(file).resize({ width: w }).webp({ quality: 80, effort: 6 }).toFile(file.replace(/\.\w+$/, `-${w}w.webp`));
    written++;
  }
  manifest[src] = widths;
}

writeFileSync(MANIFEST, JSON.stringify(manifest, Object.keys(manifest).sort(), 2) + "\n");
console.log(`${Object.keys(manifest).length} images, ${written} variants -> ${relative(ROOT, MANIFEST)}`);

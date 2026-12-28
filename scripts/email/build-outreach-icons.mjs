/**
 * Builds the feature-card icons of the outreach email (src/lib/email-templates/outreachTemplate.ts):
 * lucide line icons in the email's blue, saved as SVG next to 3x PNG renders in
 * public/email-assets/outreach/. The email uses the PNGs: Gmail and Outlook show no SVG images.
 *
 *   node scripts/email/build-outreach-icons.mjs
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const out = path.join(root, "public/email-assets/outreach");
const lucideDir = path.join(root, "node_modules/lucide-react/dist/esm/icons");

const BLUE = "#3B82F6";
/** Display size in the email, in CSS px; rendered at 3x for retina screens. */
const SIZE = 20;
const ICONS = [
  { file: "icon-photos", lucide: "image" },
  { file: "icon-hours", lucide: "clock" },
  { file: "icon-reviews", lucide: "star" },
];

const attrs = (props) =>
  Object.entries(props)
    .filter(([key]) => key !== "key")
    .map(([key, value]) => `${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}="${value}"`)
    .join(" ");

async function lucideSvg(name) {
  const { __iconData } = await import(pathToFileURL(path.join(lucideDir, `${name}.mjs`)).href);
  const body = __iconData.node.map(([tag, props]) => `<${tag} ${attrs(props)}/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${BLUE}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}

await mkdir(out, { recursive: true });
for (const icon of ICONS) {
  const svg = await lucideSvg(icon.lucide);
  await writeFile(path.join(out, `${icon.file}.svg`), svg);
  await sharp(Buffer.from(svg), { density: 72 * ((SIZE * 3) / 24) })
    .resize(SIZE * 3, SIZE * 3)
    .png({ compressionLevel: 9 })
    .toFile(path.join(out, `${icon.file}.png`));
  console.log(`${icon.file}.svg + ${icon.file}.png (${SIZE * 3}px)`);
}

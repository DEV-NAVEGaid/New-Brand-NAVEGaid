/**
 * Builds the icons of the free theme download email.
 *
 * The icons are authored as SVG (lucide line icons plus three hand-drawn social marks) and saved
 * next to their PNG renders in public/email-assets/theme-download/. The email uses the PNGs:
 * Gmail and Outlook do not display SVG images.
 *
 *   node scripts/email/build-theme-download-icons.mjs
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const out = path.join(root, "public/email-assets/theme-download");
const lucideDir = path.join(root, "node_modules/lucide-react/dist/esm/icons");

const MINT = "#68FFBE";
const WHITE = "#FFFFFF";
const DARK = "#0D1F1F";

/** Display size in the email, in CSS px; PNGs are rendered at 3x for sharp retina display. */
const ICONS = [
  { file: "step-download", lucide: "download", color: MINT, size: 32 },
  { file: "step-upload", lucide: "upload", color: MINT, size: 32 },
  { file: "step-customize", lucide: "paintbrush", color: MINT, size: 32 },
  { file: "arrow", lucide: "arrow-up-right", color: WHITE, size: 24 },
  { file: "help", lucide: "headset", color: MINT, size: 72, stroke: 1.5 },
];

const attrs = (props) =>
  Object.entries(props)
    .filter(([key]) => key !== "key")
    .map(([key, value]) => `${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}="${value}"`)
    .join(" ");

async function lucideSvg(name, color, stroke = 2) {
  const { __iconData } = await import(pathToFileURL(path.join(lucideDir, `${name}.mjs`)).href);
  const body = __iconData.node.map(([tag, props]) => `<${tag} ${attrs(props)}/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}

// Simple solid brand marks, 24x24, in the NAVEGaid dark.
const SOCIAL = {
  linkedin: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><rect width="24" height="24" rx="5" fill="${DARK}"/><rect x="5.5" y="9.5" width="3" height="9" fill="${WHITE}"/><circle cx="7" cy="6.5" r="1.75" fill="${WHITE}"/><path d="M10.5 9.5h2.9v1.3c.5-.9 1.6-1.5 2.9-1.5 2.3 0 3.2 1.4 3.2 3.9v5.3h-3v-4.8c0-1.2-.4-1.9-1.4-1.9-1.1 0-1.6.8-1.6 1.9v4.8h-3z" fill="${WHITE}"/></svg>`,
  instagram: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><rect width="24" height="24" rx="5" fill="${DARK}"/><rect x="5" y="5" width="14" height="14" rx="4" fill="none" stroke="${WHITE}" stroke-width="1.8"/><circle cx="12" cy="12" r="3.2" fill="none" stroke="${WHITE}" stroke-width="1.8"/><circle cx="16.1" cy="7.9" r="1" fill="${WHITE}"/></svg>`,
  youtube: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><rect width="24" height="24" rx="5" fill="${DARK}"/><rect x="4.5" y="7" width="15" height="10" rx="3" fill="${WHITE}"/><path d="M10.6 9.6v4.8l4-2.4z" fill="${DARK}"/></svg>`,
};

async function save(file, svg, size) {
  await writeFile(path.join(out, `${file}.svg`), svg);
  await sharp(Buffer.from(svg), { density: 72 * ((size * 3) / 24) })
    .resize(size * 3, size * 3)
    .png({ compressionLevel: 9 })
    .toFile(path.join(out, `${file}.png`));
  console.log(`${file}.svg + ${file}.png (${size * 3}px)`);
}

/**
 * The shared white logo is drawn on solid black. Its brightness becomes the alpha of a white
 * logo, so it sits cleanly on the NAVEGaid dark header.
 */
async function transparentLogo() {
  const source = path.join(root, "public/email-assets/images/4f867524c09534acc96ed1c75b880958.png");
  const { data, info } = await sharp(source).flatten({ background: "#000000" }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const rgba = Buffer.alloc(info.width * info.height * 4, 255);
  for (let i = 0; i < info.width * info.height; i += 1) rgba[i * 4 + 3] = data[i];
  await sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toFile(path.join(out, "logo-white.png"));
  console.log(`logo-white.png (${info.width}x${info.height})`);
}

await mkdir(out, { recursive: true });
await transparentLogo();
for (const icon of ICONS) await save(icon.file, await lucideSvg(icon.lucide, icon.color, icon.stroke), icon.size);
for (const [name, svg] of Object.entries(SOCIAL)) await save(`social-${name}`, svg, 24);

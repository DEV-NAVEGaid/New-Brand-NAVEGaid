/**
 * Builds the images of the AI readiness email (src/lib/email-templates/monitorlyTemplate.ts) in
 * public/email-assets/ai-readiness/: one score gauge per score, score-0.png … score-100.png, plus score-na.png for a
 * store without one, and the NAVEGaid logo (dark, and white for the teal header) at 2x. The Saleshandy step loads
 * score-{{AI Score}}.png, so the store's score and grade come from the one field the pipeline already fills. The gauge
 * is the report cover's (the engine's report.tsx): the arc fills to the score in the band's colour, the letter grade
 * under it, white on the email's teal panel. Grades and bands are the engine's gradeOf and bandOf, so the two agree.
 *
 * The Monitorly rings in public/email-assets/monitorly stay as they are: emails already sent still load them.
 *
 *   node scripts/email/build-monitorly-scores.mjs
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const out = path.join(root, "public/email-assets/ai-readiness");

/** Display size in the email, in CSS px; rendered at 2x for retina screens. Transparent, for the teal panel. */
const WIDTH = 240;
const HEIGHT = 200;
const SCALE = 2;
const TEAL = "#0D1F1F";
const SAGE = "#BBCABF";
const FONT = "'Segoe UI', Arial, Helvetica, sans-serif";
// The engine's grades and bands (copy.ts gradeOf, bandOf): A 90+, B 80+, C 67+, D 55+, else F; 80+ strong, 55+ fair.
const gradeOf = (score) => (score >= 90 ? "A" : score >= 80 ? "B" : score >= 67 ? "C" : score >= 55 ? "D" : "F");
const bandColor = (score) => (score >= 80 ? "#3DD68C" : score >= 55 ? "#FFB224" : "#FF5A4F");

// A 240° arc around (120,112), r 96, open at the bottom: the report's gauge, scaled to the image.
const ARC = "M36.86 160A96 96 0 1 1 203.14 160";
// Its length (r times 240° in radians): librsvg ignores pathLength, so the dash is in user units.
const ARC_LENGTH = 96 * ((240 * Math.PI) / 180);

function gauge(score) {
  const fill = score === null ? "" : `<path d="${ARC}" stroke-dasharray="${((score / 100) * ARC_LENGTH).toFixed(2)} ${ARC_LENGTH.toFixed(2)}" fill="none" stroke="${bandColor(score)}" stroke-width="16" stroke-linecap="round"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH * SCALE}" height="${HEIGHT * SCALE}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <path d="${ARC}" fill="none" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="16" stroke-linecap="round"/>
  ${score === 0 ? "" : fill}
  <text x="120" y="126" text-anchor="middle" font-family="${FONT}" font-size="64" font-weight="700" fill="#FFFFFF">${score ?? "–"}</text>
  <text x="120" y="150" text-anchor="middle" font-family="${FONT}" font-size="17" font-weight="600" fill="${SAGE}">/100</text>
  <rect x="98" y="158" width="44" height="40" rx="10" fill="${score === null ? "#3A4A4A" : bandColor(score)}"/>
  <text x="120" y="187" text-anchor="middle" font-family="${FONT}" font-size="26" font-weight="700" fill="${TEAL}">${score === null ? "–" : gradeOf(score)}</text>
</svg>`;
}

await mkdir(out, { recursive: true });
for (const score of [...Array.from({ length: 101 }, (_, i) => i), null]) {
  const file = path.join(out, `score-${score ?? "na"}.png`);
  await sharp(Buffer.from(gauge(score))).png({ compressionLevel: 9, palette: true }).toFile(file);
}
// The dark logo for the white email, trimmed and at 2x of the 96x40 the email shows it at.
await sharp(path.join(root, "public/navegaid-shopify-plus-ecommerce-agency-logo.svg"), { density: 300 })
  .trim()
  .resize({ width: 192, height: 80, fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png({ compressionLevel: 9 })
  .toFile(path.join(out, "navegaid-logo.png"));
// The white logo for the teal header, the same size.
await sharp(path.join(root, "public/navegaid-ecommerce-agency-white-logo.svg"), { density: 300 })
  .trim()
  .resize({ width: 192, height: 80, fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png({ compressionLevel: 9 })
  .toFile(path.join(out, "navegaid-logo-white.png"));
console.log(`Wrote score-0.png … score-100.png, score-na.png, navegaid-logo.png and navegaid-logo-white.png to ${out}`);

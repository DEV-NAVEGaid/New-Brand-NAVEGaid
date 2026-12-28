/**
 * Writes the outreach email (src/lib/email-templates/outreachTemplate.ts) to a folder:
 *   saleshandy-step-<lang>.html  the body to paste into that language's Saleshandy sequence step (merge tags, live
 *                                image URLs): en into SALESHANDY_SITES_STEP_ID, de into SALESHANDY_SITES_STEP_ID_DE, ...
 *   preview-<lang>.html          a sample prospect, with images from this checkout's public/ folder
 *
 *   npx tsx scripts/email/build-outreach-email.ts <out-dir> [site-url]
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { OUTREACH_LANGUAGES } from "../../src/lib/email-templates/outreachCopy";
import { outreachEmail, outreachStepHtml } from "../../src/lib/email-templates/outreachTemplate";
import { personalLine } from "../../src/lib/outreach/personalLine";

const [outDir, siteUrl = "https://www.navegaid.com"] = process.argv.slice(2);
if (!outDir) {
  console.error("Usage: npx tsx scripts/email/build-outreach-email.ts <out-dir> [site-url]");
  process.exit(1);
}

async function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  await mkdir(outDir, { recursive: true });

  for (const language of OUTREACH_LANGUAGES) {
    await writeFile(path.join(outDir, `saleshandy-step-${language}.html`), outreachStepHtml(siteUrl, language));

    const sample = outreachEmail({
      businessName: "Rosen Atelier",
      personalLine: personalLine({ rating: "4.8", reviews_count: "1204" } as Parameters<typeof personalLine>[0], language),
      previewUrl: "https://navegaid.github.io/previews/rosen-atelier/",
      siteUrl,
      assetsUrl: pathToFileURL(path.join(root, "public")).href,
      language,
    });
    await writeFile(path.join(outDir, `preview-${language}.html`), sample.html);
    await writeFile(path.join(outDir, `preview-${language}.txt`), `Subject: ${sample.subject}\n\n${sample.text}`);
  }

  console.log(`Wrote saleshandy-step-*.html and preview-*.html/.txt (${OUTREACH_LANGUAGES.join(", ")}) to ${path.resolve(outDir)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

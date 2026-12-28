/**
 * Writes the AI readiness email (src/lib/email-templates/monitorlyTemplate.ts) to a folder:
 *   saleshandy-step-en.html / -de.html  the bodies to paste into the AI readiness sequences' steps
 *                                       (merge tags, live image URLs), one sequence per language
 *   saleshandy-followup-1-en.txt …      the follow-up steps 2 and 3 (plain text, same thread), per language
 *   preview-en.html / -de.html (.txt)   a sample store, with images from this checkout's public/ folder
 *
 *   npx tsx scripts/email/build-monitorly-email.ts <out-dir> [site-url]
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { AI_FOLLOW_UPS, aiReadinessEmail, aiReadinessStepHtml, aiScore } from "../../src/lib/email-templates/monitorlyTemplate";

const [outDir, siteUrl = "https://www.navegaid.com"] = process.argv.slice(2);
if (!outDir) {
  console.error("Usage: npx tsx scripts/email/build-monitorly-email.ts <out-dir> [site-url]");
  process.exit(1);
}

const SAMPLES = {
  en: {
    storeName: "Epionce",
    // The engine's lead line when the AI visibility check ran, as most stores' emails now open.
    personalLine: "We asked AI “Where can I buy skincare serum online with delivery to the United States?” ChatGPT and Perplexity named sephora.com and dermstore.com, not your store.",
  },
  de: {
    storeName: "Der Hundling",
    personalLine: "„PowerBox“ hat eine Bewertung von 4,9 Sternen, die KI-Assistenten aber nicht sehen können.",
  },
} as const;

async function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  await mkdir(outDir, { recursive: true });

  for (const language of ["en", "de"] as const) {
    await writeFile(path.join(outDir, `saleshandy-step-${language}.html`), aiReadinessStepHtml(siteUrl, language));
    for (const [i, followUp] of AI_FOLLOW_UPS[language].entries()) {
      await writeFile(path.join(outDir, `saleshandy-followup-${i + 1}-${language}.txt`), `Day ${followUp.day}, same thread\n\n${followUp.body}\n`);
    }
    const sample = aiReadinessEmail({
      ...SAMPLES[language],
      reportUrl: "https://www.navegaid.com/ai-report/sample",
      score: aiScore("8/12"),
      language,
      siteUrl,
      assetsUrl: pathToFileURL(path.join(root, "public")).href,
    });
    await writeFile(path.join(outDir, `preview-${language}.html`), sample.html);
    await writeFile(path.join(outDir, `preview-${language}.txt`), sample.text);
  }
  console.log(`Wrote saleshandy-step-en/de.html, saleshandy-followup-1/2-en/de.txt and preview-en/de.html (.txt) to ${path.resolve(outDir)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

/**
 * Moves every site published to the old public GitHub Pages repo (DEV-NAVEGaid/previews) to its private link,
 * https://www.navegaid.com/p/<token>/, and can then delete the sites from the repo (docs/private-previews-plan.md).
 *
 *   npx tsx --env-file=.env.local scripts/outreach/migrate-previews.ts                       what it would do
 *   npx tsx --env-file=.env.local scripts/outreach/migrate-previews.ts --apply               move them
 *   ... --apply --take-down hen-and-boar-family-butchers-bristol                              and close that link for good
 *   ... --delete-github                                                                       then empty the repo
 *
 * Needs the production FIREBASE_ADMIN_*, GITHUB_* (Contents read/write on the repo) and, for the sheet's Preview link,
 * SHEET_URL/SHEET_SECRET. Run it once, after the deploy that added /p/ (the links must work before they replace the
 * old ones in drafts and the sheet). Safe to run again: a site already moved is left alone.
 *
 * Sent emails keep their old link, which stops working once the repo is emptied and made private. Their new link
 * starts closed; in the admin, Renew link opens it for 7 days for a lead that answers, and you send them that link.
 */
import { moveToPrivateLink } from "../../src/lib/outreach/pipeline";
import { getPreview } from "../../src/lib/outreach/previews";
import { askForPhotos, deleteGithubSites } from "../../src/lib/outreach/publish";
import { listProspects } from "../../src/lib/outreach/store";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const deleteGithub = args.includes("--delete-github");
const at = args.indexOf("--take-down");
const takeDown = new Set(at >= 0 ? (args[at + 1] ?? "").split(",").filter(Boolean) : []);

const onGithub = (url: string | null) => Boolean(url && /github\.io\//.test(url));

async function main() {
  const all = await listProspects();
  const old = all.filter((p) => onGithub(p.previewUrl));
  for (const id of takeDown) if (!all.some((p) => p.id === id)) throw new Error(`--take-down: no prospect "${id}"`);
  console.log(`${old.length} site(s) on the old GitHub Pages repo.`);

  if (!apply && !deleteGithub) {
    for (const p of old) {
      const what = takeDown.has(p.id) ? "move, link taken down" : p.status === "sent" ? "move, link closed until renewed" : "move, link open";
      console.log(`  ${p.id.padEnd(58)} ${p.status.padEnd(9)} ${what}`);
    }
    console.log("\nNothing changed. Add --apply to move them.");
    return;
  }

  if (apply) {
    let failed = 0;
    for (const p of old) {
      try {
        const r = await moveToPrivateLink(p, { takeDown: takeDown.has(p.id) });
        console.log(`  ${p.id.padEnd(58)} ${r.moved ? `${r.previewUrl}${r.closed ? ` (${r.closed})` : ""}` : r.reason}`);
      } catch (err) {
        failed++;
        console.error(`  ${p.id.padEnd(58)} FAILED: ${err instanceof Error ? err.message : err}`);
      }
    }
    await askForPhotos();
    console.log(failed ? `\n${failed} failed: run again to retry them.` : "\nAll moved. Photos for the email follow in a few minutes.");
    if (failed) process.exitCode = 1;
  }

  if (deleteGithub) {
    // Every site folder goes, those of no prospect too (tests, archived ones): the repo keeps only its workflow.
    // A prospect not moved yet stops it, so no site is lost that isn't kept here.
    const left: string[] = [];
    for (const p of old) if (!(await getPreview(p.id))) left.push(p.id);
    if (left.length) throw new Error(`Not moved yet, so nothing was deleted: ${left.join(", ")}. Run with --apply first.`);
    const { deleted, commitUrl } = await deleteGithubSites("Remove the preview sites: they now live behind private links");
    console.log(deleted ? `Deleted ${deleted} file(s) from the repo: ${commitUrl}` : "Nothing left to delete in the repo.");
    console.log("Next, as DEV-NAVEGaid: Settings > General > Change visibility > Private (the history still holds the sites).");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

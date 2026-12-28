# Content refresh and decay monitoring (task [5] "Create a content refresh and decay monitoring process")

Quarterly review, about 2 hours. First run: 2026-11-17 (results below). Next: mid-February 2027.

## Data

`npm run seo:gsc` now also writes `docs/seo/decay.csv`: every page's Search Console clicks, impressions and average position for the latest 28 days against the 28 days before, with a flag column.

Flags (`scripts/seo/lib/decay.mjs`, tested in `decay.test.mjs`):

| Flag | Rule |
|---|---|
| impressions down | 20+ impressions before and a drop of 30% or more |
| position down | 20+ impressions in both windows and average position 3+ places worse |
| clicks halved | 5+ clicks before and at most half now |

Credentials: `GSC_SERVICE_ACCOUNT_PATH` and `GSC_PROPERTY` in `.env.local` (main checkout). The service account reads the `https://www.navegaid.com/` URL-prefix property.

## Checklist

1. Run `npm run seo:gsc` (about 2 minutes; also refreshes the index status in `gsc-inspection.csv`).
2. Open `decay.csv`. Flagged rows sort to the top.
3. For each flagged page, decide which case it is:
   - **Old URL handing over to a new one.** Unprefixed URLs (`/contact`, `/about`, `/blog/...`) redirect with 308 to `/en/...`. Their impressions moving to the `/en` twin is consolidation, not decay. Check the twin went up; no action.
   - **Real decay** (the page itself lost impressions or position). Go to step 4.
   - **Not indexed any more.** Check `gsc-inspection.csv`; request indexing.
4. For real decay, in this order:
   - Re-read the page against today's facts (`pricing-wizard.ts`, `seoPackages.ts`, legal notice). Update prices, years and claims.
   - Blog posts: refresh the content. The existing posts keep their dates as they are: no "Updated on" line and no newer `updatedAt`, so nothing claims a recent update.
   - Rewrite the meta description if CTR is below 1% on 100+ impressions (`gsc-pages.csv`). Meta-only changes don't need copy review; visible text does.
   - Request indexing in Search Console after the deploy.
5. Re-test AI citations for the refreshed page's topic (prompts in `citation-tracking.md`).
6. Log what changed in the monthly report.

## First run, 2026-11-17

Windows: 2026-10-18 → 2026-11-14 against 2026-09-20 → 2026-10-17.

- Site totals (28 days): 5 clicks / 539 impressions now, 9 clicks / 505 impressions before.
- 8 pages flagged under the final rule (11 before the position rule was tightened). 7 are unprefixed legacy URLs (`/contact`, `/`, `/booking`, `/about`, `/testimonials`, `/legal`, `/blog/best-platform-online-store-development`) handing impressions to their `/en` twins; the 8th is `/en/blog` (below). Their `/en` twins grew (e.g. `/en/contact` 12 → 43, `/en/blog/best-platform-online-store-development` 9 → 167).
- `/en/blog` lost 33% of its impressions, but most of them were Greek-language searches at position 38 to 80. No action.
- **No real decay this quarter.** The site is too young; the useful output is the index list below.

Index status (URL Inspection, 17 Nov): 23 indexed, 22 discovered but not crawled, 3 crawled but not indexed, 2 duplicates, 8 redirects, 2 unknown.

- Not indexed and worth requesting: `/en/seo-package`, `/de/seo-package`, `/de/pricing`, `/en/apps/shopify-qa-scanner`, `/en/blog/ecommerce-conversion-optimization`.
- `/en/blog/shopify-website-cost-usa-2026` is "Duplicate without user-selected canonical": Google last crawled it on 2026-05-26 and still holds the old `/blog/…` URL. The site already 308-redirects and sets the canonical correctly; requesting indexing of the `/en` URL should move it.

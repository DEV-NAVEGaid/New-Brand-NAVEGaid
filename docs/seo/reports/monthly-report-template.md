# NAVEGaid SEO / GEO / AEO report — <Month YYYY>

Prepared <date>. Sources and how to refresh each number are listed under every section.

## 1. Organic search (Search Console)

`npm run seo:gsc`, then read `docs/seo/gsc-pages.csv`, `gsc-queries.csv` and `decay.csv`.

| Metric | This month (28 days) | Previous 28 days | 90 days |
|---|---|---|---|
| Clicks | | | |
| Impressions | | | |
| Non-brand clicks / impressions | | | |
| Pages indexed (of the URLs in `urls.txt`) | | | |

Top non-brand queries (impressions, position):

## 2. Keyword rankings

Positions for the mapped keywords (`keyword-recheck-<date>.md`). Search Console position for the query if it has impressions, else "not ranking".

| Keyword | Page | Position | Change |
|---|---|---|---|

## 3. AI citation presence

Copy the summary from `citation-tracking.md` after the monthly run.

| Engine | Answers | NAVEGaid named | navegaid.com cited | Change |
|---|---|---|---|---|

## 4. AI Overviews and featured snippets

Mapped keywords that show an AI Overview, and whether navegaid.com is cited in it (`serp-intent-<date>.md`).

## 5. Backlinks

Semrush Backlink Analytics: Authority Score, referring domains, new editorial links this month. Status of `backlink-targets-<date>.md` rows.

## 6. Content updates

What changed on the site this month (commits on `main` touching `messages/`, `src/lib/data/blog.ts`, page metadata).

## 7. Conversions (GA4, team)

`generate_lead`, `book_call_intent`, `seo_audit_submitted`, `sqa_report_unlocked` this month, and how many came from organic landing pages.

## 8. Commentary (3 to 5 lines)

What we did, what moved, what's next.

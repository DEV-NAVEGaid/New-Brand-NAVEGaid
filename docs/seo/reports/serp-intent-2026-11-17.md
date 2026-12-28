# SERP intent and AI Overview triggers, 2026-11-17

For task [5] "Explore SERP behaviour and search intent alignment" and task [4] "Optimize for AI Overview and featured snippet triggers". Source: Semrush Keyword Overview (US and DE databases, 17 Nov), top 10 and SERP features per keyword. Raw rows: `../keywords/serp-recheck-2026-11-17.csv`.

## Top 20 mapped keywords

Result types: agency = service pages of agencies · tool = calculators · guide = blog articles · forum = Reddit/Quora · mixed.

| # | Keyword | Mkt | Dominant results | AI Overview | Other features | Intent | Our page | Fit | Action |
|---|---|---|---|---|---|---|---|---|---|
| 1 | shopify development agency | US | agency | yes | sitelinks, reviews, video | commercial | /en | match | Keep home focus; add proof near hero (task [5] CRO) |
| 2 | hire shopify developers | US | agency + forum | yes | reviews, video, forums | commercial | /en | match | One sentence on how hiring works (team OK) |
| 3 | shopify plus development agency | US | agency | yes | sitelinks, reviews | commercial | /en | match, if the Plus tier is confirmed | Owner to confirm the partner tier (entity audit) |
| 4 | shopify web designer | US | agency + social + forum | yes | reviews, video, forums | commercial, freelancer angle | /en | partial | Secondary only |
| 5 | shopify development cost | US | guide + forum | yes | reviews, video, forums | informational | /en/blog/shopify-website-cost-usa-2026 | match | Make sure the post links to /en/pricing near the top |
| 6 | website cost calculator | US | tool | yes | reviews, video | informational → transactional | /en/pricing | match | Calculator answer first in the intro (exists) |
| 7 | website price calculator | US | tool | yes | sitelinks, video | transactional | /en/pricing | match | Same page |
| 8 | web design calculator | US | tool | no | image pack, video | informational | /en/pricing | match | Same page |
| 9 | website packages for small business | US | agency + guide | yes | reviews, video | commercial | /en/pricing | match | Package table already there |
| 10 | web design packages | US | local studios | yes | **local pack** | local | /en/pricing | **mismatch** | Dropped from meta (done) |
| 11 | small business seo packages | US | agency | yes | sitelinks, video | commercial | /en/seo-package | match | Page is **not indexed yet**: request indexing |
| 12 | monthly seo packages | US | agency + Upwork + forum | yes | forums | commercial | /en/seo-package | match | Same |
| 13 | aeo services | US | agency + forum | yes | reviews, video | commercial | /en/seo-package | match | Same |
| 14 | seo retainer | US | guide + forum | yes | sitelinks, video | informational | /en/seo-package | partial | Candidate blog topic: "SEO retainer vs packages" |
| 15 | onlineshop erstellen lassen | DE | agency | yes | reviews, video | commercial | /de | match | Keep |
| 16 | onlineshop agentur | DE | agency | yes | reviews, video | commercial | /de | match | Keep |
| 17 | webdesign preise | DE | agency (price pages) | yes | reviews, video | commercial | /de/pricing | match | /de/pricing is **crawled, not indexed**: request indexing |
| 18 | homepage erstellen lassen kosten | DE | agency + publishers | yes | reviews | informational/commercial | /de/pricing | match | Same |
| 19 | geo optimierung | DE | agency + Wikipedia | yes | sitelinks, video carousel | informational | /de/seo-package (+ GEO post) | partial | The GEO blog post answers the definition; link it from /de/seo-package |
| 20 | seo betreuung | DE | agency | **no** | reviews, video | commercial | /de/seo-package | match | Classic SERP: title and reviews matter most |

## What it means

- **AI Overviews appear on 18 of 20.** Every target page needs a one-sentence answer high on the page (done on pricing and SEO package in task [3]) and an FAQ (task [4] FAQ audit).
- **No featured snippet** showed in any of the 38 checked SERPs. AI Overviews have replaced them for these terms, so format work targets the Overview: a short definition sentence, a price list or a comparison table.
- **Intent mismatches:** "web design packages" and "website design packages" are local; dropped. Everything else matches its page.
- **Biggest blocker isn't format, it's indexing.** `/en/seo-package`, `/de/seo-package` and `/de/pricing` are not in Google's index (Search Console, 17 Nov), so the SEO keywords can't rank yet.

## Format to match (task [4] AI Overview triggers)

| Page | Overview format seen | On the page today | Gap |
|---|---|---|---|
| /en/pricing | short paragraph with price ranges + bullet list | answer-first intro, price list, calculator, FAQ | none in code; FAQ answers are short (see FAQ audit) |
| /en/seo-package | paragraph + plan list | answer-first intro, plan cards, comparison table, 17-question FAQ | page not indexed |
| /en/blog/shopify-website-cost-usa-2026 | paragraph with cost tiers | cost tiers table | Google still holds the old `/blog/…` URL; request indexing of the /en URL |
| /de/seo-package | definition sentence (GEO) | plan cards, FAQ | link to the DE GEO post for the definition |

## Done in code for task [4]

- German heading anchors are readable: "Häufige Gründe" → `#haeufige-gruende` instead of `#h-ufige-gr-nde` (`slugify` in `src/lib/utils/parseMarkdown.tsx`, with a test).

## Team to-dos

1. Search Console → URL Inspection → Request indexing (about 10 a day): `/en/seo-package`, `/de/seo-package`, `/de/pricing`, `/en/blog/shopify-website-cost-usa-2026`, `/en/apps/shopify-qa-scanner`.
2. Spot-check the top 10 in an incognito window (US `&gl=us`, DE `&gl=de`) once a month; Semrush data can be a few weeks old.

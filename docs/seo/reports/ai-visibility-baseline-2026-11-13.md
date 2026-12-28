# AI visibility baseline, 2026-11-13

Second run of the GEO baseline for task [3] "Research how AI tools currently surface navegaid.com". Same prompts as the 2026-11-05 run so the two can be compared. Raw rows are in `ai-citations.csv` (both runs).

## Read this first

- **navegaid.com was offline during this run.** Every URL returned HTTP 402 with Vercel's `DEPLOYMENT_DISABLED` error ("This deployment is temporarily paused") at 04:21 UTC, checked with curl and in a real browser. Googlebot and GPTBot user agents got the same 402.
- It is not known when the pause started. The tests ran between 04:12 and 04:21 UTC.
- Any engine that fetches pages live could not read the site. The price answers below may be worse than normal because of this. Re-run the two brand prompts once the site is back.

## Summary

- **NAVEGaid is named only when asked for by name.** Brand prompts: 6 of 6 answers named it. Category prompts: 0 of 23 answers named it (0 of 13 on 2026-11-05).
- **No engine gave the SEO package prices.** ChatGPT, Perplexity and Gemini all said NAVEGaid does not publish SEO prices. Perplexity quoted them correctly on 2026-11-05, so this is a regression, possibly caused by the outage.
- **For Shopify build prices, engines quote the blog post, not the pricing page.** ChatGPT and Perplexity both used the ranges from `shopify-website-cost-usa-2026` and labelled them market estimates, not NAVEGaid's own prices.
- **Google now shows an AI Overview for the brand search** and it is accurate. It cites navegaid.com, LinkedIn, Instagram and doc.navegaid.com.
- **Google showed an AI Overview on all 8 searches** (4 of 8 on 2026-11-05). This run was signed in, the earlier one was not, so the two counts are not like for like.
- **ChatGPT still says the team is in Indonesia.** It now states it as fact: headquartered in Nicosia, with operations and team members in Indonesia.
- **Gemini is tested for the first time.** It knows the brand, names it a Shopify Plus Partner founded in 2023, and names it in no category answer.

## Results by engine

| Engine | Setup | Tests | Answered | Brand: named | Category: named | navegaid.com cited |
|---|---|---|---|---|---|---|
| ChatGPT | Signed in, free plan, temporary chat | 9 | 8 | 2 of 2 | 0 of 6 | 2 of 8 |
| Perplexity | Logged out | 7 | 7 | 2 of 2 | 0 of 5 | 2 of 7 |
| Google AI Overview | Signed in, `hl=en&gl=us` (DE query `hl=de&gl=de`) | 8 | 8 Overviews | 1 of 1 | 0 of 7 | 1 of 8 |
| Gemini | Signed in, Flash-Lite, temporary chat | 6 | 6 | 1 of 1 | 0 of 5 | 1 of 6 |

## Limits of this test

- **Site outage**, as above.
- **Signed-in accounts.** ChatGPT, Google and Gemini ran in a signed-in browser. Temporary chats keep saved memory out, but ChatGPT still localised three answers to Indonesia and quoted rupiah. Google's results carried a "try without personalization" link.
- **One ChatGPT run was personalised.** The first prompt ran in a normal chat before the switch to temporary chats. It is kept in the CSV and marked.
- **One ChatGPT prompt got no answer** ("How much does a Shopify developer charge to build a store?"). The reply never started.
- **One Gemini answer was cut off** in the capture after three agencies, and that chat was saved to the account history because the temporary-chat switch did not take.
- **Location.** Tests ran from an Indonesian connection. Google showed Jakarta map results under the US query.
- **One snapshot.** AI answers change between runs.

## What each engine got wrong

| Engine | Claim | Reality | Likely cause |
|---|---|---|---|
| ChatGPT | No public price list for SEO packages or Shopify builds | Both are public on `/pricing` and `/seo-package` | Site unreachable during the test, and no page states the prices in one plain sentence |
| ChatGPT | Shopify build ranges are "market estimates", not NAVEGaid prices | The blog post gives ranges; the real starting prices are on `/pricing` | The blog post never says what NAVEGaid itself charges |
| ChatGPT | Operations and team members in Indonesia | Footer and legal page give Nicosia, Cyprus | Third-party profiles and job listings. Owner decision, still open |
| Perplexity | NAVEGaid does not publicly list fixed prices for SEO packages | Three plans with prices are public | Correct on 2026-11-05, wrong today. Outage is the main suspect |
| Gemini | No published SEO pricing; says to request a custom proposal | Three plans with prices are public | Same |

## Who shows up instead

| Topic | Named by AI | Sources cited |
|---|---|---|
| Best agency for small business | Electric Eye, Coalition, Realm, Netalico, Vserve, SPLIT Development, Digital4design, Kinful, Conspire, Ethercycle; SSDC and Myshopagency when localised | Shopify Partner Directory, Clutch, Dribbble, pixelcrayons, Ecommerce Fastlane, agency listicles |
| SEO packages with prices | 1Digital, RedSEO, SEO Return, RIFY, Prism3, Blooming Checkout, Emiquent, Cooper Agency, MoxSEO, PageTraffic, Ecomx | The agencies' own pricing pages, shopexperts, comparison posts |
| Free store audit | AuditZap, StoreTrust, Golden Digital, AIStoreAudit, ShopAudit, URLAudit, Fastero, PageSpeed Insights, Screaming Frog | Tool sites, Shopify App Store, Shopify Community |
| WooCommerce migration | Centangle Global, CartCoders, Mgroup, Shugert, Presta, Turnaround, Mufatech | Agency service pages with a price, Smackcoders, WebyKing |
| Shopify developer cost | No agencies recommended | ECORN, Upwork, Storetasker, Reddit, Quora |
| Shopify shop cost (DE) | No agencies recommended | fusion-agency.de, Ostend Digital, itPortal24, alphanauten, apoio, Unicorn Factory |

## What the cited pages have in common

These patterns showed up in the pages the engines quoted. They are the basis for the "restructure content for AI readability" task.

- **The price is in the first sentence.** The migration page Google quoted opens with one sentence that gives the price, the product limit and the timeline.
- **The price is in the title or meta description.** Several cited SEO pricing pages put "from $X/month" in the title.
- **A "quick answer" or "short answer" line sits under the H1.** Two of the cited cost guides label it that way.
- **The question is the heading and the answer is first-party.** A cited German agency page uses the exact search question as a heading and answers with its own starting price.
- **Tools state their limits as numbers.** The audit tool Google led with says how many checks, how many pages and that no login is needed.
- **Every sentence stands alone.** The quoted lines name the company or the product; none start with "we" or "it".

NAVEGaid has the facts for all of these (three SEO prices, build price from $250, 40-page read-only audit, first 100 products free) but states none of them in a single sentence that names NAVEGaid.

## Changes since 2026-11-05

| Item | 2026-11-05 | 2026-11-13 |
|---|---|---|
| Category answers naming NAVEGaid | 0 of 13 | 0 of 23 |
| Perplexity: SEO prices | Correct | Says none are published |
| Google AI Overview on brand search | None | Shown, accurate |
| Google AI Overview on "shopify seo packages pricing" | None | Shown |
| Google AI Overview on "free shopify store audit" | None | Shown |
| Perplexity "best agencies" prompt | Sign-up wall | Answered |
| Gemini | Not tested | Tested, 6 prompts |
| Live WooCommerce migration post cited | Not live yet | Live, not cited |

## Top fixes, in order

1. **Get the site back online.** Nothing else matters while every URL returns 402.
2. **State prices in plain sentences** on `/seo-package`, `/pricing`, the cost blog post and in `llms.txt` (planned in the content task).
3. **Clutch and DesignRush profiles.** Directories are still the main source for "best agency" answers. Copy is in `offsite-kit.md`.
4. **Publish the Shopify SEO cost post** (brief 4 in `blog-briefs.md`).
5. **Re-run the two brand prompts** a few days after the site is back, then the full set monthly.

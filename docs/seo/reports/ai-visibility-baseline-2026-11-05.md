# AI visibility baseline, 2026-11-05

GEO baseline for task [3] "Research how AI tools currently surface navegaid.com". Raw rows are in `ai-citations.csv`, in the same format for later re-runs.

## Summary

- **NAVEGaid appears only when someone asks for it by name.** It was named in 0 of the 13 category answers.
- **Perplexity knows the prices. ChatGPT doesn't.** Perplexity quoted €350 / €600 / €900 and "from $250" correctly and cited navegaid.com. ChatGPT said no public prices exist.
- **ChatGPT links NAVEGaid to Indonesia**, from job listings on BeBee.
- **Directories and listicles feed the "best agency" answers.** DesignRush, Clutch and Shopify's Partner Directory were all cited. NAVEGaid wasn't found on any of them at the last check (2026-10-22).
- **Competitors with public prices get named.** Asked who publishes SEO prices, ChatGPT listed 6 agencies. NAVEGaid publishes prices and wasn't one of them.

## Results by engine

| Engine | Tests | Answered | Brand: named | Category: named | navegaid.com cited |
|---|---|---|---|---|---|
| ChatGPT (logged out, search on) | 8 | 8 | 2 of 2 | 0 of 6 | 1 of 8 |
| Perplexity (logged out) | 6 | 5 | 2 of 2 | 0 of 3 | 2 of 5 |
| Google AI Overview | 8 | 8 searches, 4 showed an Overview | No Overview for the brand | 0 of 4 Overviews | 0 of 4 |
| Gemini (logged out) | 1 | 0 | Not tested | Not tested | Not tested |

The brand search "navegaid" on Google ranks navegaid.com #1 with sitelinks. In the 7 category searches, NAVEGaid appeared nowhere on the results page.

## Limits of this test

- **Gemini is not tested.** The prompt was sent, but no answer appeared in the app's hidden browser pane.
- **Perplexity hit a sign-up wall** on "best Shopify development agencies", and its logged-out answers were short.
- **Location skews results.** Tests ran from an Indonesian connection. ChatGPT localised answers to Indonesia, including competitors and rupiah prices. Re-run from a US or German connection to see what buyers there see.
- **AI answers change between runs.** Treat this as one snapshot, not a score.
- **Small sample.** This is 23 tests, not the full 25-prompt set on every engine.

## What each engine got wrong

| Engine | Claim | Reality | Fix |
|---|---|---|---|
| ChatGPT | No public price for SEO or Shopify builds | Prices are public on `/en/pricing` and `/en/seo-package` | Prices now lead both pages. Register in Bing Webmaster Tools and request indexing |
| ChatGPT | Rupiah prices from other agencies offered as a benchmark | Unrelated companies | Same fix as above |
| ChatGPT | "Operations in Indonesia", based on job listings | Footer and legal page give Nicosia, Cyprus. Owner to confirm how to describe the team | Owner decision, see `entity-audit.md` |
| ChatGPT | Contact is dev@navegaid.com | Main contact is hello@navegaid.com | It cited doc.navegaid.com, which is out of scope. Noted only |
| Perplexity | Plan called "Full Service / Professional" | The site calls it Professional | "Full Service" isn't in the current site copy, so it's probably from an older crawl. Should clear up by itself |

## Who shows up instead

| Topic | Named by AI | Sources cited |
|---|---|---|
| Best agency for small business | Myshopagency, SSDC, SmartSites, Searchbloom | DesignRush, Clutch, Shopify Partner Directory, PageFly, Digital Agency Network |
| Shopify developer cost | No agencies recommended | Upwork, Praella, Shopify |
| SEO packages with prices | CyberLab.Team, MoxSEO, RIFY, Blooming Checkout, Netalico, Stryde, 1Digital, theStacc | Those agencies' own pricing pages |
| Free store audit | ShopSEO, Store Health, TinySEO, PageSpeed Insights | Vendor sites, Google, Shopify Community |
| WooCommerce migration | Centangle Global, Migrate2Shopify | Six agency sites, Shopify, Smackcoders |
| Shopify shop cost (DE) | No agencies recommended | ostend.digital, digitalheroesco, shopify.com |

## Top fixes, in order

1. **Bing Webmaster Tools.** Import from Search Console. It's free and takes 5 minutes, and the site wasn't registered at the last check. It feeds Copilot. OpenAI doesn't confirm that ChatGPT search uses Bing, so treat that benefit as possible, not certain.
2. **Request indexing** for `/en/seo-package`, `/en/pricing`, `/en/about` and the QA scanner after the next deploy.
3. **Clutch and DesignRush profiles.** They're cited for "best agency" answers. Copy is in `offsite-kit.md`.
4. **Reviews** on Trustpilot (0 at the last check) and Clutch.
5. **Publish the briefed posts.** See `blog-briefs.md`.
6. **Re-run this test monthly** with the prompts in `ai-citations.csv`, and test Gemini by hand.

`llms.txt` was skipped. Nothing in this test shows an engine would read that file.

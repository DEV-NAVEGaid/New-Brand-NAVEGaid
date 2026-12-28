# NAVEGaid SEO / GEO / AEO report — November 2026

Prepared 2026-11-17 from data pulled the same day. Template: `monthly-report-template.md`. GA4 numbers (section 7) and the commentary are for the team to fill in before sending.

## 1. Organic search (Search Console, `https://www.navegaid.com/` property)

| Metric | Last 28 days (18 Oct to 14 Nov) | 28 days before (20 Sep to 17 Oct) | 90 days (17 Aug to 14 Nov) |
|---|---|---|---|
| Clicks | 5 | 9 | 32 |
| Impressions | 539 | 505 | 1,573 |
| Non-brand clicks / impressions | | | 1 / 108 |
| URLs indexed (of 60 in `urls.txt`) | | | 23 (20 on 22 Oct) |

- Almost every click is still a brand search ("navegaid").
- Non-brand impressions come from blog posts: the platform comparison post (`/en/blog/best-platform-online-store-development`, 167 impressions in 28 days, up from 9) and Greek-language "ecommerce search" queries landing on `/en/blog` at positions 38 to 80.
- **Not indexed yet:** `/en/seo-package`, `/de/seo-package`, `/de/pricing`, `/en/apps/shopify-qa-scanner` and 4 English blog posts. Until they are indexed, the mapped SEO and pricing keywords can't rank.

## 2. Keyword rankings

None of the mapped keywords has Search Console impressions yet. The keyword map was applied to page titles and meta on 12 Nov (approved for SEO; Home and Pricing re-checked on 17 Nov, `keyword-recheck-2026-11-17.md`). First ranking data expected in the December report, once the pages above are indexed.

## 3. AI citation presence

| Run | Engines | Category prompts naming NAVEGaid | Brand price question answered correctly |
|---|---|---|---|
| 5 Nov | 4 | 0 of 13 | Perplexity only |
| 13 Nov (site offline) | 4 | 0 of 23 | none |
| 17 Nov (brand only) | 4 | not run | Gemini only |

- AI engines know the brand when asked by name and describe it accurately.
- No engine names NAVEGaid for buyer questions ("best Shopify agency", "Shopify store cost"). They cite Clutch, DesignRush, the Shopify Partner Directory and large agencies' guides.
- ChatGPT still says NAVEGaid publishes no prices and quotes the Upwork gig prices instead. Fix: Bing Webmaster Tools and an Upwork profile update (`ai-visibility-recheck-2026-11-17.md`).

## 4. AI Overviews and featured snippets

- 18 of the 20 mapped keywords show an AI Overview; none shows a featured snippet (`serp-intent-2026-11-17.md`).
- navegaid.com is cited in the AI Overview for the brand search only.

## 5. Backlinks

- Semrush Authority Score 5; 1.7K referring domains, mostly spam networks (41% on `.shop`, `.site`, `.website`); no editorial links.
- Target list of 21 opportunities with templates: `backlink-targets-2026-11-17.md`. Nothing sent yet.

## 6. Content and site updates this month

- 5 Nov: answer-first intros and FAQ answers on pricing and SEO package pages; About facts block; Organization schema (EN and DE).
- 12 Nov: keyword-mapped titles, meta descriptions and meta keywords on Home, Pricing and SEO package pages (EN and DE).
- 13 Nov: German wording fixes, home FAQ, FAQ schema on the tool pages, `llms.txt` key facts.
- 17 Nov:
  - Home and Pricing meta keywords re-mapped.
  - Pricing title changed.
  - Shopify App Store page added to the schema.
  - German heading anchors are readable.
  - The SEO package form now sends a `seo_audit_submitted` event.
  - Search Console decay export added.

## 7. Conversions (GA4, team)

| Event | November | From organic landing pages |
|---|---|---|
| generate_lead | | |
| book_call_intent | | |
| seo_audit_submitted (new 17 Nov; needs its GTM tag) | | |
| sqa_report_unlocked | | |

## 8. Commentary (team)

_3 to 5 lines: what we did, what moved, what's next._

Suggested "next" items:

- Request indexing for the 5 URLs in section 1.
- Set up Bing Webmaster Tools.
- Claim the Clutch and DesignRush profiles.
- Add the GTM tag for `seo_audit_submitted`.

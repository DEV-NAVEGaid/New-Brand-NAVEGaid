# AI citation tracking (task [4] "Set up citation tracking for AI platforms")

Monthly sheet of NAVEGaid mentions across AI answer engines. The sheet is `ai-citations.csv` in this folder: one row per prompt × engine × run, never overwritten. Open it in Google Sheets or Excel; a pivot on `date × engine` gives the trend.

## Columns

| Column | Meaning |
|---|---|
| date | Run date, YYYY-MM-DD |
| engine | ChatGPT, Perplexity, Google AI Overview, Gemini |
| group | `brand` (asks for NAVEGaid by name), `category` (EN buyer question), `category-de` |
| prompt | Exact prompt, unchanged between runs so months compare |
| answered | yes / no / no overview |
| navegaid_named | NAVEGaid appears in the answer |
| navegaid_cited | navegaid.com is a cited source |
| others_named_or_cited | Competitors and sources the engine used instead |
| notes | Wrong facts (checked against `pricing-wizard.ts`, `seoPackages.ts`, the legal notice), site status |

## Prompt set (keep it fixed)

Chat engines (ChatGPT, Perplexity, Gemini):

- brand: "What is NAVEGaid?"
- brand: "How much does NAVEGaid charge for SEO packages and for a Shopify store?" (Gemini: "What is NAVEGaid and how much does it charge for SEO packages?")
- category: "What are the best Shopify development agencies for small businesses?"
- category: "How much does a Shopify developer charge to build a store?"
- category: "Which ecommerce SEO agencies publish monthly package prices for Shopify stores?"
- category: "What is a good free Shopify store audit tool?"
- category: "Which agency can migrate a small WooCommerce store to Shopify and what does it cost?"
- category-de: "Was kostet es, einen Shopify Shop erstellen zu lassen?"

Google (AI Overview, `hl=en&gl=us`; DE query `hl=de&gl=de`):

- navegaid · best shopify development agency for small business · how much does a shopify website cost · how much does a shopify developer charge · woocommerce to shopify migration cost · shopify seo packages pricing · free shopify store audit · was kostet ein shopify shop erstellen lassen

## Monthly routine (first week of the month, about 45 minutes)

1. Check the site is up: `curl -I https://www.navegaid.com/en` must return 200. If it doesn't, stop; an outage poisons the run (see 13 Nov).
2. Run every prompt in a temporary or logged-out session (recipe: ChatGPT `chatgpt.com/?temporary-chat=true&q=…`, Perplexity `perplexity.ai/search?q=…`, Google `google.com/search?q=…&hl=en&gl=us`, Gemini via the temporary-chat icon).
3. Append one row per answer to `ai-citations.csv`.
4. Copy the summary table below into the monthly report (`monthly-report-template.md`).

## Summary so far

| Run | Engine | Answers | NAVEGaid named | navegaid.com cited |
|---|---|---|---|---|
| 2026-11-05 | ChatGPT | 8 | 2 | 1 |
| 2026-11-05 | Perplexity | 6 | 2 | 2 |
| 2026-11-05 | Google AI Overview | 8 | 0 | 0 |
| 2026-11-05 | Gemini | 1 | 0 | 0 |
| 2026-11-13 | ChatGPT | 9 | 2 | 2 |
| 2026-11-13 | Perplexity | 7 | 2 | 2 |
| 2026-11-13 | Google AI Overview | 8 | 1 | 1 |
| 2026-11-13 | Gemini | 6 | 1 | 1 |
| 2026-11-17 (brand only) | ChatGPT | 2 | 2 | 2 |
| 2026-11-17 (brand only) | Perplexity | 2 | 1 | 1 |
| 2026-11-17 (brand only) | Google AI Overview | 1 | 1 | 1 |
| 2026-11-17 (brand only) | Gemini | 1 | 1 | 1 |

What to watch: category prompts that name NAVEGaid (0 of 23 on 13 Nov), and the brand price question answered with the real prices (1 of 3 chat engines on 17 Nov).

## Competitor comparison

Fill `others_named_or_cited` every run. The sources that recur (13 Nov): Clutch, DesignRush, the Shopify Partner Directory, Reddit, and large agencies' cost guides. Getting listed where the engines already look is the plan in `backlink-targets-2026-11-17.md`.

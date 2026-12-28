# AI visibility re-check, 2026-11-17 (task [3] "Research how AI tools currently surface navegaid.com")

The 2026-11-13 run happened while the site was offline (Vercel 402), so the two brand prompts were re-run today with the site up (`curl -I https://www.navegaid.com/en` → 200 before the run). Same prompts, same engines, same setup as `ai-visibility-baseline-2026-11-13.md`. Rows are appended to `ai-citations.csv`.

## Setup

- Claude in Chrome, 2026-11-17 around 03:15 UTC.
- ChatGPT: signed in, free plan, temporary chat.
- Perplexity: logged out.
- Google: signed in, `hl=en&gl=us`.
- Gemini: signed in, temporary chat, model shown as "Hydrogen".

## Results

| Engine | "What is NAVEGaid?" | Price question | Change since 13 Nov |
|---|---|---|---|
| ChatGPT | Accurate, cites navegaid.com | **Still wrong**: "no public SEO price table" | None. Now also quotes the Upwork gigs ($45 / $145 / $245) as a price reference |
| Perplexity | Accurate, cites navegaid.com | Not answered: sign-up wall after the first logged-out prompt | Not comparable |
| Google AI Overview | Accurate, cites navegaid.com, LinkedIn, the Shopify App Store developer page, doc.navegaid.com | n/a (brand search only) | App Store developer page now cited |
| Gemini | Accurate | **Fixed**: EUR 350 / 600 / 900 excl. VAT, plus the $150 SEO setup add-on | Fixed: on 13 Nov it said no SEO prices were published |

## Findings

- **The 13 Nov price errors were partly the outage.** Gemini now reads the SEO prices from the site. ChatGPT still doesn't.
- **ChatGPT's search doesn't reach the pricing or SEO package pages.** It cites the cost blog post and the Upwork profile instead. ChatGPT search leans on Bing's index; a `site:navegaid.com` check on Bing hit a CAPTCHA, so Bing indexing is unverified.
- **The Upwork profile is now an entity source.** ChatGPT and Perplexity both repeat its wording: "German-founded", "serving DACH and UK merchants", plus its gig prices. That conflicts with the site (registered in Nicosia, Cyprus) and confuses the price answer.
- **ChatGPT and Gemini still mention Indonesia.** The source is the job listings found in the 5 Nov run.
- **Google's AI Overview is accurate** and quotes on-site claims ("200+ projects", "+28% conversion rate uplift").

## Fixes, in order

1. **Bing Webmaster Tools (team, free).** Import the property from Search Console, submit `https://www.navegaid.com/sitemap.xml`, then URL-inspect `/en/pricing` and `/en/seo-package`. This is the most likely reason ChatGPT misses the prices. It needs a login, so the team does it.
2. **Upwork profile (team).** Align the overview with the site: legal name, Nicosia registration, link to `/en/pricing`. Either drop "German-founded" or make the site say the same. The gig prices are design gigs; label them so they don't read as the build price list.
3. **Job listings (owner).** Decide how the remote team is described, then keep job boards consistent (open since `entity-audit-2026-11-05.md`).
4. **Re-run monthly.** Use the full prompt set in `citation-tracking.md`. Perplexity needs a logged-in account, or one prompt per fresh session, to get past the sign-up wall.

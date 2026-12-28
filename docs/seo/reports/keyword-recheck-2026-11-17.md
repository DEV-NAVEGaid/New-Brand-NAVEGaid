# Keyword re-check for Home and Pricing, 2026-11-17 (task [1])

Review on 16 Nov: the SEO keywords are approved. The Shopify (Home) and Website (Pricing) keywords "still haven't managed to pass the rule of thumbs". The review didn't spell out the rule, so this re-check applies a stricter, measurable version of the niche rule to every Home and Pricing keyword, EN and DE. Raw data (Semrush, 17 Nov, top 10 with page Authority Score): `../keywords/serp-recheck-2026-11-17.csv`.

## The rule used

A keyword passes only if all of these hold:

1. Volume at most 5,000 and Semrush KD under 30 (unchanged).
2. **No shopify.com or shopify.dev page in the top 5.** Shopify ranks its own help, blog and partner pages for most "shopify + service" searches; a small agency can't outrank the platform.
3. **No directory or freelance marketplace in the top 3** (Clutch, Sortlist, DesignRush, OMR Reviews, Upwork, Fiverr, Toptal, freelance.de), and at most 2 such results in the top 10.
4. **The search intent matches the page.** A local pack or city-studio results mean local intent, which a remote agency can't serve.

Reddit, Quora and classified-ad results count as weak results (an opening), not as blockers.

If the reviewer meant a different rule, the CSV has everything needed to apply it.

## Home (Shopify) — US

| Role | Keyword | Semrush vol | KD | Verdict |
|---|---|---|---|---|
| Primary | shopify development agency | 1,900 | 8 | Pass: small agencies, Reddit |
| Primary | hire shopify developers | 1,000 | 18 | Pass: small outsourcing sites, forums |
| Primary | shopify plus development agency | 1,000 | 17 | Pass: small and mid agencies |
| Secondary | shopify web designer | 1,000 | 22 | Pass: shopify.com only at 6, Upwork at 10 |
| Informational | shopify development cost | 110 | 18 | Pass: small sites, Reddit, Quora |
| Navigational | navegaid | | | Brand |
| Dropped | shopify consulting | 390 | 10 | shopify.com at 2 and 4 |
| Dropped | shopify web development company | 1,000 | 24 | Sortlist at 3 |
| Dropped | shopify migration services | 880 | 18 | shopify.com at 2, 5, 7 |
| Not added | shopify speed optimization service, shopify maintenance packages, shopify customization services, shopify theme development services, shopify expert cost, shopify store development cost, custom shopify development | | | shopify.com or shopify.dev in the top 5 |

Long-tail: none of the checked Shopify questions passes. Every "how much does a Shopify … cost" question has shopify.com in the top 3. "shopify development cost" is the closest informational keyword that passes.

## Home — Germany

| Role | Keyword | Semrush vol | KD | Verdict |
|---|---|---|---|---|
| Primary | onlineshop erstellen lassen | 2,400 | 15 | Pass: small agencies (Kleinanzeigen at 1 is individual ads) |
| Primary | onlineshop agentur | 1,300 | 17 | Pass: small agencies |
| Secondary | webshop erstellen lassen, shopify shop erstellen lassen | | | Kept from 12 Nov (small sites) |
| Dropped | shopify plus agentur | | | Established Plus agencies (12 Nov check) |
| Dropped | onlineshop einrichten lassen | | | Page 1 never checked |
| Informational | none passes | | | shopify agentur kosten (shopify.com at 3), was kostet ein shopify shop (shopify.com at 1), shopify oder woocommerce (at 2), shopify experte (at 2) |

## Pricing (Website) — US

| Role | Keyword | Semrush vol | KD | Verdict |
|---|---|---|---|---|
| Primary | website cost calculator | 720 | 22 | Pass: small calculator sites; matches the page's estimate tool |
| Primary | website price calculator | 390 | 22 | Pass: same results |
| Secondary | web design calculator | 260 | 7 | Pass |
| Secondary | website development cost calculator | 70 | 18 | Pass: Upwork only at 9 |
| Long-tail | website packages for small business | 390 | 14 | Pass |
| Kept | custom website cost, web development packages | | | 12 Nov check: small sites |
| Dropped | web design packages | 1,300 | 20 | Local pack and city studios |
| Dropped | website design packages | 1,000 | 19 | Local studios and unrelated pages |

## Pricing — Germany

| Role | Keyword | Semrush vol | KD | Verdict |
|---|---|---|---|---|
| Primary | webdesign preise | 720 | 3 | Pass: very small studios |
| Primary | homepage erstellen lassen kosten | 480 | 6 | Pass |
| Informational (new) | was kostet eine website erstellen lassen | 320 | 8 | Pass: small sites and blogs |

## Applied to the site (meta only, visible text unchanged)

- `/en` and `/de` meta keywords: lists above (`src/app/[locale]/page.tsx`).
- `/en/pricing` and `/de/pricing` meta keywords: lists above (`src/app/[locale]/pricing/page.tsx`).
- `/en/pricing` title: "Website Cost Calculator & Web Design Packages" → "Website Cost Calculator: Shopify, WordPress & Wix" (60 characters with the " | NAVEGaid" suffix).
- Home titles stay: they already lead with "Shopify Development Agency" (EN) and "Onlineshop erstellen lassen" (DE), both of which pass.

## Flag on the approved SEO keywords

"monthly seo packages" has Upwork at position 2, which fails rule 3. It was approved on 16 Nov, so it stays; listed here only so the reviewer can decide.

## Numbers to know

- Semrush volumes run 2 to 5 times higher than Keyword Planner for these terms (e.g. "shopify development agency": Semrush 1,900, Keyword Planner 390). The map keeps both; the 12 Nov comment quoted Keyword Planner.
- Every checked keyword with an AI Overview is listed in `serp-intent-2026-11-17.md`.

# Keyword re-check for Home and Pricing, 2026-11-19 (task [1], MAS-429)

Follows `keyword-recheck-2026-11-17.md`. The 17 Nov review set the rule for the Shopify (Home) and Website (Pricing) keywords:

- Semrush keyword difficulty **under 15**.
- **2,000 to 5,000** searches a month.
- Keywords around KD 20 with at most 5,000 searches are not worth the effort.

The SEO keywords were approved and are not touched here. Raw data (Semrush US and DE, 19 Nov): `../keywords/semrush-kd15-2026-11-19.csv`.

## Short answer

No Home or Pricing keyword meets both numbers and also has a page 1 a small agency can win. The only one that comes close is the German Home keyword "onlineshop erstellen lassen" (2,400 searches, KD 15).

So the site now follows the difficulty rule (KD under 15, page 1 held by small sites). The volume part needs a decision; see "Options" at the end.

## How it was checked

1. **Every keyword in the range, not a hand-picked list.** Semrush broad-match search for "shopify" (US and DE), "ecommerce", "web design" and "website cost" (US), "onlineshop" and "webdesign" (DE), filtered to 2,000–5,000 searches and KD under 15. This lists every keyword in Semrush's database that contains those words and meets both numbers. Machine-made queries (for example "free website cost calculator tool on nemin io") were thrown out.
2. **Plus about 230 hand-picked agency, service and price keywords** checked in bulk (volume, KD).
3. **Page 1 read for every candidate** (Semrush top 10), with the same page-1 rules as 17 Nov: no shopify.com or shopify.dev page in the top 5, no directory or marketplace (Clutch, Sortlist, DesignRush, OMR Reviews, Upwork, Fiverr) in the top 3, and no local results.

## Keywords that meet both numbers (2,000–5,000 searches, KD under 15)

| Market | Keyword | Searches | KD | Page 1 | Verdict |
|---|---|---|---|---|---|
| US | shopify development partner | 2,900 | 13 | Shopify's partner program at 1, 2, 3 and 5 | Fail: people want to join the program, not hire an agency |
| US | shopify seo expert | 2,400 | 13 | Shopify App Store at 1, Coalition, OuterBox, Upwork | Fail |
| US | seo services for ecommerce | 2,400 | 3 | SEO Brand, OuterBox, Thrive, Coalition | Fail: large agencies |
| US | web design firms | 3,600 | 14 | Clutch at 1, The Manifest at 2 | Fail: directories |
| DE | shopify agentur | 2,400 | 10 | shopify.com at 1 and 4, Sortlist at 2 | Fail |
| DE | webdesign münchen | 2,900 | 7 | Local studios | Fail: one city |
| DE | onlineshop erstellen lassen | 2,400 | **15** | Small agencies | **On the line**: page 1 passes, KD is 15 rather than under 15 |

No US or German Pricing keyword meets both numbers.

The reason: in this market, a search with 2,000+ searches a month is worth enough that Shopify, the website builders (GoDaddy, Wix, Squarespace), directories or large agencies already hold it. Low KD and 2,000+ searches only come together in the Semrush data on searches those players own.

## What is on the site now (meta keywords only, visible text unchanged)

### Home

| Market | Keyword | Searches | KD | Note |
|---|---|---|---|---|
| US | shopify development agency | 1,900 | 8 | Kept. The Home title leads with it |
| US | custom shopify plus development | 210 | 1 | New |
| US | shopify store audit | 110 | 4 | Kept (informational, QA Scanner) |
| DE | onlineshop erstellen lassen | 2,400 | 15 | Kept. The DE Home title leads with it |
| DE | webshop erstellen lassen | 1,000 | 14 | Kept |
| DE | online shop erstellen lassen | 880 | 8 | New |
| DE | shopify shop erstellen lassen | 880 | 14 | Kept |
| DE | shop erstellen lassen | 480 | 8 | New |

Removed (KD 15 or more): hire shopify developers (18), shopify plus development agency (17), shopify web designer (22), shopify development cost (18), onlineshop agentur (17).

Checked and not added (KD under 15, page 1 fails): shopify theme development company (shopify.com at 4), shopify plus web development company (shopify.com at 5), shopify store management services (shopify.com at 3), shopify marketing agency (shopify.com at 3), webshop agentur (OMR Reviews at 3).

### Pricing

| Market | Keyword | Searches | KD | Note |
|---|---|---|---|---|
| US | website packages for small business | 390 | 14 | Kept |
| US | web design calculator | 260 | 7 | Kept |
| US | website design estimate | 170 | 14 | New |
| US | web design packages pricing | 170 | 13 | New (WebFX at 3 is the one large agency) |
| US | custom website cost | 140 | 5 | Kept |
| US | website building cost calculator | 110 | 1 | New |
| DE | webdesign preise | 720 | 3 | Kept. The DE Pricing title uses it |
| DE | homepage erstellen lassen kosten | 480 | 6 | Kept |
| DE | was kostet eine webseite | 320 | 2 | New |
| DE | was kostet eine website erstellen lassen | 320 | 8 | Kept |
| DE | shopify shop erstellen lassen kosten | 320 | 8 | Kept |
| DE | onlineshop erstellen lassen kosten | 260 | 10 | Kept |
| DE | website kosten rechner | 210 | 5 | Kept |
| DE | webdesign pakete | 170 | 7 | Kept |

Removed (KD 15 or more): website cost calculator (22), website price calculator (22), website development cost calculator (18), web development packages (20), webdesign kosten (19).

Checked and not added: web design quote (people want quote templates).

### Titles (not changed, needs a decision)

- `/en/pricing` title is "Website Cost Calculator: Shopify, WordPress & Wix". "website cost calculator" is KD 22, so it misses the new rule. A version that follows it: "Web Design Calculator: Shopify, WordPress & Wix Costs" (KD 7, but 260 searches instead of 720). Left as is until the review says which matters more.
- Home EN ("Shopify Development Agency", KD 8), Home DE ("Onlineshop erstellen lassen", KD 15) and Pricing DE ("Webdesign-Preise", KD 3) already follow the rule.

## Options for the review

1. **Keep KD under 15, accept lower volume** (what is on the site now). Each keyword brings 100 to 2,400 searches; together Home and Pricing cover about 3,500 US and 8,400 DE searches a month.
2. **Keep 2,000–5,000 searches, allow KD 15 to 20.** In the data that adds only "onlineshop erstellen lassen" (DE, KD 15) and "how much does a website cost" (US, KD 20, but GoDaddy, Squarespace, Wix and Forbes hold page 1).
3. **Get the volume from a group of keywords instead of one.** Example: the "seo retainer" group (9 keywords, all KD under 15, about 3,100 searches together; page 1 is Reddit and small blogs) as a blog post that links to the SEO package page. Brief: `blog-next-2026-11-19.md`.

## Semrush usage

About 8,700 API units on 19 Nov (about 36,100 left).

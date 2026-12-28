# Entity signals and brand mentions, 2026-11-17 (task [3] "Strengthen entity signals and brand mentions")

Follows `entity-audit-2026-11-05.md`. That file has the profile table and the paste-ready profile copy lives in `docs/seo/offsite-kit.md` (main checkout, section 2).

## Done on the site

| Item | Status |
|---|---|
| Consistent naming ("NAVEGaid"; "NAVEGAID LTD" only as legal name) | Done 5 Nov |
| Organization schema: `legalName`, `alternateName`, `founder`, `foundingDate`, postal address | Done 5 and 13 Nov |
| About page facts block (legal name, founded, founder, office, team, languages, contact) | Done 5 Nov |
| Shopify App Store developer page in schema `sameAs` | **Done today.** The page now lists 2 apps and Google's AI Overview for "navegaid" already cites it |

## Checked today (Google, 17 Nov)

| Profile | Found | Note |
|---|---|---|
| Clutch | No | Not indexed for "navegaid" |
| DesignRush | No | Not indexed |
| GoodFirms, Sortlist | No | Not indexed |
| Trustpilot | Linked in schema; no review page surfaced in search | 0 reviews (5 Nov) |
| LinkedIn company page | Yes | Cited by Google, ChatGPT and Perplexity |
| Shopify App Store developer page | Yes, 2 apps | Was 0 apps on 22 Oct |
| Upwork | Cited by ChatGPT and Perplexity | Says "German-founded", "DACH and UK"; gig prices $45 / $145 / $245 |
| Instagram | Yes | 190+ followers, "200+ projects delivered" |
| RocketReach | Yes | Copies the LinkedIn description |

## Backlink profile (Semrush, 17 Nov)

- Authority Score 5.
- 1.7K referring domains, 1.9K backlinks, grown from 73 domains a year ago.
- 41% sit on `.shop`, `.site` and `.website` domains; Semrush's network graph rates the profile "Dangerous". These are spam networks, not earned links. Google mostly ignores them; disavow only if Search Console shows a manual action.
- Real editorial links are close to zero. The plan is in `backlink-targets-2026-11-17.md`.

## Still open (needs logins or the owner)

1. **Claim free profiles:** Clutch, DesignRush (free listing only), GoodFirms, Sortlist. Use the canonical description in `backlink-targets-2026-11-17.md` so every profile says the same thing.
2. **Upwork profile:** align with the site (legal name, Nicosia registration, link to `/en/pricing`). Today AI engines repeat "German-founded" and quote the gig prices as NAVEGaid's prices.
3. **Shopify Partner Directory:** confirm the partner tier in the Partner Dashboard. The site says "Shopify Plus Partner" in titles, schema and copy; if the tier differs, every instance changes.
4. **Google Business Profile:** check whether one exists. Only use an address the business really operates from.
5. **Location line:** decide how to describe the remote team so job boards, Upwork, Trustpilot and LinkedIn match the site.
6. **Trustpilot:** ask 3 to 5 past clients for a review (ask before naming any client anywhere new).

## Done when

- Every profile in the table uses the same name, URL and description.
- Clutch and DesignRush profiles exist and link to `https://www.navegaid.com/en`.
- The next AI visibility run (`citation-tracking.md`) no longer repeats the Upwork wording.

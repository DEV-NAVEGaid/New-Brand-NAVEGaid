# Entity audit (2026-11-05)

> Snapshot from 5 Nov, kept for history. Since then the postal address went into the Organization schema (13 Nov) and the App Store page into `sameAs` (17 Nov). Current status: `entity-offsite-2026-11-17.md`.

For task [3] "Strengthen entity signals and brand mentions". Profile rows marked (10-22) come from the last check in `seo-research-2026-10-14.md` and were not re-checked today. Paste-ready profile copy is in `offsite-kit.md`, section 2.

## Done on the site

- Brand spelling checked across code and copy: "NAVEGaid" everywhere, and "NAVEGAID LTD" only as the legal name.
- Organization schema now has `legalName`, `alternateName` and `founder`.
- About page has a new "NAVEGaid at a glance" block: legal name, founded, founder, registered office, team, clients, languages, contact.

## Profiles

| Profile | Status | Problem | Fix | Who |
|---|---|---|---|---|
| Clutch | Not found (10-22) | Cited in AI "best agency" answers | Claim a free profile, ask clients for reviews | You |
| DesignRush | Not found (10-22) | Cited in Google's AI Overview | Free listing only, skip paid placement | You |
| Shopify Partner Directory | 404 (10-22) | The site says "Shopify Plus Partner" but this can't be verified | Check the Partner Dashboard for the tier and any invitation | Owner |
| Google Business Profile | Unknown | Needs an account login to check, and a remote business may not qualify | Check it exists. Only use an address the business really operates from | Owner |
| Trustpilot | 0 reviews, says Germany (10-22) | Location differs from the footer | Change it to the agreed location, ask for reviews | Owner |
| LinkedIn | No HQ listed (10-22) | Missing location | Add the agreed location | Owner |
| Shopify App Store developer page | 0 apps shown (10-22) | ProductSpin AI and Metaflow listings were unavailable | Check their status. Not added to schema `sameAs` for this reason | Owner |
| BeBee and job boards | Seen by ChatGPT today | Job listings link NAVEGaid to Jakarta | Decide how to describe the team, then keep listings consistent | Owner |

## Decisions needed from the owner

1. **Official location.** The site says Nicosia, Cyprus. Trustpilot says Germany. LinkedIn says nothing. ChatGPT adds Jakarta from job listings. Schema `address` stays out until this is settled.
2. **"Shopify Plus Partner".** It's in titles, schema and page copy, carried over from existing wording. If the actual tier is different, every instance needs to change.
3. **Founder name.** The site shows first names only. A full name would make a stronger entity signal, if the founder agrees.

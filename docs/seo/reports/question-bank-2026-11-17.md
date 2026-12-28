# Question bank, 2026-11-17

AEO task: compile real client questions for FAQ and answer-optimized pages. Sources: Search Console export (22 Jul to 19 Oct 2026), public web search, existing FAQs in messages/en.json and messages/de.json, apps copy files.

Limits: no Fiverr, email or call access. Web search did not surface actual Reddit threads; Reddit and Community rows reflect topics seen in public guides and forum threads, phrased as a client would ask, not verbatim. PAA rows are typical 'People also ask' style questions, not captured from live SERPs. The Search Console export is almost all brand queries; only a handful are topical, so GSC supplies 4 rows. Rows tagged 'needs team' lack a repo fact.

## Summary

Rows: 37. Mapped to an existing page: 35. New page: 2. Status: already answered 19, thin answer 14, new 4.

By intent

| Intent | Rows |
|---|---|
| cost | 11 |
| SEO | 8 |
| platform choice | 5 |
| process | 4 |
| AI search | 3 |
| apps | 3 |
| trust | 2 |
| timeline | 1 |

By target page

| Target | Rows |
|---|---|
| /en/pricing | 8 |
| /en/seo-package | 7 |
| /en/contact | 5 |
| /en/apps/shopify-qa-scanner | 3 |
| /en | 2 |
| /en/blog/best-platform-online-store-development | 2 |
| new page | 2 |
| /de/pricing | 2 |
| /en/blog/is-shopify-worth-it-small-business-usa-2026 | 1 |
| /en/blog/woocommerce-to-shopify-migration-seo | 1 |
| /en/blog/generative-engine-optimization-geo-ecommerce-ai-search | 1 |
| /en/apps/product-optimizer | 1 |
| /en/blog/ecommerce-website-not-generating-sales | 1 |
| /de/contact | 1 |

### Add first (5)

1. How long does it take to build a Shopify store? Highest-intent gap; today only Wix has day counts.
2. Shopify or WooCommerce, and Shopify or Wix? Existing answer is generic; add decision criteria.
3. How do I get my Shopify store recommended by ChatGPT? Differentiator, GEO impressions already in Search Console, current answer is a definition only.
4. Will I lose my rankings when I migrate to Shopify? A blog post exists, but no FAQ-level answer on the contact or pricing page.
5. What do I get for EUR 350 a month? Answers the 'is monthly SEO worth it' doubt with the plan's actual deliverables.

## Question bank

| # | Question | Source | Intent | Stage | Target page | Answer fact and source file | Status |
|---|---|---|---|---|---|---|---|
| 1 | How much does it cost to have a Shopify store built? | PAA | cost | considering | /en/pricing | Starts at $250; extra page $100, extra app $15; import $50/$100/$200 by catalog size. messages/en.json PricingFAQ[1], src/lib/data/pricing-wizard.ts | already answered |
| 2 | How much does a Shopify developer charge? | PAA / Reddit | cost | considering | /en/pricing | Fixed price per build, not hourly; custom code quoted per project. messages/en.json PricingFAQ[0] | already answered |
| 3 | How much does a WordPress / WooCommerce store cost? | PAA | cost | considering | /en/pricing | From $200; extra page $120, extra plugin $20; import $70/$150/$300. messages/en.json PricingFAQ[2] | already answered |
| 4 | How much does a Wix website cost? | PAA | cost | considering | /en/pricing | Basic $200 (5 pages, 2-3 days), Standard $300 (6-10 pages, 5-7 days), Premium $500 (7-10 days). messages/en.json PricingFAQ[3] | already answered |
| 5 | Is it a fixed price or do you bill by the hour? | Reddit | cost | considering | /en/pricing | Fixed price for the build; scope changes discussed before proceeding. messages/en.json PricingFAQ[0],[8]. Answer sits inside other questions, no standalone item | thin answer |
| 6 | What costs extra that is not in the quote (apps, plugins, add-ons)? | Existing FAQ gap | cost | considering | /en/pricing | Add-ons: SEO setup $150, speed $100, analytics $75, app integrations $125; third-party licences extra. messages/en.json PricingFAQ[5],[9]. No list of what the base price excludes | thin answer |
| 7 | Do I also pay Shopify a monthly fee on top of the build? | PAA | cost | aware | /en/pricing | Not in repo. Needs team (do not quote Shopify plan prices from memory) | new |
| 8 | How much does it cost to import 500 products? | Community | cost | ready | /en/pricing | Shopify import $100 for 100-1,000 products ($50 up to 100, $200 above 1,000). messages/en.json PricingFAQ[1] | already answered |
| 9 | Can you build custom features, and how are they quoted? | Community | cost | ready | /en/contact | Custom code has no fixed price; describe it to the AI assistant for an estimate, then discuss with the team. messages/en.json PricingFAQ[4], ContactPage.faq[8] | already answered |
| 10 | How long does it take to build a Shopify store? | PAA | timeline | considering | /en/contact | Only Wix days are stated (2-10); Shopify says 'a few days for simple stores', no figure. messages/en.json PricingFAQ[10], ContactPage.faq[3]. Real ranges: needs team | thin answer |
| 11 | What is the process from first call to launch? | PAA | process | aware | /en | 4 steps: Discovery, Design and Build, Review and Refinement, Launch (messages/en.json HowItWorks). Not yet in any FAQ | new |
| 12 | Shopify or WooCommerce: which is better for a small shop? | PAA / Reddit | platform choice | aware | /en/blog/best-platform-online-store-development | Contact FAQ gives a generic one-paragraph answer; NAVEGaid builds on both. ContactPage.faq[1], blog.ts. When we advise which: needs team | thin answer |
| 13 | Shopify or Wix for a small business? | PAA | platform choice | aware | /en/contact | Wix is 'simple and fast' per ContactPage.faq[1]; Wix packages in pricing-wizard.ts. No criteria for moving to Shopify | thin answer |
| 14 | Is Shopify worth it for a small business? | PAA / Community | platform choice | aware | /en/blog/is-shopify-worth-it-small-business-usa-2026 | Blog post exists by slug (src/lib/data/blog.ts); body not reviewed here, verify it answers in the first paragraph | already answered |
| 15 | How do website builders compare for international businesses? | GSC | platform choice | considering | /en/blog/best-platform-online-store-development | GSC: 1 impression, pos 1.0 on this post. Markets and shipping setup is in the Shopify base price (pricing-wizard.ts) | thin answer |
| 16 | Which platforms do you build on? | Existing FAQ gap | platform choice | considering | /en | Shopify and Shopify Plus, WordPress/WooCommerce, Wix, Webflow, custom code. HomeFAQ[3] | already answered |
| 17 | Can you move my WooCommerce or Wix store to Shopify? | PAA / Community | process | considering | /en/contact | Yes: products, pages, images; import priced in the calculator. messages/en.json PricingFAQ[11], ContactPage.faq[4] | already answered |
| 18 | Will I lose my Google rankings when I migrate to Shopify? | Reddit / Community | SEO | considering | /en/blog/woocommerce-to-shopify-migration-seo | Migration SEO is a Custom plan case (SeoPackagePage.faq[15]); post exists by slug. FAQ-level answer with redirect facts missing | thin answer |
| 19 | How much does Shopify SEO cost per month? | PAA | SEO | considering | /en/seo-package | EUR 350 / 600 / 900 excl. VAT; src/lib/data/seoPackages.ts, SeoPackagePage.faq[0] | already answered |
| 20 | How long until I see SEO results? | PAA / Reddit | SEO | considering | /en/seo-package | Measurable movement typically 3-6 months. SeoPackagePage.faq[12] | already answered |
| 21 | Is a monthly SEO package worth it for a small shop, and what do I get for EUR 350? | Reddit | SEO | considering | /en/seo-package | Essential: audit, Core Web Vitals, Search Console, 5 pages/month, no content writing, monthly report (seoPackages.ts, faq[4]). Proof/examples: needs team | thin answer |
| 22 | Do you guarantee rankings? | PAA / Reddit | trust | considering | /en/seo-package | No guarantee; plan work listed plus monthly report. SeoPackagePage.faq[16] | already answered |
| 23 | What is the minimum contract and can I cancel? | Existing FAQ gap | SEO | ready | /en/seo-package | Essential and Professional 3 months, Enterprise 6, 30 days cancellation notice. seoPackages.ts, faq[14] | already answered |
| 24 | Are the backlinks safe, and what kind are they? | Reddit | SEO | considering | /en/seo-package | Professional: social signals, directories, press releases; Enterprise: outreach. faq[6]. Link quality standard: needs team | thin answer |
| 25 | What is the difference between SEO, AEO and GEO? | PAA | AI search | aware | /en/seo-package | Defined in SeoPackagePage.faq[2]; AEO/GEO work is in Enterprise only | already answered |
| 26 | How do I get my Shopify store recommended by ChatGPT or Perplexity? | PAA / Community | AI search | considering | /en/blog/generative-engine-optimization-geo-ecommerce-ai-search | Enterprise adds AI visibility work and AI citation tracking (seoPackages.ts). No how-to FAQ, no guarantee wording. Method: needs team | thin answer |
| 27 | Does GEO work for beauty and fashion stores? | GSC | AI search | aware | new page | GSC: 'beauty and fashion ecommerce generative engine optimization', 1 impression, pos 47. No repo facts. Needs team | new |
| 28 | Is there a free Shopify store audit? | Community | process | considering | /en/apps/shopify-qa-scanner | Free read-only audit of up to 40 public pages; score and counts free, details by email. landing-copy.ts, HomeFAQ[4] | already answered |
| 29 | Does the audit need admin access or change my store? | Community | trust | considering | /en/apps/shopify-qa-scanner | Read-only, public storefront only, no install needed. landing-copy.ts faq | already answered |
| 30 | What does a store audit check, and does it cover page speed? | Community / PAA | apps | considering | /en/apps/shopify-qa-scanner | DE FAQ lists 8 areas incl. Performance, SEO, structured data, mobile; EN FAQ has no such item. landing-copy.ts. Speed add-on $100 (pricing-wizard.ts) | thin answer |
| 31 | How do I bulk-fix Shopify product titles and descriptions from a CSV? | Community | apps | considering | /en/apps/product-optimizer | Upload Shopify CSV export; first 100 products free; changes reviewed side by side. product-optimizer/copy.ts | already answered |
| 32 | Do you offer support and maintenance after launch? | Existing FAQ gap | process | ready | /en/contact | Yes, but no scope or price stated: 'discuss a plan'. messages/en.json PricingFAQ[13], ContactPage.faq[7]. Plans/prices: needs team | thin answer |
| 33 | Why is my online store not getting sales? | Community | SEO | aware | /en/blog/ecommerce-website-not-generating-sales | Blog post exists by slug (blog.ts); not reviewed here | already answered |
| 34 | Was kostet es, einen Shopify-Shop erstellen zu lassen? | PAA (DE) | cost | considering | /de/pricing | DE PricingFAQ mirrors EN: ab 250 USD. messages/de.json PricingFAQ[1] | already answered |
| 35 | Sind die Preise inklusive Mehrwertsteuer, und in welcher Währung? | Existing FAQ gap (DE) | cost | ready | /de/pricing | Calculator in USD; SEO packages in EUR excl. VAT (messages/en.json PricingFAQ[6]). VAT on build prices: needs team | thin answer |
| 36 | Können Sie unseren Shop zu Shopify migrieren, ohne Google-Rankings zu verlieren? | PAA (DE) | SEO | considering | /de/contact | Migration offered (products, pages, images); SEO-safe redirect promise not stated. Needs team | thin answer |
| 37 | Welche Lösung eignet sich für die Suche im Online-Shop (Site Search)? | GSC | apps | considering | new page | GSC: 4 Greek-language site-search queries land on /en/blog, 34 impressions, pos 38-81. No repo facts. Needs team | new |

Note: 'Already answered' on a blog row means the post exists by slug in src/lib/data/blog.ts; its text was not reviewed. German rows use the formal Sie form; verify the DE mirror text before reuse.

## Questions only the team can supply

Fill from Fiverr inquiries, emails and calls. One line each, in the client's own wording, with a count if known.

1. Top 5 questions asked in the first message of a Fiverr inquiry, and which gig they came from.
2. What do clients ask about timeline, and what ranges do you actually quote for Shopify and WooCommerce builds?
3. Which objections come up on calls before booking (price, trust, past results, language)?
4. What do clients ask right after launch (edits, support, hosting, handover)?
5. Questions from German-speaking clients (invoicing, VAT, data protection, contracts).
6. What do SEO leads ask before buying a package, and which proof do they ask to see?
7. Which platform-choice questions end in a Shopify recommendation, and which in WooCommerce or Wix, and why?
8. Questions from migration clients (what moves, what breaks, downtime, redirects).

# Conversion path review, navegaid.com (17 Nov 2026)

Scope: agency site, EN. Read from the repo source and the live HTML (curl, all 12 pages returned 200). No code changed.
Not checked in a browser: first-screen fit on phones, GTM trigger rules (no GTM access). Items that depend on either are marked "verify".

## How leads are tracked today (facts)

- GA4 and Google Ads load through GTM only (`GTM-PWF4XPXS`); there is no `window.gtag`.
- `generate_lead` = GTM tag on `/booking?...&type=form` (page view or history change). The form posts, then the code does `router.push("/booking?source=X&type=form")`.
- `book_call_intent` = GTM tag on `/booking?...&type=cta` (assumed from the link pattern, verify the trigger).
- Forms that push to `/booking?type=form`: hero email (`hero-primary`), shared bottom CTA (`homepage-cta`), contact (`contact-form`), pricing lead form (`pricing-leadform`, `pricing-leadform-chatbot`).
- Code-pushed dataLayer events: `calendly_routing` (booking platform card click only), `sqa_audit_started`, `sqa_audit_completed`, `sqa_report_unlocked`, `sqa_book_call_click`, `sqa_calendar_open`.
- Stored lead records carry no landing page, referrer, UTM or gclid (`src/lib/actions/submit*.ts`). `submitRequest` stores `source: "hero_form"` for both the hero and the bottom CTA.

## Top 5 fixes, ranked

1. **SEO package audit form fires no conversion.** `SeoAuditModal.tsx` ends at `setStatus("done")`: no redirect to `/booking?type=form`, no dataLayer push. The SEO page is the page SEO traffic should convert on, and its leads are invisible in GA4 and Ads. Fix: push a dataLayer event on success (plan as a parameter); GTM tag maps it to `generate_lead`.
2. **Every page's bottom CTA reports the same source.** `src/components/layout/CTA.tsx:122` hardcodes `source=homepage-cta`. It is used on home, about, testimonials, seo-package, case study, blog index and every blog post. GA4 cannot tell which page produced the lead. Fix: build the source from the pathname (e.g. `cta-seo-package`).
3. **Booking links without `type=cta` do not match the `book_call_intent` pattern.** `pricing-consult`, `pricing-factors`, `contact-cta` have no `type`; the pricing chat error link and the pricing lead form "book instead" link have no query at all; `contact-platforms` uses `type=logo`; `/apps/*` header CTA goes to `/contact`. Fix: add `&type=cta` to each (verify trigger first).
4. **Organic entry pages have no path to a conversion.** Blog posts have no in-body CTA (the only `source=blog&type=cta` string is in JSON-LD). The case study hero has no CTA; its one button sits after the long read. `/seo-package` does not link to the case study that proves it. Fix: hero CTA on the case study, case study link next to the SEO plan cards.
5. **No proof at the moment of asking.** Pricing lead form, contact form, booking page and QA scanner hero show no testimonial, logo or count next to the button. Home hero has "200+ projects" with 5 stars and three logos, but no rating source. Fix: one reused testimonial or logo strip beside each form.

## Page tables

Legend: ATF = above the fold (first screen on desktop). "Event" = what is recorded when the visitor converts.

| Page | Primary CTA (text, target) | ATF? | Social proof near CTA | Form friction | Event fired | Issues |
|---|---|---|---|---|---|---|
| Home `/en` | "Start Your Project", email form, then `/booking?source=hero-primary&type=form` | Yes (form in hero; on a short phone it may sit at the fold, verify) | Yes: 5 stars, "More than 200+ projects", 3 logos linking to /testimonials; TrustedBy logos, case study teaser, FAQ below | 1 field, required (email) | `generate_lead` via the booking redirect; header CTA fires `book_call_intent` | Stars have no rating source. Hero submit stores `hero_form`, same as the bottom CTA. Case study teaser is mid page, not near a CTA. Links to /pricing and /seo-package are in the hero sub-line and the nav only |
| `/en/pricing` | Platform cards (step 1), end of wizard: "Submit Project Request" | Cards yes, lead form no (step 3 or 4, revealed after the wizard) | None near the form (FAQ and related guides only) | 4 fields: name*, email*, company, description. Plus a 3-step wizard before it | `generate_lead` (`pricing-leadform`) after submit | "Book a free 30-min call" link (`PricingFactors`) has no `type=cta`. Mobile sticky price bar is `md:hidden` (fine). Chat error link `/booking` with no params. Form has no testimonial. No link to SEO package or case study |
| `/en/seo-package` | "Get Started" on each plan card, opens the audit modal | Hero has no button; cards directly below, partly ATF | Yes, but far below: full testimonials block after the comparison table. None next to the cards. No case study link | Modal, 8 steps: website URL* and name*, email* required; phone optional; 5 other optional | **None** (see fix 1). Thank-you link to Google Calendar is a plain `<a>`, no `calendly_routing` | Bottom CTA reports `homepage-cta`. Help bar button scrolls to the comparison table, not to a form. Modal is full screen, 8 steps on a phone |
| `/en/contact` | "Let's Talk" (form submit), then `/booking?source=contact-form&type=form` | Form sits directly under the title | Stats card and "TrustedBrands" strip, below/beside the form | 7 fields: name*, email*, message* (min 10); phone, business, industry, project optional | `generate_lead` (`contact-form`) | "Book" button is a `<button onClick=router.push>` to `?source=contact-cta` (no `type=cta`, not a crawlable link). 4 platform links use `type=logo` |
| `/en/booking` | 5 platform cards, then Google Calendar in a new tab | Yes | None. "What to expect" steps only | 0 form fields; but 2 clicks (card, then calendar) | `calendly_routing` on card click; `book_call_intent` / `generate_lead` by URL type | Hero thank-you only shows for `type=form` (client-side `useSearchParams`). Calendar opens in a new tab and nothing confirms the booking back to the site. Choosing a platform first adds a step |
| `/en/apps` | App cards ("Shopify QA scanner", "Product Optimizer") | Yes | None | n/a | None on cards. Header CTA goes to `/contact` | No lead capture on the hub. Header and mobile header both swap to `/contact` on `/apps/*` (no `source`) |
| `/en/apps/shopify-qa-scanner` | "Run free audit" (domain field) | Yes | None in hero. Shared strings include "Trusted by 200+ Businesses" but not near the button (verify) | 1 field (domain); report unlock needs an email plus an optional marketing checkbox | `sqa_audit_started`, `sqa_audit_completed`, `sqa_report_unlocked`, `sqa_book_call_click` | Book link and monitoring CTA are plain `<a>` full page loads. Monitoring CTA goes to `/contact` with no source. `sqa_report_unlocked` is an email lead but not `generate_lead` |
| `/en/apps/product-optimizer` | CSV upload ("First 100 products free, up to 300 with your email") | Yes | None | Email gate after 100 products | No tracked event found (grep: no dataLayer in `ProductOptimizer.tsx`) | Limit CTAs go to `/contact`, no source or type. Email unlock is a lead with no event |
| `/en/testimonials` | None in hero. Shared bottom CTA email form | No | It is the proof page (grid, logos, featured) | Bottom CTA: 1 field (email) | `generate_lead` (`homepage-cta`) | The page with the most proof has no CTA until the very bottom. Hero has no button |
| `/en/about` | None in hero. Stats block shows "Let's Talk" text but no link found in code (verify); bottom CTA form | No | Stats (126% revenue growth, 200+ projects) and portfolio carousel, not next to a button | Bottom CTA: 1 field | `generate_lead` (`homepage-cta`) | `CALENDLY_SOURCES.ABOUT_HERO` and `ABOUT_STATS` exist but nothing calls `trackCalendlyClick` for them (only the booking platform cards do) |
| `/en/case-studies/diagnostic-tools-store-seo` | "See our SEO packages" to `/seo-package` (last section); bottom CTA form | No (hero has no button) | The page is the proof (3.4x clicks readout) | Bottom CTA: 1 field | `generate_lead` (`homepage-cta`); the `/seo-package` link has no tracking | Only linked from the home page and the sitemap. Hero CTA missing |
| Blog post `/en/blog/ecommerce-conversion-optimization` | Header CTA; bottom CTA form | No | None | Bottom CTA: 1 field | `generate_lead` (`homepage-cta`), header `book_call_intent` | No in-body link to /pricing, /seo-package, /booking or a case study (checked the served HTML). Related posts only. `source=blog` appears in JSON-LD only |

Sitewide (header and footer, all pages):

- Desktop header CTA: "Let's Talk" with spinning logo to `/booking?source=header-cta&type=cta`.
- Mobile header CTA is an icon-only mail icon (`Header.tsx:325-332`), about 36 px tap target, label only in `aria-label` ("Schedule a call" while the icon says mail).
- Footer CTA: `/booking?source=footer-cta&type=cta`.
- Support chat bubble (NAVEbot) is present on all pages; no analytics events found for it (verify with the team whether it is meant to be a lead path).

## Code-only fixes (no copy change)

- [x] `SeoAuditModal.tsx`: pushes `{ event: "seo_audit_submitted", plan }` on `result.success` (done 2026-11-17). Counts only once a GTM tag listens for it (see team list).
- [ ] `CTA.tsx`: derive `source` from `usePathname()` instead of `homepage-cta`.
- [ ] `submitRequest.ts` and the form actions: store `source` per caller (hero vs bottom CTA) so records can be split.
- [ ] Store first landing path, referrer and UTM/gclid with every lead record (hidden field or a short first-party cookie). Lets CRM rows be tied back to the organic landing page.
- [ ] Add `&type=cta` to `pricing-consult`, `pricing-factors`, `contact-cta`, the pricing lead form "book instead" link and the chat error link (`EstimateChat.tsx:351`). Confirm the GTM trigger first.
- [ ] Contact "Book" button (`ContactFormSection.tsx:497`): make it a `Link` (crawlable, middle-click works).
- [ ] Mobile header CTA: raise the tap target to 44 px.
- [ ] Case study hero: add a button reusing the existing "See our SEO packages" string.
- [ ] `/seo-package`: link the case study next to the plan cards, reusing the existing "Read the case study" string.
- [ ] `/apps/*` header CTA: add `?source=header-cta` to the `/contact` link.
- [ ] QA scanner and optimizer links: switch plain `<a href>` to the i18n `Link`; add `?source=sqa-monitoring` / `optimizer-limit` to the `/contact` links.
- [ ] Optimizer email unlock: push a dataLayer event like the QA scanner does.
- [ ] `trackCalendlyClick` on the SEO modal's thank-you Google Calendar link (currently untracked).
- [ ] Remove or wire the unused `CALENDLY_SOURCES` entries (`ABOUT_HERO`, `ABOUT_STATS`, `HERO_SERVICES`, `TESTIMONIALS_CTA`, ...).

## Needs the team (copy, design or GA4/GTM admin)

GA4 and GTM admin:

- [ ] Mark `generate_lead` as a key event in GA4 (and `book_call_intent` if wanted).
- [ ] Add a GTM Custom Event trigger for `seo_audit_submitted` and a GA4 event tag sending `generate_lead` with `source=seo-audit` and `plan` (dlv).
- [ ] Decide whether `sqa_report_unlocked` (email captured) should also count as a lead; if yes, map it.
- [ ] Check the GTM `book_call_intent` trigger rule (URL contains `type=cta`?) and whether `type=logo` should count.
- [ ] Link GA4 to Google Ads and import `generate_lead` as the conversion.
- [ ] Looker Studio or GA4 Exploration: organic landing page (Search Console linked) by `generate_lead` and `book_call_intent`, split by `source`.
- [ ] Check that Search Console is linked to GA4 so the landing page report shows queries.

Copy:

- [ ] In-body CTA block for blog posts (pricing or SEO package link, one line of copy per post type).
- [ ] Short proof line next to the pricing lead form, contact form, booking page and QA scanner hero (reuse a real testimonial; no invented numbers).
- [ ] Source for the "5 stars / 200+ projects" claim in the home hero (or reword).
- [ ] Hero line and button for testimonials and about pages.

Design:

- [ ] Phone check of the home hero: does the email form sit above the fold on a 375 x 667 screen (subtitle is long)?
- [ ] Mobile header: replace the mail icon with a text button or a visible label.
- [ ] Booking page: decide whether the platform picker should stay a required first step.
- [ ] A/B test CTA placements (hero form vs sticky button; case study hero button; blog in-body block) once the events above are clean. Use the `source` values so results read straight from GA4.

## Suggested order

1. Fixes 1 to 3 (tracking and attribution): small code, makes everything after measurable.
2. Wait for 2 to 3 weeks of clean data, then run the placement tests (fix 4 and 5).
3. GA4 admin items in parallel; they need no code.

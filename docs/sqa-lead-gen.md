# SQA lead gen (MAS-548)

How the Shopify QA Scanner (`/en/apps/shopify-qa-scanner`) turns into agency leads, what the site already
does, and the steps that happen outside the code (email, Brevo, GTM, Meta). Measure: `sqa_report_unlocked`
and booked calls per week.

## What the site does today

- A visitor scans a store and sees the score without an email. The email gate unlocks every finding, the
  fixes and the PDF (`StoreAudit.tsx`, `unlock/route.ts`).
- On unlock:
  - the visitor gets the report email with a "Book a free call" button (`delivery.ts`, `source=sqa-email`);
  - the team gets "New SQA lead: <store> · <score>" at `SALES_NOTIFICATION_EMAIL` (else the reply-to
    address), first unlock only, max 60 a day. It says whether the visitor opted in to marketing;
  - opted-in visitors join the Brevo leads list with `SOURCE = store_audit_unlock`;
  - admin → Store Audit lists every scan and unlock for 30 days, with CSV export.
- The report shows "Want us to fix these?": "Get a quote to have everything in this report fixed, from €30",
  a "Request a quote by email" button, "Or book a free call", and a case-study line. Before unlock the
  button jumps to the email field. After unlock one click sends the team "SQA quote request: <store>"
  (Reply-To is the visitor, once per audit, `quote/route.ts`); the team emails the quote by hand within
  48 hours. GTM event `sqa_quote_request` (params `placement`, `unlocked`), sent to GA4 by tag
  `GA4 - SQA Quote Request` (GTM version 14, published 1 Dec, checked live).
- The monitoring card links to Monitorly (`apps.shopify.com/store-qa-tool`).
- Report links expire after 3 days. Anything sent later links to the scanner instead (see below).
- Campaign tags (`utm_*`, `gclid`, `fbclid`) stay in the address bar when the page tidies its URL, so GA4
  keeps the source of outbound and ad visits.

## The link to use everywhere

```
https://www.navegaid.com/en/apps/shopify-qa-scanner?store=<domain>&utm_source=<source>&utm_medium=<medium>&utm_campaign=<campaign>
```

`?store=` starts the scan for that store straight away, so the prospect lands on their own score. Their
unlock is the lead. Use `/de/` for German stores. Examples:

| Use | utm_source | utm_medium | utm_campaign |
| --- | --- | --- | --- |
| Cold email batch | `outbound` | `email` | `roasters-b1` |
| Brevo follow-up | `brevo` | `email` | `sqa-followup` |
| Meta ad | `meta` | `paid_social` | `sqa-free-audit` |

A store gets at most 3 fresh crawls a day; repeat opens within 24 hours use the cached result.
About 25–30 fresh crawls a day are safe on the current Vercel plan, so keep outbound batches small.

## 1. Outbound (MAS-549)

Rules:
- B2B only: registered companies (UK Ltd/PLC/LLP) with a published business address. No sole traders or
  partnerships in the UK (PECR needs their consent first).
- Every email has an opt-out line and the company's postal address (CAN-SPAM): the legal notice's
  NAVEGAID LTD address, as in the template below and the AI readiness emails.
- Low volume, personal, sent by a person from growth@navegaid.com.
- No store gets both an SQA and an AI readiness email (decided 4 Dec 2026): the two send separate reports
  but share the AI readiness do-not-contact list (step 2).

Steps per batch:
1. Pick 8–10 stores in one niche. Check the company register and the store's own contact address.
2. Admin → Outreach → AI readiness → Do not contact: paste the batch's store domains (plus any address that
   isn't at the store's own domain), Why = **SQA outbound**, Add. Leave out every store the red answer names:
   it is on the list (client, opted out, bounced) or AI readiness already emailed it. The rest go on the list
   as SQA outbound, so AI readiness never scans or emails them.
3. Scan each store on the live page the day you send (findings older than a few days go stale).
4. Write 2–3 findings in plain words from the report: counts and page types, never a full URL list.
5. Send with the link above. Log it in the sheet: store, company number, score, date scanned, date sent,
   reply, call booked.
6. One follow-up after 4–5 working days if no reply, then stop. A "no" reply or a bounce: add the domain or
   address to the same list as Opted out or Bounced.

Batch 1 (8 UK coffee roasters, scanned 11 Nov) is drafted in the claude.ai project doc
`claude/outbound-batch1-roasters.md`. Re-scan before sending and swap any report links for the link above.

Template (EN):

```
Subject: {store}: {finding_1_short}

Hi {first_name},

I ran a free check on {store} and a few things stood out:

- {finding_1}
- {finding_2}
- {finding_3}

You can see your full results here (the scan runs again when you open it, takes 2–4 minutes):
{scanner_link}

If you'd like these fixed, reply to this email and I'll tell you what it would take.

{sender_name}
NAVEGAID LTD · 3 Polyviou Dimitrakopoulou, ANELLI COURT, 2nd floor, Flat/Office 201, 1090 Nicosia, Cyprus
Not interested? Reply "no" and we won't email you again.
```

## 2. Lead routing and follow-up (MAS-553)

Who does what:
- `SALES_NOTIFICATION_EMAIL` is not set on Vercel (checked 1 Dec), so lead alerts go to hello@navegaid.com,
  the same inbox that gets replies to the follow-up emails. Whoever answers leads reads hello@, or the
  owner sets the variable to their inbox.
- "Opted in" alert: reply personally within 1 working day (Reply-To is the visitor).
- "Delivery only" alert: no sales email. They already have the booking button in the report and its email.

Brevo automation "SQA unlock follow-up (day 2 + day 5)" (#1, built 1 Dec, **inactive** until someone
activates it):
- Trigger: contact added to "Website Leads" (#2) or "Contact Inquiries" (#4), both lists in the account,
  so it works whichever one `BREVO_LIST_LEADS` points at.
- Conditional split: `SOURCE` is equal to `store_audit_unlock`; everyone else exits. Brevo drops attributes
  that don't exist in the account, so the `SOURCE` text attribute was created for this (all forms send it).
- Wait 2 days → template #2 → wait 3 days → template #3. Sender NAVEGaid <hello@navegaid.com>, tag
  `sqa-followup`, unsubscribe link and postal address in the footer. Re-entry off: one sequence per contact.
- Only contacts added after activation enter. Free plan: 2,000 contacts in automations (lifetime), 300 emails
  a day shared with the report emails and team alerts.

Emails (EN only: the site doesn't send the visitor's language to Brevo):

Day 2 (preview text "3 things that cost Shopify stores"):

```
Subject: What to fix first on your store

[Hero] What to fix first on your store.
The three issues we find most often in Shopify stores, and how to fix them.
[Send us your findings] mailto:hello@navegaid.com?subject=My QA Scanner findings

Hi there,

Thanks for running the NAVEGaid QA Scanner. In most Shopify stores we check, these three things cost the most:

01 Broken links and 404 pages. Shoppers hit dead ends, and Google keeps crawling pages that no longer
   exist. How to find and fix them: https://www.navegaid.com/en/blog/shopify-broken-links
02 Missing or duplicate meta descriptions. Google then writes your search snippet for you, from whatever
   text it finds on the page.
03 Slow pages on mobile. Most Shopify shoppers browse on their phone, so a slow mobile page loses the most
   visitors. Why your store is slow: https://www.navegaid.com/en/blog/why-is-my-shopify-store-slow

Reply to this email with your top 3 findings and we'll tell you what fixing them would take.
```

Day 5 (preview text "Talk it through, or scan again"):

```
Subject: A second pair of eyes on your store

[Hero] A second pair of eyes on your store.
Book a free 30-minute call with our Shopify team. We look at your store with you and say what to fix first.
[Book a free call] https://www.navegaid.com/en/booking?source=sqa-email&utm_source=brevo&utm_medium=email&utm_campaign=sqa-followup

Hi there,

Your QA report link has expired, but you can scan your store again any time. It takes 2–4 minutes.
[Scan your store again] https://www.navegaid.com/en/apps/shopify-qa-scanner?utm_source=brevo&utm_medium=email&utm_campaign=sqa-followup

Rather write? Reply to this email and tell us what you'd like fixed.
```

Both emails sign off "NAVEGaid team". They use the website's look, the same shell as the AI-readiness
outreach email (`outreachTemplate.ts`): dark `#0D1F1F` header with the logo and "navegaid.com", a
dark hero with an Outfit headline and the blue `#2563EB` button (call to action at the top, per the team
email rules), white body starting "Hi there,", and a dark footer with the logo, "Our work · QA Scanner ·
Book a call", "You're getting this because you asked for Shopify store tips when you unlocked your QA
report. Unsubscribe" and the NAVEGAID LTD postal address. Every site link carries the `utm_*` tags above;
Brevo's own UTM tracking is off. The HTML lives only in Brevo (Templates → Edit → the HTML editor).

Brevo Free fits: plain HTML templates and automation emails are on the Free plan; images load from
navegaid.com (`/email-assets/outreach/navegaid-logo.png`), not Brevo's file storage; `{{ unsubscribe }}` is
Brevo's own link. Free adds a small "Sent with Brevo" badge under the footer, which can't be removed.

To link each contact to their own store in these emails, create a `STORE` text attribute in Brevo, then send
it from the unlock route next to `SOURCE`. Brevo drops attributes it doesn't know instead of rejecting the
contact (an API contact from 14 Sep arrived in list #2 without `SOURCE` or `SIGNUP_DATE`), so the order is
safe either way, but the value is lost until the attribute exists. `SIGNUP_DATE` is still dropped today;
Brevo keeps its own "added" date, so that costs nothing.

## 3. Meta ads test (MAS-551)

Run it only once the page offer is live (now done) and the owner has agreed the budget.

1. Meta Business: ad account and a Pixel. Add the Pixel in GTM (container GTM-PWF4XPXS), firing only with
   CookieYes marketing consent.
2. In GTM, send `sqa_report_unlocked` to Meta as a custom conversion (Lead), and `sqa_audit_started` as a
   secondary event.
3. Campaign: Leads objective, €5–10/day, 14 days. Shopify store owners in UK, IE, US, CA, AU, NZ. Offer:
   "Free Shopify store audit: broken links, 404s, speed and SEO in 4 minutes."
4. Landing page: `https://www.navegaid.com/en/apps/shopify-qa-scanner?utm_source=meta&utm_medium=paid_social&utm_campaign=sqa-free-audit`
   (no `store=`: the visitor types their own store).
5. After 14 days compare cost per unlock with the cost of one fix job, then decide.

## 4. GTM

`sqa_monitorly_click` (param `unlocked`: true/false) fires when the report's Monitorly link is clicked.
Published 1 Dec as GTM version 13: tag `GA4 - SQA Monitorly Click`, trigger
`Custom Event - sqa_monitorly_click`, variable `dlv - unlocked`. Checked live: a click sends
`sqa_monitorly_click` with `unlocked` to GA4. To report on `unlocked`, register it in GA4 as an event-scoped
custom dimension.

## Open decisions (owner)

- The price list behind "from €30": quotes are written by hand for now.
- A real client QA before/after we may show (anonymised is fine). The page uses the diagnostic-tools SEO
  case study until then.
- Who sends outbound batches. Batch 1 hasn't gone out (checked 4 Dec).
- Meta budget and Pixel.

Decided 4 Dec 2026 (the 16 Nov question on merging SQA outbound with the AI readiness engine): keep them
separate, one report per email, and share the do-not-contact list so no store gets both (Outbound, step 2).
The AI readiness engine doesn't check UX or UI; SQA stays the engine for site bugs.

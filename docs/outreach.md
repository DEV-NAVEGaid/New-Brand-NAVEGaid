# Outreach (admin → Outreach → Site builder)

The second engine, **AI readiness**, has its own section below: **AI readiness (admin → Outreach → AI readiness)**.

Leads spreadsheet → **Sync** → site engine (separate deploy) builds a 3-file site → signed callback →
stored in Firestore and served at its private link, `https://www.navegaid.com/p/<token>/` (see **Private preview
links**) → the previews repo's Screenshots workflow photographs it for the email (see **Email screenshots**) → the
admin waits for the photo → a person reviews the site and the email, then **Approve & send**: queued in Saleshandy
(see **Sending through Saleshandy**), or sent over SMTP when Saleshandy isn't set up.

## Private preview links (since 8 Dec 2026)

Before, previews were public on GitHub Pages (`dev-navegaid.github.io/previews/<slug>/`): guessable, the source
readable on GitHub, and one business (Hen and Boar, Bristol) found its preview in search results under its own
name, with prices and reviews it never approved. Plan and decisions: `docs/private-previews-plan.md`.

- Where: Firestore `outreach_previews/<prospect id>` (the three files as the engine wrote them, the token, expiry,
  take-down) and `outreach_preview_photos/<prospect id>` (the email's photo). Code: `src/lib/outreach/previews.ts`,
  `publish.ts`, the public route `src/app/p/[token]/[[...file]]/route.ts`.
- The link: `https://www.navegaid.com/p/<token>/`, 128 random bits, the same across revisions, theme changes and
  template switches. Only `index.html`, `styles.css`, `script.js` and `preview.jpg` are served under it; an unknown
  token is a plain 404. Next drops the trailing slash, so `/p/<token>` sends on to `/p/<token>/index.html`.
- Expiry: none while it waits for review; **7 days after the email goes out**. Then the page and its photo answer
  410 ("Reply to our email..."). On the prospect's page, **Renew for 7 days** opens it again for a lead who answered
  (send them the link again); **Take down** closes it for good at once (a business that asks).
  The Pipeline list has the same as a **Link** switch on each row (green: open, grey: taken down or expired). On a
  site still on its old GitHub Pages link (amber), switching it off moves it to a private link that starts taken down
  and deletes its folder from the repo (the repo's history keeps it until the repo is private).
- What visitors see is made from the stored files at each request (`src/lib/outreach/previewPage.ts`), so a rule there
  changes every preview, the sent ones too: a fixed banner "Concept by Navegaid. Not affiliated with <business>",
  reviews and testimonials hidden and emptied (kept as elements: the engine's scripts set them up at start), an
  "Example prices" note on every section with prices, the © line replaced by "Design concept by Navegaid. Not
  affiliated with <business>.", the build brief left out, noindex. Prices that a script draws (shop carts) get
  no note of their own; the banner says prices are examples.
- Out of search: `X-Robots-Tag: noindex, nofollow, noarchive, noimageindex` on every file (the photo too), a robots
  meta tag in the page, and `public/robots.txt` keeps AI crawlers (GPTBot, ClaudeBot, CCBot, Google-Extended,
  PerplexityBot...) off `/p/`. Googlebot isn't blocked there on purpose: it has to fetch a page to see its noindex.
- Sandboxed like the AI readiness report (an opaque origin: no cookies or admin APIs of this site), with the site's
  CSS and JS inlined into the page. A small shim keeps `localStorage` working in memory for carts and popups.
- Sites published before this stay on GitHub until `scripts/outreach/migrate-previews.ts` moves them (below).

- Code: `src/lib/outreach/` (pipeline, Firestore store, sheet client, GitHub publish, email),
  `src/app/api/admin/outreach/` (admin API, `requireAdmin` + CSRF), `src/app/api/outreach/sites`
  (the engine's callback, HMAC-signed with `SITE_ENGINE_SECRET`), panel in
  `src/app/[locale]/admin/_components/OutreachPanel.tsx`. Tests: `src/lib/outreach/pipeline.test.ts`,
  `scripts/outreach/code-gs.test.mjs`.
- State: Firestore `outreach_prospects`, one doc per business, id = its Pages path. Every write is a
  compare-and-set on `updatedAt` in a transaction. The sheet gets a copy of the progress (below), best
  effort: if the sheet is down, the admin only logs it and Firestore stays the record.
- A business = its Google Maps link (else name + city + address), so moved rows and duplicate rows
  stay one prospect. Lead columns refresh on Sync while it is queued or failed.
- Rules: a site lands only while the prospect is building; the email needs the site live on Pages
  and the link in the body; `sentAt` is claimed before sending, so a double click sends once; a send
  that stopped half way blocks sending until someone checks Saleshandy (or the sent mail) and clicks
  **Allow sending again** (or **Skip** if it went out). Sent is final. A build that doesn't come
  back within 3 hours reads as failed; 25 hours for the site engine's batch builds.
- Queue: Sync adds prospects as **Queued** (status `new`) and at most `GENERATE_BATCH_SIZE` build at
  once. Each list refresh starts the longest-waiting queued ones in free slots (sheet Status: Queued →
  Building); the compare-and-set claim keeps two tabs from starting one twice. Sync never retries a
  failed build: **Rebuild** (list row or the prospect's page) puts it back in the queue.
- Build time: `buildStartedAt` (set when a build starts) → `generatedAt`, shown in the list and on the
  prospect's page ("12 min so far" while building).
- Batch builds move along while this panel is open on screen: its refresh, every 2 minutes while anything
  builds, asks the engine about them (`/api/poll`, at most once a minute, lock in Firestore
  `outreach_meta/engine_poll`; a prospect's page asks only about its own build). Closed or hidden panel =
  nothing asked; finished batches wait until it is opened again.
- Firestore reads (Spark: 50k a day). Only the first list load, the console's refresh and Sync read every
  prospect. A refresh after that asks `?since=` the last load and reads only the prospects written since
  (plus 5 minutes' overlap) and the builds under way, also back from a prospect's page (the panel keeps the
  last list); the queue is read only when a build slot is free.
  Before: every 2-minute refresh read every prospect, 30 an hour, so 300 prospects × 5.5 h of builds a day
  used the whole 50k. Now a refresh costs what changed plus twice the builds (≤ 10 at batch size 5),
  whatever the number of prospects, and the queue costs one read per queued prospect each time a build
  finishes (a composite index would cut that if the queue grows past a few hundred).
- Previews stay out of search: see **Private preview links**. The draft email ends with our postal address (same as the site's legal notice); the opt-out
  line (`OPT_OUT` in `outreach.ts`) is added when it goes out, by Saleshandy's footer or by the SMTP send.
- Photos: the engine writes image lookups for Pixabay's API with a placeholder key. On publish they are
  pointed at this site's image service instead (`publish.ts` `forPages`): `GET /api/outreach/images`
  answers Pixabay's search format with `PIXABAY_API_KEY` kept on the server, and its photo links lead to
  `GET /api/outreach/images/photo`, which downloads the photo from Pixabay's CDN once and serves it from here.
  Why (pixabay.com/api/docs, checked 25 Nov 2026): searches must be cached 24 hours, image links are only
  for showing search results for a while ("permanent hotlinking … is not allowed", `webformatURL` lasts
  24 hours), the API allows 100 calls a minute per key, and `pixabay.com/get/` links answered 429 after a
  page's burst, which left grey boxes. No key ends up in a page.
- So a photo slot is never left empty: each search is kept in Vercel's data cache (`unstable_cache`, survives
  deploys, refreshed in the background after 30 days, the old answer kept while Pixabay is down); a search
  with no photos tries its last word in any orientation, then "minimal interior" (at most two extra calls,
  since the route is public; empty answers aren't kept); a 1280 px photo Pixabay doesn't have falls back to 640 px. On 25 Nov all 129 searches of the first two
  previews found at least 5 photos. Answers also sit on Vercel's CDN (searches 30 days, photos a year, per
  region and deployment). Plan B sources checked the same day and left out: Pexels (free, but new API keys
  are paused), Unsplash (50 calls an hour until approved, photos must be linked from Unsplash, "non-automated"
  use only). If 100 searches a minute ever gets tight, Pixabay raises it for free on request.
  Openverse (free, no key) was measured on 26 Nov: with only photos a preview can use uncredited (CC0, public
  domain), 23 of 41 test searches found fewer than 5, Pixabay found 20 for all 41; its terms also ask products to
  say they use Openverse. Crawling photos off other sites (Google Images, or with a fetcher such as TinyFish) gives
  no licence to use them, and the previews are public copies. To check a new niche before its prospects go out,
  add its searches to `scripts/outreach/image-subjects.txt` and run `npm run outreach:images` with
  `PIXABAY_API_KEY` set.
- **Revise site** (prospect page, under a live preview, before the email goes out): one change in plain
  words. It goes to the engine's `/api/revise` with the three published files; Claude answers with exact
  edits (a batch, usually minutes), which are applied to the files in the previews repo and pushed as a new
  commit. Meanwhile the prospect reads **Revising site**, the published site stays as it is and the email
  draft is kept (saving and sending wait). An edit that doesn't match the files exactly, an engine error or
  no answer within the build limits leaves the site unchanged and shows why under **Revisions**. Revised
  sites don't go through the engine's validator; the reviewer looks before sending. About $0.15 per
  revision on Sonnet 5.5; a whole site about $0.70–1.10 (engine README, "Cost and time").

## The sheet

First tab, row 1 = headers. `scripts/outreach/Code.gs` is the sheet's web app: `read` for Sync,
`update` for the write-back.

- **Rows Sync takes**: a business name, no website, and, when the sheet has these columns,
  `Missing info` = Complete and `Compliance check` = OK. Anything else is left alone.
- **Columns the admin writes** (added at the end if missing):
  - `Lead ID`: kept when the row has one. Otherwise Sync writes the prospect id, by row number, and only
    while that row still holds the same business with an empty Lead ID.
  - `Status`: Building → Ready for review, or `Error: <reason>` → `Sent YYYY-MM-DD`. Also Skipped, and
    after a restore Ready for review or New. A revision: Revising → Ready for review.
  - `Preview link`: the private preview link once the site is published.
- `Status` and `Preview link` are never sent to the site engine. Everything else in the row is.

## Email screenshots (added 1 Dec 2026, private links since 8 Dec 2026)

The email shows a photo of the prospect's home page, `<preview link>preview.jpg`, linked to the site. Email
clients run no JavaScript and load no iframes, so a photo is the only way to show the site inside the email.

Since 8 Dec 2026: Vercel functions can't run Playwright's Chromium (docs/sqa-backend.md), so the photo is still taken
by the workflow in the previews repo, which no longer holds any site. After each publish the admin starts it
(`repository_dispatch` "preview-photos", allowed by the token's Contents write), again after 10 minutes for a photo
that hasn't come. It asks `GET /api/outreach/preview-photos` which previews wait, opens each at its private link as
a visitor sees it (banner included) and sends the JPEG to `POST /api/outreach/preview-photos/<id>?siteHash=`, both
with `PREVIEW_PHOTO_SECRET` as a bearer token. A photo of a version that changed meanwhile is refused (409) and taken
again. The send waits until the photo of the current version is there (`publish.ts` `isLive`). The rest of this
section describes the setup before 8 Dec where it differs (a push per site, photos committed to the repo).

- Who takes it: a GitHub Actions workflow in the previews repo, with Playwright's Chromium. Source of truth:
  `scripts/outreach/previews-repo/` here (`.github/workflows/screenshots.yml`, `.github/screenshots/shoot.mjs`),
  copied into `DEV-NAVEGaid/previews` by hand (same paths). Change it here, then copy it again.
- Every push of a site's files starts it. It photographs every site whose `index.html` changed since its last
  photo (1280×800 JPEG, the top of the home page), served from the checkout by a local server, so it doesn't
  wait for Pages. No `<dialog>` opens while it's taken (the shops' newsletter popup would cover the hero), and
  the page runs with reduced motion, so sliders stay on the first slide. Next to each photo, `<slug>/preview.json` holds `{siteHash, shotAt}`: the sha256 of the
  `index.html` it shows. All new photos go in one commit, pushed again on top when the dashboard pushed
  meanwhile (only `preview.*` files change, so it can't conflict).
- Queue and concurrency: one run at a time (`concurrency: screenshots`). A push during a run waits as the one
  pending run, and later pushes replace that pending run. Nothing is lost: each run photographs all stale sites,
  so 20 sites from one Sync take one or two runs. Inside a run, `SHOT_CONCURRENCY` (4) sites at once.
- The send waits for it: `isLive` (`publish.ts`) marks the link live only when Pages serves the published
  `index.html` AND `preview.json` carries its hash AND `preview.jpg` is there. A revision changes the hash, so
  it's photographed again before the email can go. A run that fails leaves those sites stale: the next push
  takes them, or Actions → Screenshots → **Run workflow**. After 15 minutes the panel says the deploy looks stuck.
- Time: about 1–2 minutes per run (Chromium is cached), plus Pages' deploy of the commit. Cost: Actions
  minutes, free for a public repo; a private one uses the org's monthly minutes (one run ≈ 2 minutes).
- Saleshandy: the step's HTML loads the photo as `{{Preview Link}}preview.jpg` (the link ends in `/`).
  Build it again (`npx tsx scripts/email/build-outreach-email.ts emails/outreach`) and paste it into the step,
  then send one test to check that Saleshandy fills the tag inside `src`.
- Local run: `npm i --prefix .github/screenshots playwright` in a clone of the previews repo, then
  `SHOT_CHANNEL=msedge node .github/screenshots/shoot.mjs` (Edge or `chrome` instead of downloading Chromium).

Setup, once, in `DEV-NAVEGaid/previews`: copy the two files, commit, push. Settings → Actions → General:
Actions allowed, and Workflow permissions "Read and write" (the workflow commits the photos). Pages stays on
"Deploy from a branch" (`main`, root). After the first run, check in Actions that a "pages build and
deployment" run followed the Screenshots commit (GitHub lets pushes by `GITHUB_TOKEN` start Pages builds).

## Setup (Vercel env vars, Production)

| Variable | Where it comes from |
| --- | --- |
| `SHEET_URL`, `SHEET_SECRET` | Apps Script web app of the leads sheet: paste `scripts/outreach/Code.gs`, set script properties `SECRET` (= `SHEET_SECRET`) and `SHEET_ID`, deploy as web app (Execute as: Me, Access: Anyone), copy the `/exec` URL. |
| `SITE_ENGINE_URL`, `SITE_ENGINE_SECRET` | The site engine's build URL (`https://<engine>.vercel.app/api/build`; its poll URL is the sibling `/api/poll`) and the shared signing secret. Set the engine's `CALLBACK_URL` to `https://www.navegaid.com/api/outreach/sites`. |
| `GITHUB_TOKEN`, `GITHUB_OWNER`, `GITHUB_PREVIEWS_REPO` | Fine-grained token with Contents read/write on the previews repo only. Since 8 Dec 2026 it only starts the Screenshots workflow (and reads the old sites for the move); Pages can be off. Optional: `GITHUB_BRANCH`. |
| `PREVIEW_PHOTO_SECRET` | Shared with the previews repo's Screenshots workflow (its Actions secret of the same name): `python -c "import secrets; print(secrets.token_hex(32))"`. Mark it Sensitive. Optional `PREVIEW_BASE_URL`: where preview links point, default `https://www.navegaid.com`. |
| `SALESHANDY_API_KEY`, `SALESHANDY_SITES_STEP_ID` | Saleshandy sends the approved emails (see **Sending through Saleshandy**). Key: Saleshandy → Settings → API Key (shown once; mark it Sensitive). Step id: the "Prototype builder" sequence's step, from `GET /v1/sequences`: English leads, and leads in a language with no email of its own. |
| `SALESHANDY_SITES_STEP_ID_INTL`, `_DE`, `_FR`, `_NL`, `_ID`, `_AR` | The step of each other language's sequence ("Prototype Builder – HTML DE", ...). With the key set, a lead whose language has no step isn't sent (not over SMTP either): the send says which variable to set. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | Only without Saleshandy: the mailbox sends directly (no follow-ups, no Unified Inbox). Port 465 = TLS; other ports must offer STARTTLS. Optional: `EMAIL_REPLY_TO`. |
| `GENERATE_BATCH_SIZE` | Optional, default 5: most sites building at once; the rest wait as Queued. |
| `PIXABAY_API_KEY` | The previews' photo search (pixabay.com/api/docs shows the key when logged in). Mark it Sensitive. `OUTREACH_IMAGES_URL` is optional: where published sites send their lookups, default `https://www.navegaid.com/api/outreach/images`; another value only for a local test. |

The panel lists whatever is still missing. Firebase is the site's existing `FIREBASE_ADMIN_*`.

## AI readiness (admin → Outreach → AI readiness)

Prospects spreadsheet → **Sync** (imports one store per domain, scans nothing) → **Scan next** (the next
`AI_SCAN_BATCH_SIZE` stores in sheet order, default 3) or **Scan** on a row → the separate AI readiness
engine (`ai-readiness-engine` repo, its own Vercel project) reads the store the way an AI shopping assistant
does and answers with the report page, 2–3 personal lines and a contact address → the report is kept in
Firestore and served at `https://www.navegaid.com/ai-report/<token>` → a person reviews the email and
**Approve & send** (Saleshandy's AI readiness step, or SMTP).

- Code: `src/lib/outreach/aiReadiness.ts` (store, sync, scans, email, send), `aiEngine.ts` (the engine's
  contract, signed like the site engine), `src/app/api/admin/ai-readiness/` (admin API), the public
  `src/app/ai-report/[token]/route.ts`, panel `AiReadinessPanel.tsx`. Tests: `src/lib/outreach/aiReadiness.test.ts`.
- Firestore: `ai_readiness_prospects` (one doc per store) and `ai_readiness_reports/<token>` (the page and its CSP).
  The engine stores nothing.
- Sheet: any columns; the admin reads `Brand`, `URL`, `Country`, `Niche`, `Email`, and shows `Outreach angle…`,
  `Weakness…` and `Notes…` to the reviewer. It writes back `Lead ID`, `Status` and `Report link`, and after a scan
  `AI score`, `Top issue` (the line the email leads with) and `Email draft` (subject and the email as the Saleshandy
  step sends it, as text); missing columns are added at the end. An edit to the email in the admin isn't copied back. Same
  `scripts/outreach/Code.gs` as the leads sheet: a second deployment on the prospects spreadsheet, its own `SECRET`.
- Recipient: the sheet's `Email` column; without one, the address the scan found on the store's own pages
  (homepage, policy pages, else the contact or imprint page). The panel says when To came from the store's site.
- Language: German for DE/AT/CH/LI stores (report, lines and email), English for the rest.
- Report link: a 128-bit random token, kept across rescans (a link already sent stays valid), `noindex`,
  410 after 90 days, **Take down report** deletes it. Served with the engine's CSP plus `sandbox`, so the page runs
  as an opaque origin and can't reach this site's cookies or admin APIs.
- Skip rules (OTH-233, `src/lib/outreach/doNotContact.ts`): **Sync** skips a store, so it is never scanned, when its
  domain or the sheet's address is on the do-not-contact list, its `Country` is in `AI_NO_EMAIL_COUNTRIES`, or the
  sheet's email isn't one valid address. The sheet gets `Status` Skipped and a `Skip reason` column (added by itself).
  Once no rule applies any more (an entry removed, a country taken off), the next Sync brings the store back; a store
  skipped by hand stays skipped.
  A row without a website, or the same store as an earlier row, gets Skipped and why too, once (only while its Status
  is empty); once that row holds a new store of its own, Sync sets it back to Not scanned. **Scan next** and **Scan** check again (an entry added since the last Sync); **Approve & send** also
  checks the To address and refuses one whose domain has no mail server (no MX record, or a null MX). **Restore**
  works only once the rule no longer applies; taking an entry off the list doesn't restore its stores by itself.
- Do not contact (Outreach → AI readiness → Do not contact, Firestore `ai_readiness_dnc`): domains or addresses, each
  with why (existing client, opted out, bounced, other). A domain covers its subdomains and every address at it.
  Existing clients go here: there is no client list elsewhere to read. Paste many at once, separated by lines, commas,
  spaces or tabs (two columns copied from a sheet work; the column that isn't an address or a domain is reported back).
  SQA outbound (MAS-549) shares the list, so no store gets both emails (decided 4 Dec 2026): before an SQA batch goes
  out, its stores are added with Why = SQA outbound (`claimForSqa`). Any of them already on the list for another
  reason, or already emailed by AI readiness (its domain or the To address), isn't added and is named in red: SQA
  leaves those out. The rest read "On the do-not-contact list (sqa)" here, at Sync, Scan and Approve & send.
  Adding one already marked SQA outbound is no conflict. Any other reason replaces SQA outbound (a "no" or a bounce
  after the SQA email), so the next SQA batch sees it; a claimed domain also sees an address or subdomain under it.
  Steps: `docs/sqa-lead-gen.md`, Outbound.
- Came back (OTH-237, Outreach → AI readiness → Came back): every store that answered the email. Per store: name,
  email, site, batch (the sheet's `Batch` column), sent date, score, how and when it came back, interest (the fix,
  deeper SEO work, both), Search Console received, status (new, contacted, proposal sent, won, lost), owner and next
  step, edited on the store's page. Opt-outs and bounces stay out. It lives in the admin next to the stores; the
  sheet's Status shows how it came back (Replied, Booked a call, Search Console shared) but not the deal's status.
  All three come in by themselves, with **Check replies** and every morning (below):
  - a reply, from Saleshandy;
  - a booked call, from the Google calendar the booking page books into (the booking page is a Google Calendar
    appointment schedule, which has no webhooks): a guest who is the address we emailed, or anyone at the store's
    own domain, on an event made after the email (`src/lib/outreach/google.ts`);
  - a Search Console share, from the properties that Google account can read (`sites.list`): a property for the
    store's domain, or a domain property over its subdomain.

  Without the Google variables below only replies come in, and bookings and shares are marked on the store's page.
  A store that books without replying still gets Saleshandy's follow-ups: Saleshandy stops a sequence on a reply only.
  Stop it by hand (the prospect → Mark as finished) until the status update (`PATCH /v1/prospects/status`) has been
  tried live; its status words aren't documented.

| Variable | Where it comes from |
| --- | --- |
| `AI_SHEET_URL`, `AI_SHEET_SECRET` | The prospects spreadsheet's Apps Script web app, set up like `SHEET_URL` (step 2 below) with its own secret. |
| `AI_ENGINE_URL`, `AI_ENGINE_SECRET` | The engine's base URL (`https://<engine>.vercel.app`, the admin calls `/v1/scan`) and the engine's `ENGINE_SECRET`. |
| `SALESHANDY_AI_STEP_ID`, `SALESHANDY_AI_STEP_ID_DE` | The steps of the two AI readiness sequences (English stores, and German ones): subject `{{Email Subject}}`, body the HTML below. `SALESHANDY_API_KEY` is shared. With the key set, a store whose language has no step isn't sent (not over SMTP either). Without the key, SMTP sends the plain draft. |
| `AI_SCAN_BATCH_SIZE` | Optional, default 3: scans at once (each 30–150 s inside one 300 s function). |
| `AI_DAILY_SEND_LIMIT` | Optional, default 10: AI readiness stores emailed in any 24 hours (10 emails/day while the sequence has 1 step; with 3 steps — first + 2 follow-ups — 10 is about 30 a day from the mailbox, OTH-236 says 20–30). |
| `AI_NO_EMAIL_COUNTRIES` | Optional, default `AT,CH,LI`: countries never emailed, as ISO codes, comma-separated; the sheet's `Country` may write the code or the name in English or German. Cold email to a business in those three needs its consent first (TKG §174 in Austria, UWG Art. 3 in Switzerland), so their stores are skipped at Sync and never scanned. Germany has the same rule (UWG §7) but is emailed since 4 Dec 2026, a business decision; add `DE` here to stop that. Take a country off and the next Sync brings its skipped stores back. `NONE` emails every country: set it only once sending there has been cleared. |
| `AI_GOOGLE_CLIENT_ID`, `AI_GOOGLE_CLIENT_SECRET`, `AI_GOOGLE_REFRESH_TOKEN` | Optional: bookings and Search Console shares come in by themselves (Came back). One Google account, read-only: see "Google account for Came back" below. |
| `AI_BOOKING_CALENDAR_ID` | Optional, default `primary`: the calendar the booking page books into, when it isn't that account's own. |

Cost, on the engine: Shopify stores with the store AI cost nothing for the buyer questions; other stores use Claude
Haiku for them, at most about $0.004 a store. With the engine's DataForSEO keys set, AI visibility adds about $0.10 a
store (about $0.033 once engine #14 is merged); `docs/ai-readiness-engine.md` has the breakdown.

### The AI readiness email in Saleshandy (HTML, 27 Nov 2026)

Piony's Monitorly design: a dark hero with the store's **own** score ring, a note with the engine's first line,
the report button, Henry's sign-off (Monitorly · hellomonitorly.com) and a footer with the postal address.
Template: `src/lib/email-templates/monitorlyTemplate.ts` (English and German). The admin shows it on each store
as Saleshandy sends it; the plain draft below it only goes out over SMTP.

- Score: the report's own score (the engine's `score`, weighted by impact); scans from before 30 Nov have none and
  use checks passed as a share of 100 (`aiScore`, "8/12" → 67). Email clients draw no rings, so each score is an
  image, `public/email-assets/monitorly/score-0.png` … `score-100.png` and `score-na.png` for a scan without one
  (`node scripts/email/build-monitorly-scores.mjs`). The design's three category cards are left out: the engine
  returns no category scores. Logos: `monitorly-logo.png`, `monitorly-mark.png` in the same folder.
- Fields each send fills: `Company` (store name), `AI Score` (0–100 or `na`), `Personal Line 1` (the engine's first
  line, a full sentence), `Preview Link` (the report), `Email Subject`. `AI Score` was created in Saleshandy on 27 Nov.
- Two sequences, sender henry@hellomonitorly.com: "AI readiness" (English) and "AI readiness DE". Build the step
  bodies with `npx tsx scripts/email/build-monitorly-email.ts emails/monitorly` and paste
  `saleshandy-step-en.html` / `saleshandy-step-de.html` into each step: turn off "Styling Removes Automatically" and
  paste through the editor's `<>` source view, or Saleshandy strips the colours. Images load from navegaid.com, so
  deploy first. `preview-en.html` / `preview-de.html` (git-ignored) show a sample store locally.
- Footer link: only hellomonitorly.com for now; the design's Sample report / How it works / Shopify App Store links
  go in once they have addresses (`BRAND_URL` and the footer in the template).
- Offers and Search Console (OTH-235, 2 Dec 2026): under the button, the two offers (we fix what the report lists, or
  deeper SEO work) and a soft line on Search Console: interested stores reply, and the steps for read-only access go
  in the answer to that reply, not in the cold email (decided 2 Dec). The plain draft says the same. The steps must be
  pasted again after a change here.
- Follow-ups (OTH-235/236): steps 2 and 3 of both sequences, `saleshandy-followup-1-en.txt` (day 3) and
  `saleshandy-followup-2-en.txt` (day 7), and the `-de` ones, written by the same build script from `AI_FOLLOW_UPS`.
  Plain text with `{{Company}}` and `{{Preview Link}}`, empty subject so they go in the same thread. The sequences'
  "stop on reply" must be on; Saleshandy's unsubscribe text (on by default, "Include Unsubscribe Option in Emails")
  stays on: it is added to every email. Each follow-up ends with the postal address, as the first email does (every
  commercial email needs one; Saleshandy adds none). The SMTP fallback sends no follow-ups.
- Daily limit (OTH-236): **Approve & send** refuses once `AI_DAILY_SEND_LIMIT` stores (default 10) were emailed in the
  last 24 hours; the panel shows how many. When follow-ups are enabled, each store gets up to 3 emails, and
  Saleshandy's daily sending limit counts them all and sends later steps first, so set the mailbox's limit to about
  3 × ours (10 → 30, or lower `AI_DAILY_SEND_LIMIT` to 8 → 24). With the two equal, the follow-ups take the mailbox's
  day and first emails fall further behind every day. The mailbox's limit is the hard cap.
- Replies, bounces, unsubscribes (OTH-236): Starter has no webhooks, so the admin reads them back from Saleshandy
  (`GET /v1/prospects/{id}/minimal/sequences`, each enrollment's `status`) for every store queued in the last 30 days
  and not yet answered, newest first, until 200 s have gone (the rest wait for the next run): **Check replies** in the
  panel, and every morning at 07:00 UTC
  (`/api/cron/ai-readiness-replies`, Vercel Cron with `CRON_SECRET`). A bounce puts the address on Do not contact, an
  unsubscribe the store's domain; a reply marks the store Replied. The sheet's Status follows (Replied, Bounced,
  Opted out). A "stop" reply isn't an unsubscribe to Saleshandy: open the store and click **Opted out**.
  The status values aren't documented: the endpoint's example shows only `active`; `replied` and `unsubscribed` are
  the names the status-update endpoint uses, and `bounced` isn't named anywhere. Check them on the first real bounce,
  reply and unsubscribe. A store that replied isn't read again, so an unsubscribe after a reply isn't seen here.

### Google account for Came back (bookings and Search Console)

One Google account does both, read-only: the account whose calendar the booking page books into (or that can read
that calendar: then set `AI_BOOKING_CALENDAR_ID` to its id) and the one stores add as a user in Search Console.

1. In a Google Cloud project, enable the **Google Calendar API** and the **Google Search Console API**.
2. OAuth consent screen: user type **Internal** if the account is in our Google Workspace (no review, tokens don't
   expire); else External and **Publish app** (a refresh token of an app left in Testing stops working after 7 days).
3. Credentials → Create OAuth client ID → Web application, redirect URI `https://developers.google.com/oauthplayground`.
4. In the [OAuth 2.0 Playground](https://developers.google.com/oauthplayground): gear icon → "Use your own OAuth
   credentials" (the client ID and secret), scopes `https://www.googleapis.com/auth/calendar.events.readonly` and
   `https://www.googleapis.com/auth/webmasters.readonly`, sign in as that account, **Exchange authorization code for
   tokens**, copy the refresh token.
5. Vercel: `AI_GOOGLE_CLIENT_ID`, `AI_GOOGLE_CLIENT_SECRET`, `AI_GOOGLE_REFRESH_TOKEN`, redeploy. The panel's setup
   list shows "Bookings and Search Console shares (Google)" as set up; **Check replies** then reports what Google showed.

## Sending through Saleshandy (set up 26 Nov 2026)

**Approve & send** adds the reviewed email as one prospect to a one-step Saleshandy sequence
(`src/lib/outreach/saleshandy.ts`). Saleshandy sends it from the sequence's mailbox (henry@getnavegaid.com,
warming up since 26 Nov) in the sequence's sending window; replies land in its Unified Inbox. The prospect
then reads **Sent** ("Queued in Saleshandy" on its page).

One-time setup in Saleshandy (done for the site previews; the AI-readiness engine gets its own sequence):

- Custom fields `Email Subject` (text), `Email Body` (long text, 10,000 characters), `Preview Link` (text),
  `Personal Line 1` (text: "— rated 4.8 stars from 120 reviews —" with its dashes, in the lead's language, or empty without a rating, so the sentence still reads "on Google but…"; `personalLine` in
  `outreach.ts`). **`Preview Link` is sent last**: Saleshandy silently drops every field that comes after it in
  the import (27 Nov: `Personal Line 1` and `AI Score` came out empty, so the site emails lost their rating and
  the AI readiness test its score ring; with the link last all are saved). `Email Body` isn't sent: the HTML steps
  never show it, and the plain draft is only what the SMTP fallback sends.
- Languages: English, plain international English (English leads outside GB/US/AU/CA/IE/NZ, and leads in a language with no email of its own), German, French, Dutch, Indonesian and Arabic (right to left: `dir="rtl"` on the tables), the words in `src/lib/email-templates/outreachCopy.ts`.
  A lead's language is its sheet `Language` column (English, Deutsch, Français, Nederlands, Indonesian, ...), or
  when that's empty its `Country` (DE/AT/LI, FR, NL, ID, and AE/SA/QA/KW/BH/OM/JO/EG for Arabic); anything else gets
  English. Many UAE businesses work in English: put English in their Language column to send them the English email. The draft's subject, the
  personal line and the sequence step all follow it, and the admin's preview shows that language.
- HTML version of the email: `src/lib/email-templates/outreachTemplate.ts`. `npx tsx scripts/email/build-outreach-email.ts emails/outreach`
  writes `saleshandy-step-<lang>.html` (merge tags `{{Company}}`, `{{Personal Line 1}}`, `{{Preview Link}}`), one
  per language, to paste into that language's step: turn off "Styling Removes Automatically" and paste through the editor's `<>` source view, or
  Saleshandy strips the colours. Its images load from `public/email-assets/outreach/`, so deploy first.
- Sequences "Prototype Builder – HTML" (English) and "Prototype Builder – HTML INTL" / "DE" / "FR" / "NL" / "ID" / "AR", one step each: subject `{{Email Subject}}`, body the pasted HTML; sender
  henry@getnavegaid.com; stop on reply; open/click tracking off; schedule Europe/Berlin. Its unsubscribe footer stays
  on: it is the email's opt-out line (`OPT_OUT` in `outreach.ts`; the SMTP fallback adds the same line).

What the live API does (tested 26 Nov 2026) and how the code handles it:

- `verifyProspects` is required, though the docs call it optional. We send `false` (verification costs credits).
- HTML in the body (`<p>`, `<br>`, `<a>`) silently empties every custom field, so the email would go out
  blank. The draft is plain text (line breaks and links arrive as written), and `<` or `>` is refused.
- Custom fields belong to the prospect, not the sequence: importing an address again would rewrite an email
  still waiting in another sequence. An address already in any sequence is refused.
- Imports are asynchronous: the code polls for up to ~40 seconds and reads the error report (CSV) for why a
  row was refused (unsubscribed, bounced…). Refused = sending is freed again. No answer in time = it may be
  queued, so sending stays blocked until someone checks the sequence's prospects and clicks
  **Allow sending again** or **Skip**.
- Starter has no webhooks: opens, replies and bounces stay in Saleshandy. Only AI readiness reads replies, bounces
  and unsubscribes back (above); the site builder doesn't.

## Getting the credentials (checked 25 Nov 2026)

Never paste the secrets into chat or commit them. Each one goes in two places at most: Vercel and the
other end.

### 1. GitHub Pages previews repo, by whoever signs in to the `DEV-NAVEGaid` account

`DEV-NAVEGaid` is a personal account, not an organisation, and it has no `previews` repo yet. A
collaborator can't do these steps: a fine-grained token only reaches repos its own account owns.

1. github.com/new: owner `DEV-NAVEGaid`, name `previews`, **Public** (Pages on a free account needs a
   public repo), tick **Add a README** (the code needs a first commit on `main`).
2. Optional: add an empty file `.nojekyll` at the root, so Pages publishes without a Jekyll build.
3. Repo → Settings → Pages → Source: **Deploy from a branch**, branch `main`, folder `/ (root)`, Save.
   Previews then live at `https://dev-navegaid.github.io/previews/<id>/`.
4. github.com/settings/personal-access-tokens/new: resource owner `DEV-NAVEGaid`, **Only select
   repositories** → `previews`, Repository permissions → **Contents: Read and write** (Metadata read is
   added by itself). Set an expiry and note the renewal date. Copy the token.
5. Vercel: `GITHUB_TOKEN` = the token, `GITHUB_OWNER` = `DEV-NAVEGaid`, `GITHUB_PREVIEWS_REPO` = `previews`.

Known limit: Pages has a soft limit of about 10 branch builds an hour; each site is one commit, so a
busy hour can make links go live later. The admin waits for the live check before it allows a send.

### 2. Spreadsheet web app, by the owner of the leads sheet

1. Make the shared secret: `python -c "import secrets; print(secrets.token_hex(32))"`.
2. In the sheet: Extensions → Apps Script, replace `Code.gs` with `scripts/outreach/Code.gs`, save.
3. Project Settings → Script properties: `SECRET` = the secret, `SHEET_ID` = the part of the sheet's URL
   between `/d/` and `/edit`.
4. Deploy → New deployment → type **Web app**, Execute as **Me**, Who has access **Anyone** → Deploy,
   allow access (Google warns about an unverified app for your own script: Advanced → Go to …).
5. Copy the Web app URL ending in `/exec`. Vercel: `SHEET_URL` = that URL, `SHEET_SECRET` = the secret.
6. After any later edit to `Code.gs`: Deploy → Manage deployments → edit → Version: **New version**. The URL stays.

### 3. Site engine (`site-engine` repo, its own Vercel project, Hobby)

1. Make a second secret the same way. It goes in the engine's `SITE_ENGINE_SECRET` and the website's.
2. `ANTHROPIC_API_KEY`: platform.claude.com/settings/keys → Create key (a workspace with a spend limit
   keeps the cost capped). The organisation needs credits. Builds run as Message Batches: half price,
   most done within an hour, at most 24.
3. `PIXABAY_API_KEY` goes on this site's Vercel (table above), not the engine's: the engine needs it only
   for `python -m engine.build` on a laptop.
4. `CALLBACK_URL` = `https://www.navegaid.com/api/outreach/sites` (with `www`; preview and `*.vercel.app`
   URLs of this site sit behind Vercel's login).
5. Vercel → Add New → Project → import `site-engine` (preset Other) → the three values above as
   Production env vars → deploy. `https://<engine>.vercel.app/api/health` answers `{"ok": true}`.
   Hobby only deploys commits authored by the account that owns the Vercel project.
6. This site's Vercel: `SITE_ENGINE_URL` = `https://<engine>.vercel.app/api/build`.

Hobby's monthly allowance is shared by every project on the account; going over pauses all of them,
this site included. The engine's share is small (a second or two per request, one poll a minute at
most, only with the panel open); the engine's README has the numbers. Preview photos count on this site:
a first view of a preview after a deploy downloads its photos once (roughly 3–10 MB of Fast Origin
Transfer, of 10 GB a month on Hobby), later views come from the CDN (Fast Data Transfer, 100 GB a month).

### 4. Vercel

Project → Settings → Environment Variables → add each value for **Production** → then a new deployment
(env changes only apply to deployments made after them): Deployments → latest → Redeploy, or the usual
"Update" commit from the `DEV-NAVEGaid` account. Admin → Outreach then lists nothing missing.

Email (`SALESHANDY_*`, or `SMTP_*` + `EMAIL_FROM`) and **Approve & send** belong to the email owner. Everything up to a
ready draft with a live link works without them.

### Testing without touching production

Run the site locally with the values in `.env.local` and the engine on the same machine with
`CALLBACK_URL=http://127.0.0.1:3000/api/outreach/sites`: no tunnel and no redeploy. Without any real
services, `cold-outreach-engine/.claude/demo/services.mjs` fakes the sheet (running this `Code.gs`), the
engine, GitHub, Pages and SMTP.

## Without the env vars (safe to deploy)

- The panel loads (it only needs Firestore) and lists what is missing.
- **Sync spreadsheet** stays off until `SHEET_URL` + `SHEET_SECRET` are set.
- Sheet set, engine not: Sync adds prospects as **Queued** and sends nothing; they are not marked failed.
  The first Sync or list refresh after the engine is set sends them.
- `/api/outreach/sites` answers 503 without `SITE_ENGINE_SECRET` and 401 on a bad or old signature.
- `PIXABAY_API_KEY` not set: the image service answers 503 and previews show their photo placeholders.
- GitHub not set: the callback answers 503, so the engine retries later. Email not set:
  **Approve & send** fails with the missing vars and frees the send again, so it can be retried.

## Next: plan (25 Nov 2026)

Two engines live in this admin under **Outreach**, each with its own lead source and the same review
step. Built so far: the site-preview flow above. Still to do:

### 1. Site previews: a second way in, from the lead forms

- **Add from lead forms**: a picker in the panel lists Contact and Pricing form submissions that have a
  business name, skipping ones saved with `recaptcha: "failed" | "missing"` (likely spam).
  - Contact: `contact_submissions` → `businessName`, `name`, `email`, `phone`, `industry`, `message`.
  - Pricing: `pricing_submissions` → `company` (business), `name`, `email`, `projectDescription`.
- New `src/lib/outreach/forms.ts`: lists both collections (newest 100 each, `orderBy("timestamp")`) and
  maps a submission to row fields `{ name, contact_name, email, phone, category, notes, lead_source, form_ref }`.
  `leadKey` checks `form_ref` first (`form:contact/<docId>`), so one submission is one prospect.
- API `GET`/`POST /api/admin/outreach/forms` (`requireAdmin`, CSRF on POST, zod: refs match
  `^(contact|pricing)/[A-Za-z0-9]{1,128}$`, at most `GENERATE_BATCH_SIZE`). `GET` marks submissions that
  are already prospects.
- Both ways in add to the same build queue: Sync adds sheet rows, Add adds the picked submissions.
  A failed one uses **Rebuild**. Without the engine, both only add (see above).
- `draftEmail` opens with "We found your business on Google…", which is wrong for someone who filled in
  our form. Form leads need their own opening line, written by whoever owns the email copy.
- Form leads have no address, hours or services. If the engine can't build from that, it returns an
  error and the prospect shows as Failed with the reason.

### 2. AI readiness: separate engine, due 30 Nov

Built 27 Nov: see **AI readiness (admin → Outreach → AI readiness)**. The plan as it stood:


- Input: Shopify store URLs. Output per store: report link, 2–3 personal lines for the email,
  status done / skipped / failed + reason.
- Leads we already have: Store Audit unlocks with marketing consent: `email_submissions` where
  `source == "store_audit_unlock"` and `marketingConsent == true` (`origin` = store URL, `email`,
  `locale`, `jobId` → score on the `store_audits` job). Both are deleted 30 days after the audit
  (`STORE_AUDIT_RECORD_RETENTION_MS`). Keeping them longer for outreach needs a consent/privacy decision first.
- First version, no new backend: a sidebar tab **Outreach → AI readiness** that reads
  `GET /api/admin/store-audit?days=30`, keeps rows with an email and marketing consent, shows one row per
  store and exports a CSV for the engine.
- Then: an engine contract like `siteEngine.ts` (HMAC both ways): request `{ id, store_url }`, callback
  `{ id, report_url, lines, status, reason }`, state in its own Firestore collection, sending through
  Saleshandy with `saleshandy.ts` (its own sequence, sender henry@hellomonitorly.com).
- Known limit: Monitorly's API needs a Shopify App Bridge session token, so this site can't call it
  directly; the engine has to produce the report itself.
- Open: where reports live, the email's call to action, leads per week.

### 3. Tidy-up once both exist

- Sidebar **Outreach**: "Site previews" (this panel) and "AI readiness". "Sync spreadsheet" →
  "Import spreadsheet", status "New" → "Waiting", and a source line per prospect (sheet / contact form /
  pricing form).

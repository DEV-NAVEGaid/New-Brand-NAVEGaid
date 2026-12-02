# Shopify QA Scanner backend

Source of truth: `SQA_PRD_v1.pdf`, draft 2026-09-13. The accompanying brief adds
the public domain audit and internal handover tool. The product name and website
route are **Shopify QA Scanner** and `/[locale]/apps/shopify-qa-scanner`.
The website entry is the public domain audit (`_components/StoreAudit.tsx`), in English and German.
The old `/[locale]/apps/store-audit` entry redirects to it.

## Architecture

- `src/lib/audit`: framework-independent crawler, check registry, evidence,
  scoring, stable finding IDs, resumable checkpoints, and report contracts.
- `src/lib/store-audit`: public admission, independent visitor entitlements,
  Firestore job leases, private Firestore-stored artifacts, transactional email delivery,
  browser capture, optional vision review, and retention cleanup.
- `src/lib/sqa-shopify`: OAuth and embedded session authentication, encrypted
  offline tokens and preview credentials, catalogue/theme reads, billing,
  quotas, scan history, dismissals, and signed webhooks.
- `src/lib/store-audit/background.ts`: Vercel execution. HTTP handlers admit a
  scan, respond immediately, and run one bounded slice with `after()`. A slice
  that yields asks `/api/sqa/continue` for a fresh invocation. No persistent
  worker. Firestore (including private file storage) reuses the project's infrastructure.
- `scripts/audit-store.ts`: internal handover gate over the same core.

Every deterministic check returns `pass`, `fail`, `unknown`, or
`not_applicable`, with an explicit unit and inspected/failed/skipped/unresolved
counts. Findings contain a stable ID, severity, source, location, observation
time, evidence, and fix instructions. Missing measurements, robots restrictions,
timeouts, unsupported markup, and incomplete template coverage remain unknown.
The health score covers whatever was checked and is always shown once anything
was scored; when a required check could not run, `eligible` is false and the
report labels the score partial. An audit that inspected no storefront page has
no number: robots.txt alone must not print a score. When the bare domain
redirects to another host (gymshark.com → us.checkout.gymshark.com) and
`www.<domain>` answers 200 itself, the audit runs on `www.`. A sampled audit never
claims that an entire catalogue is healthy.

AI observations have `class: "ai"` and the label **Possible issues, review
these**. They do not affect deterministic counts, score, or CLI exit status.
An AI/provider failure preserves the deterministic report. Public AI review
runs as a separate job only after the requesting visitor unlocks the report;
its enriched report is never shared through the deterministic cache. Claude
Haiku reads the PageSpeed screenshots and page copy for layout, placeholder,
copy, claim and trust issues (no shipping, delivery or returns information near
the purchase area; descriptions too thin to say what is sold). The AI never
measures speed: PageSpeed numbers come only from PageSpeed.

## Vercel setup

Deviation from the PRD: the PRD recommends a persistent worker; this deployment
is Vercel-only. The PRD's non-negotiable still holds: no scan runs inside the
request/response cycle. Each scan runs as resumable slices:

1. Admission (`POST /api/store-audit/jobs`, `POST /api/sqa/shopify/scans`)
   commits the job, responds, then runs the first slice with `after()`.
2. A slice works for at most ~230 s (functions allow 300 s), checkpoints to
   private Firestore file storage, releases its lease and calls `POST /api/sqa/continue`
   (Bearer `CRON_SECRET`) so the next slice runs in a new invocation. The
   target is this deployment (`VERCEL_URL`, else `NEXT_PUBLIC_SITE_URL`), never
   the request Host header, and redirects are not followed.
3. If an invocation dies, its lease expires (~290 s). The next client poll
   (`GET` job/scan) or the daily cron resumes it. Lease IDs fence late writes.

| Variable | Purpose |
| --- | --- |
| `FIREBASE_ADMIN_PROJECT_ID` | Firestore project |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | Service account email |
| `FIREBASE_ADMIN_PRIVATE_KEY` | Service account private key |
| `NEXT_PUBLIC_SITE_URL` | Canonical HTTPS website origin used in report links and bot identification |
| `BREVO_API_KEY` | Transactional report email delivery |
| `CRON_SECRET` | **Required.** Authenticates slice continuation and the cron |
| `VERCEL_AUTOMATION_BYPASS_SECRET` | Only if Deployment Protection is on: lets continuation calls reach protected deployments |
| `STORE_AUDIT_TRUSTED_IP_HEADER` | Non-Vercel deployments only; leave unset on Vercel |

Deploy `firestore.indexes.json`. Enable Fluid compute (default for new
projects) so functions get 300 s. `vercel.json` sets `maxDuration: 300` on the
scan routes. The cron in `vercel.json` runs daily (Hobby-compatible); on Pro,
`*/10 * * * *` resumes dead slices faster. Without `CRON_SECRET`, slices
only advance while someone polls.

**Browser rendering on Vercel:** Playwright's bundled Chromium does not run in
Vercel functions. Running a serverless Chromium build requires disabling
Chromium's sandbox; that was deliberately *not* done. On Vercel, set
`PAGESPEED_API_KEY`: the PageSpeed adapter supplies lab metrics and console
errors for key pages, plus Lighthouse's above-the-fold mobile screenshot, which
the public AI review reads alongside the fetched page copy. Without it, those
checks report *unknown*. Browser screenshot capture, theme previews /
password-protected stores, and Tier 2 visual analysis stay unavailable on
Vercel and are rejected before any quota is used. Browser capture still works locally and in the CLI
(`npm run sqa:browser:install`, `STORE_AUDIT_BROWSER_ENABLED=1`).

Browser and AI configuration:

| Variable | Purpose |
| --- | --- |
| `STORE_AUDIT_BROWSER_ENABLED=1` | Enable isolated Playwright Chromium capture |
| `PLAYWRIGHT_BROWSERS_PATH` | Optional browser installation location; use the same value for installation and execution |
| `PAGESPEED_API_KEY` | Optional Lighthouse/PageSpeed adapter when browser capture is disabled |
| `ANTHROPIC_API_KEY` | Optional AI review ("Run AI review"); without it the review reports unavailable |
| `STORE_AUDIT_AI_MODEL` | Optional Claude model override; default `claude-haiku-5-5` |

Where browser capture runs (local/CLI), run it as an unprivileged user with
Chromium sandbox support. The browser uses
a local proxy that pins public DNS addresses, blocks private networks, enforces
read-only requests, and prevents checkout/cart mutations. Capture limits bound
page time, DOM size, screenshot bytes, and resource counts. Unsafe or incomplete
captures produce unknown outcomes. Browser interception does not provide
trustworthy transfer-size performance measurements; those remain unknown.

Lighthouse lab observations are labelled as lab observations. Field Core Web
Vitals (LCP, INP, CLS) come from the real-visitor data PageSpeed returns: the
page's own when Google has enough visits for it, else the whole store's
(origin), recorded under the origin's address and counted once.
Pre-cart shipping interpretation, checkout interaction, translation/currency
comparison and full-graph orphan detection require additional evidence; the core
exposes their missing evidence rather than inventing a result. Visual observations are suggestions, including
44px touch-target review; they are not compliance certification.

## Public API

All reads after admission use `x-store-audit-token`. Only its hash is stored.
Tokens in report email links use the URL fragment, which the viewer removes
before requesting the report. Private responses disable caching and indexing.

| Endpoint | Contract |
| --- | --- |
| `POST /api/store-audit/jobs` | `{ "domain": "store.example", "locale": "en" }`; returns 202 with job ID/token, or 200 for a cached completed report |
| `GET /api/store-audit/jobs/{id}` | Status/progress, then free score and deterministic category/check counts; exact locations and fixes are redacted until unlock |
| `POST /api/store-audit/jobs/{id}/unlock` | `{ "email": "merchant@example.com", "deliveryConsent": true, "marketingConsent": false }`; transactionally grants this visitor access and claims bounded email delivery |
| `GET /api/store-audit/jobs/{id}/report` | Unlocked complete JSON report; `?format=html` returns an escaped, self-contained, printable report |
| `POST /api/store-audit/jobs/{id}/observations` | Unlocked visitors queue optional screenshot/copy review; poll the job endpoint for separate observation status/findings |
| `GET /api/cron/resume-store-audit` | `Authorization: Bearer <CRON_SECRET>`; runs uninstall erasure first (each purge job isolated, so one failure never blocks the rest), then resumes stalled slices and applies retention |
| `POST /api/sqa/continue` | Internal, `Authorization: Bearer <CRON_SECRET>`; `{ "kind": "public" \| "observation" \| "shopify", "path": "<job document path>" }` |

The email opens `/[locale]/apps/shopify-qa-scanner/reports/{id}#token=...`.
The report viewer supports browser print / Save as PDF. Export includes every
finding, all check rows, incomplete coverage, evidence, and separate AI results.
Report delivery consent and optional marketing consent are recorded separately;
delivery-only visitors are not added to Brevo marketing lists.

Default public crawl: 40 pages, 240 link probes, 32 MB of fetched HTML, four
representative render targets, and a four-minute evidence budget. The sample is
weighted towards product pages (then collections); paginated listings and
alternate-language copies are only crawled when nothing else is left, except
the home page's first same-store hreflang alternate, crawled right after it so hreflang
reciprocity can be checked (alternates outside the sample count as skipped; alternates
on other domains are other stores and are not counted). A page's
template comes from its URL first; JSON-LD only classifies paths that say nothing
(collection grids often embed Product markup for their tiles). Stores with
~1.5 MB pages spend the 32 MB before the 40 pages; pages left out by that budget
count as sampling, like the page budget, not as pages that failed. The crawl
stops 2 MB short of the budget so outbound hosts' robots.txt files can still be
read, and a response cut off at its cap counts against the budget (the fetcher
already counts those bytes; before 2026-10-30 they drained its total unseen and
every outbound link on heavy stores came back blocked). A sample with a few pages
that timed out or were throttled still has complete template coverage; most
pages failing, or any failure in a full-inventory (app) audit, does not. The sampler
counts each page as the kind it was ranked by (its URL), and `/pages`, `/blogs`
and `/policies` never become products through a store-wide Product snippet.

The public report lists only checks the public scan can establish. Checks that
need a browser (mobile overflow, font size: Lighthouse 13 dropped its
`font-size` audit) and the evidence-less placeholders (checkout entry, shipping
info, translation, currency, orphans) run in the internal CLI only. Field-metric
checks are not applicable when Google publishes no field data at all, and a
metric Google leaves out (2026-10-30 morgenfreude.com: no INP for the store)
is not applicable for that check alone.
Render-blocking resources come from Lighthouse 13's `render-blocking-insight`.

Product records: for up to eight sampled product pages the audit reads Shopify's
public, read-only `/products/<handle>.js` (no key; robots.txt and the store's
rate limit apply as for any request; a 429/430 stops the rest). Three checks
compare the page with it: the Product JSON-LD price must match some variant's
price (`sd.price.mismatch`), its availability must agree with whether anything
can be bought (`sd.availability.mismatch`), and the product's own description
needs at least 50 words (`seo.description.thin`). Stores without such records
(other platforms) get "not applicable", never a guess.

Platform: any site may be scanned. The report records `platform`: "shopify" when an
inspected page carries Shopify's marks (`cdn.shopify.com`, the `Shopify` global, a
`.myshopify.com` domain) or a product record was read, otherwise "other". The public
report shows a note for "other"; the score is computed the same way.

PageSpeed for the first home, collection, product and cart page starts as soon
as the crawl inspects each one (they are the render targets
`representativePages` picks), so the runs overlap the crawl and the link probes
instead of starting after them. A page gets two runs (the one started during
the crawl is the first); when both fail or only reach the console-only
fallback, the template gets one more run on another sampled page of the same
kind, if the sample has one, since a heavy or broken page tends to fail again
(2026-10-30 allbirds.com: 2 of 4 first runs failed, then 2 of 4 fell back).
A full run always beats a console-only one. A drawer cart's run counts for
the cart even though `/cart` lands on another page of the store with the
drawer open. A console-only run that is still the best answer leaves the lab,
network, render-blocking and tap-target checks unresolved for that page only;
like any check, they read "not checked" only when unresolved runs outnumber
measured ones. Lighthouse's `notApplicable` (allbirds.com `target-size`) is an
answer, not missing data: that run is not counted, and a check where every run
was not applicable reads "not applicable". The free report keeps each
failed run's reason (URLs removed). A full PageSpeed run takes
20-120 s and heavy Shopify pages sometimes fail on Google's side, so each page
gets 150 s: a 5xx is retried once after a 2-3 s jittered pause, and a
best-practices-only run (25-70 s, never retried) starts alongside; when the
full run fails or times out it supplies the console errors the required
console check needs. Runs are attributed to the document Lighthouse loaded
(`mainDocumentUrl`), since themes rewrite the address bar after load. Lab metrics, network data and the screenshot then stay "not
checked" for that page. A 4xx (quota, bad URL) is never repeated, so a page
costs at most three PageSpeed requests per run, a template at most nine and a
scan at most 36; with the default `STORE_AUDIT_GLOBAL_DAILY_MAX` of 300 that
stays under the API's 25,000 queries a day even if every run failed. The key is server-only, one project, no quota
workarounds (Google APIs Terms §2(d)). Destinations outside the probe sample or
excluded by robots.txt count as *skipped*, not unknown, and a check is only
"not checked" when its unresolved units outnumber the ones it established, or
when it established none (e.g. an unreachable robots.txt blocked every probe).
The console check follows the same rule for missing render runs.
Shopify throttles unsigned bots, so the public audit asks the store at most
~2 requests a second per host, never re-requests a page the crawl already
fetched (its GET answers that link), probes images before links, and stops
asking a host once it answers 429/430: the rest of that kind count as skipped,
with a coverage note saying how many were not checked. Inconclusive answers are
summarised by status in the coverage notes.
Shopify platform traffic (monorail, `*.shopifysvc.com`, `shop.app`,
`/shopifycloud/`) is not counted as store console or network errors. Requests for
the same origin/configuration share a crawl but receive independent tokens and
unlock states. Completed deterministic reports are cached for 24 hours; a
follower's retention cannot outlive the source artifact.

| Optional limit | Default |
| --- | --- |
| `STORE_AUDIT_BURST_MAX` | 3 admissions per IP per 15-minute bucket |
| `STORE_AUDIT_DAILY_MAX` | 10 admissions per IP per UTC day |
| `STORE_AUDIT_DOMAIN_DAILY_MAX` | 3 fresh crawls per origin per UTC day |
| `STORE_AUDIT_GLOBAL_DAILY_MAX` | 300 fresh crawls per UTC day |
| `STORE_AUDIT_UNLOCK_DAILY_MAX` | 5 new unlocks per email per UTC day |
| `STORE_AUDIT_AI_DAILY_MAX` | 30 new AI reviews (Haiku calls) per UTC day, site-wide; on top, one visitor (IP) starts at most 3 a day |

A new unlock also emails the team (`SALES_NOTIFICATION_EMAIL`, else the
reply-to address): store, score, finding counts and whether the visitor opted
in to marketing. Reply-To is the visitor only when they opted in.

Reports, screenshots and the access link expire after 3 days, with cached
followers capped to source expiry. A store's older complete scan loses its
files as soon as a newer one is complete, unless someone unlocked it (the email
promised the link until its date). The small job record (score, counts) and
its unlock lead stay 30 days for the admin list. The daily cron
(`cleanupPublicAudits`) applies both. Cleanup deletes only each job's own
artifact prefix; a cached visitor cannot delete another job's source report.
Storage deletion failures leave the record for the next day's run.
Checkpoints and reports are stored gzip-compressed (level 1, ~5x smaller), so
a checkpoint save costs a fifth of the 1 MB Firestore chunk writes; files
saved before that are read as plain JSON.
On Vercel, admission uses its controlled `x-vercel-forwarded-for` header
([Vercel request-header contract](https://vercel.com/docs/headers/request-headers)).
Other deployments share a conservative unknown-IP bucket until a trusted
proxy header is configured. An arbitrary Cloudflare header cannot bypass limits.

## Shopify and internal use

See [Shopify setup](sqa-shopify.md) for install/session/billing endpoints,
read-only scopes, webhook registration, and plan configuration. Paid prices
and quotas require explicit configuration because the PRD leaves final pricing
open. Tier 2 requires active billing and configured browser/vision execution.
Initial scheduled merchant re-audits are outside the PRD's launch scope.
The public page is the domain audit, not an embedded Shopify dashboard.

The internal gate accepts a domain and optional newline-delimited manifest:

```sh
npm run sqa:audit -- store.example --manifest urls.txt --pages 100 --output report.json
```

Exit 0 means no verified critical finding and required coverage is complete;
exit 1 means a verified critical finding; exit 2 means incomplete required or
manifest coverage, invalid input, or infrastructure failure. Configure browser
capture for console/template checks. With no browser evidence, the gate reports
incompleteness rather than passing. The manifest must contain URLs from the
audited origin. Crawling and probes respect robots.txt and public-target rules.

## Verification

```sh
npm test
npm run lint
npx tsc --noEmit
npm run build
```

Tests use controlled fixtures and mocked service boundaries for SSRF policy,
robots, partial evidence, score suppression, registry checks, stable history,
quotas, tenant authentication, cache isolation, consent, private report
redaction, retries, checkpoints, stale-slice fencing, and continuation auth. Live Shopify OAuth,
subscription approval, Firestore indexes, Brevo delivery, and
the selected vision model must also be exercised in a configured staging
deployment before merchant launch.

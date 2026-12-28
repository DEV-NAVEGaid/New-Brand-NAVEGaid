# AI-readiness engine

A separate engine, in its own repo and Vercel Hobby project, that scans an online store the way an AI shopping
assistant reads it and returns, per store, what every outreach engine returns (Outreach Engines handover,
22 Nov): the **report**, **2–3 personal lines**, **status + reason**, plus a contact address the store's own
pages show. This site keeps the report and serves it; a person reviews the email and sends it.

State on 4 Dec 2026:

- Engine: repo `DEV-NAVEGaid/ai-readiness-engine` (main `3882bb8`, 4 Dec), live at
  `https://ai-readiness-engine.vercel.app` (`/health` says which optional keys are set, engine #13).
- Admin: **Outreach → AI readiness** on navegaid.com (main `861856f`), code in `src/lib/outreach/aiReadiness.ts`,
  `src/lib/outreach/aiEngine.ts`, `src/app/[locale]/admin/_components/AiReadinessPanel.tsx`. The setup list reads
  the engine's `/health` (admin #57).
- Open PRs, not live until merged: engine #12 (report always white, DM Sans, the score leads page 1), admin #56
  (smaller code, same behaviour) and engine #14 (ChatGPT and Gemini answer as their own apps do; Claude opt-in).
  Lines below marked "(engine #14)" describe that PR.
- This doc started as the 26 Nov plan. **Changed from the plan** below lists what the build did differently.

## How it works, end to end

1. **Sync** reads the prospects spreadsheet (`AI_SHEET_URL`, an Apps Script web app like `SHEET_URL`) and keeps one
   Firestore doc per store domain in `ai_readiness_prospects`. A row needs a store address in a `URL`, `Website`,
   `Store URL` or `Domain` column; the same domain twice counts once. Rows without a `Lead ID` get one written back.
   Skip rules run here (Do not contact, countries in `AI_NO_EMAIL_COUNTRIES`, an invalid email, no website, the same
   store twice; see `docs/outreach.md`): a skipped store gets Status "Skipped" and a Skip reason and is never scanned.
2. **Scan next** claims the next `AI_SCAN_BATCH_SIZE` stores (default 3) in sheet order, or **Scan** one store, and
   calls the engine inside `after()` of a 300 s route. The website sends the domain, `Country`, the brand (`Brand`,
   else `Name`, else the domain) and a catalog search word taken from `Niche` ("Health & wellness (magnesium
   supplements, sleep)" → "magnesium supplements").
3. The **engine** scans the store (next section) and answers with the whole report page, its Content-Security-Policy,
   the lines, the contact address, `checks_passed` ("8/12") and `score` (0–100).
4. The website stores the report in `ai_readiness_reports/<token>` and serves it at
   `https://www.navegaid.com/ai-report/<token>`. It drafts the email in the report's language (German for
   DE/AT/CH/LI, else English) with the lines, the score and the link, and writes Status, Report link, AI score, Top
   issue and Email draft back to the sheet.
5. A person edits and approves the email. It is queued in Saleshandy's AI readiness step for that language (an HTML
   email, `monitorlyTemplate.ts`, with the personal line and a score image `score-<0..100|na>.png`), or, with no
   Saleshandy key, sent over SMTP as the plain draft. With the key set and no step for the language, nothing is sent.
   Saleshandy sends two follow-ups, day 3 and day 7, in the same thread. **Approve & send** stops once
   `AI_DAILY_SEND_LIMIT` stores were emailed in 24 hours. **Send test** sends the same email through the same step to
   an address you type (your own inbox, to check or demo it): the store stays unsent, so Approve & send still sends the
   real one; never the store's own domain or address. Saleshandy emails an address once (use name+2@ for the next
   test), its follow-ups reach the test address too (reply to the test, or remove it in Saleshandy, to stop them), and
   Check replies doesn't read it.
6. The report counts its own visits (`reportViews.ts`): a small script reports back after 3 seconds on screen and when
   **Book a free call** or **Get a fix quote** is clicked. That skips mail scanners, which fetch every link but don't
   stay. It counts only once the store was emailed, a reload within 30 minutes is the same visit, and no cookie, IP
   address or browser detail is kept. **Open report** in the admin adds `?team`, which counts nothing. The Sent card
   shows how many stores opened and clicked; each store shows its own. Reports already sent count from this deploy on.
7. Replies, bounces and opt-outs are read back from Saleshandy, and booked calls and Search Console shares from
   Google, daily at 07:00 UTC and with **Check replies**. Stores that came back show under **Came back** (setup in
   `docs/outreach.md`).

## Engine API (as built)

| Route | |
|---|---|
| `POST /v1/scan` | `{ id, url, country?, lang?, brand?, hint?, any_site?, bugs? }` → `{ id, status, reason, report: { html, csp, expires_at } \| null, email, lines, checks_passed, score }` |
| `GET /bot` | What the bot reads and how to opt out (`User-agent: AIReadinessCheck` / `Disallow: /`) |
| `GET /health` | `{ "ok": true, "answers", "visibility" }`: whether the engine's `ANTHROPIC_API_KEY` and both `DATAFORSEO_*` are set (true or false only). The panel's setup list reads it, kept 10 minutes. |

- Signed like the site engine: `X-Timestamp` (unix seconds, ±5 min) and
  `X-Signature: sha256=<hex HMAC-SHA256 of "timestamp.body">` with `ENGINE_SECRET` (the website's `AI_ENGINE_SECRET`),
  compared timing-safe. Bodies over 16 KB get 413, a bad signature 401, a missing secret 503.
- `lang` defaults from `country` (DE, AT, CH, LI → German). `id` ≤ 200 chars, `url` ≤ 2048, `brand` ≤ 120, `hint` ≤ 80. `any_site: true` (Single checks in the admin, `aiCheck.ts`): a report for any website, store or not; only a blocked or rate-limited site, or one with nothing to score, is skipped. A site with no products and no sign of a store (cart or checkout link, returns or shipping page, store platform) gets its visitors' questions instead of the store's. The admin's optional "What it offers" goes in `hint`; left empty, the engine works it out. The answer's `store` says which of the two it was. **Email report** on a check puts the site in the store list awaiting approval (`addCheckedStore`) and opens the same review screen, so the skip rules, the daily limit and Approve & send apply as for any other store. It isn't in the sheet. A site that isn't a shop gets the same email, worded for shops; the review screen says so. A check for "Europe" can only be emailed while `AI_NO_EMAIL_COUNTRIES` is `NONE`.
- Synchronous and stateless: the engine keeps nothing. A scan stops at 150 s and still answers; the website waits up
  to 200 s inside a 300 s function and marks a scan still "scanning" after 6 minutes as failed (Rescan).
- `bugs` is what the website's short QA scan found just before (`storeBugs.ts`): `{ pages, found: [{ id, count,
  example }] }` or null. The engine words it (`copy.ts`, `BUGS`) as the report's "problems shoppers and Google run into"
  part and adds the worst one to the first personal line, the only line the sent email carries. Never scored.
- An exception inside a scan answers `failed` / "engine error", never a 500.
- `npm run scan:sheet` in the engine repo is the local runner: it reads the prospects `.xlsx` (Shopify rows, wellness
  first, then Winnability), calls the engine over the signed API and writes `data/results-<date>.csv` plus each report
  as `data/reports/<lead id>.html`.

## Store bugs (the QA scanner's part)

Before each engine scan the website runs the Shopify QA Scanner's own audit (`src/lib/audit`) on the store, on any
platform: up to 10 pages and 60 links, no speed test, at most 85 s, nothing stored, no paid call. It runs first, not
beside, because two scans at once get rate-limited.

- Shown: dead links, images that don't load, a price or stock status in the product data that differs from the store,
  pages without a title or description, pages sharing a title. The last three need two pages or more.
- Left out: findings the owner could dispute (policy links, empty menu links) and what the engine checks itself.
- No findings, or a store that can't be read: the report has no such part and the email line stays as it was.
- Shopify reports link to the full scanner (`?store=<domain>&utm_source=ai-report&utm_campaign=sqa-full-scan`), where
  unlocking the result is a lead. The scanner page is for Shopify, so other platforms don't get the link.

## What one scan does

```
robots.txt (follow the store's redirect; re-read /robots.txt on the final host)
→ robots.txt answered 5xx, 429 or 430?  skipped, "robots.txt answered HTTP <n>, retry later"
→ robots.txt disallows AIReadinessCheck for "/"?  skipped, "robots.txt disallows this check"
→ homepage: platform (Shopify, WooCommerce, Shopware, Magento, other) and policy links
→ catalog, up to 5 products
    Shopify      agent endpoint (UCP over MCP, /api/ucp/mcp): search_catalog with the hint, "bestseller", the brand
    WooCommerce  public Store API /wp-json/wc/store/v1/products (hint search, then orderby=popularity),
                 unless robots.txt disallows /wp-json/
    otherwise    up to 5 product pages linked from the homepage, read from JSON-LD or microdata; when those
                 links find none, up to 3 product pages from the store's sitemap
→ products found?  AI visibility starts beside the remaining steps (DataForSEO, see below; never the store)
→ buyer questions: returns, shipping to the lead's country, cancelling (EN or DE)
    Shopify      ask_business on the agent endpoint ("store-ai")
    otherwise    Claude Haiku 5.5 reads up to 4 policy pages ("pages"), only when ANTHROPIC_API_KEY is set
→ /agents.md (Shopify only)
→ one product page (a product with a price first)
→ fewer than 6 scored checks?  skipped, with the first reason that fits:
    "rate-limited by the store (HTTP 429), retry later"   a page answered 429 or 430
    "the store blocks automated requests"                 the homepage answered 401/403 or a bot check
    "no product data (schema.org Product) on the <n> store pages read (homepage links, then the sitemap)"
    "only <n> checks could run"
→ contact address: homepage and policy pages already read, else the contact or imprint page
```

- Every step may fail. A failed step, a 429 or a non-200 makes its checks `unknown`, never a fail.
- Limits per scan: one page every 4 s per host, agent endpoint calls 1.5 s apart, 15 s per request, 5 redirects
  (each re-validated), pages up to 2.5 MB (Shopify product pages with inline JSON pass 1 MB), robots.txt 768 KB,
  agent endpoint replies 1 MB, 6 MB in total, 150 s budget.
- User agent `AIReadinessCheck/0.1 (+<PUBLIC_URL>/bot)`; robots.txt is obeyed for that agent and `*`.
- A page that redirects off the store is never read. A 4xx robots.txt means "no rules", a 5xx full disallow (RFC 9309).

### Buyer questions off Shopify (Claude Haiku 5.5)

- One Messages call per store: model `claude-haiku-5-5`, thinking disabled, effort `low`, JSON-schema structured
  output, `max_tokens` 2048, 30 s timeout, one retry.
- Policy pages in order: returns first, then shipping, terms, FAQ; footer links before others. Shopify stores also try
  `/policies/refund-policy`, `/policies/shipping-policy`, `/policies/terms-of-service`.
- Pages over 4,000 characters keep only the sentences about returns, shipping and cancelling plus one either side. A
  page whose text repeats another is sent once. On 8 stores that was 37% fewer input tokens (about 6.2k → 3.9k).
  `npm run answers:ab` checks the verdicts stay the same.
- Page text sits inside `<page>` tags with any `page` tag in it stripped, and the system prompt treats it as data. The
  same regex rules as for Shopify's store AI grade the answer, so the model never decides pass or fail.
- Cost at Haiku 5.5's $0.10 in / $0.50 out per MTok (prompts under 100k tokens; $0.50 / $2.50 above): about $0.0005
  per store typical, $0.004 at most (4 pages × 30k characters). Any API or parse failure leaves the three answers
  `unknown`.

### AI visibility (DataForSEO, merged 2 Dec)

Asked from outside, never the store and never Google itself, and only when `DATAFORSEO_LOGIN` and
`DATAFORSEO_PASSWORD` are both set. It starts once products were found (a store without any costs nothing) and has
90 s in all; a part that fails or comes back empty is left out, never counted against the store.

- **Google**: `ranked_keywords` (how many searches the site ranks for and how many of them Google's AI Overviews cite
  it for) and two live result pages in the store's market, for its name and for the sheet's product word (the `hint`),
  each with the AI Overview loaded.
- **One shopper question** to AI assistants: "Where can I buy `<product word>` online with delivery to `<country>`?"
  (German for DE/AT/CH/LI). Without a product word only the ranked keywords and the name search run.
  - Main today: ChatGPT (gpt-4o-mini), Gemini (gemini-2.5-flash) and Perplexity (sonar) through DataForSEO's LLM
    Responses API, and Claude Haiku 5.5 with one web search; all four by default, about $0.10 a store.
  - Engine #14: ChatGPT (web search forced) and Gemini as their own apps answer a shopper in that market (DataForSEO's
    LLM Scraper, $0.004 an answer, no model version to keep current), Perplexity as before, Claude opt-in. About
    $0.033 a store.
- **Judged by code, not a model**: the store counts as named when its domain is in the answer or the sources it cited,
  or its brand name (4+ letters, not a word of the question) is in the text; a ChatGPT product card for the store
  counts too. The shops it named instead are domains in the answer that also came back from that assistant's own
  search or citations, at most 3. Engine #14 adds: an app's source list alone doesn't name the store, an answer with
  no source that doesn't name it (a question back, a refusal) is left out, and Reddit, YouTube, Wikipedia and social
  networks never count as a shop.
- **`VISIBILITY_ASSISTANTS`** (engine env) picks who gets the question: `chatgpt`, `perplexity`, `gemini`, `claude`.
  Empty means the default (main: all four; engine #14: the brief's three, add `claude` for about $0.011 more).
  Claude is opt-in on #14 because it is the dearest answer and the least repeatable: in a public same-day repeat test
  (localaisources.com, November 2026, 10 questions asked three times) ChatGPT and Perplexity named at least one same
  business in all 10, Gemini in 8, Claude in 3.
- Answers change from day to day, so the report shows them as notes (section "AI visibility"), never scored. Each scan
  logs its spend (`[visibility] <host>: … DataForSEO calls $…, Claude $…`). The DataForSEO balance is shared with the
  Shopify QA app.

## Checks (v1, as built)

Each check is `pass` / `fail` / `unknown` / `info`. Only pass and fail are scored. Impact weights the score (high 3,
medium 2, low 1); effort sorts the fix plan (quick, content, theme).

| Group | Check | Pass when | Impact | Effort |
|---|---|---|---|---|
| Buyer questions | `answer.returns` | The answer states a return window, or no returns | high | quick |
| | `answer.shipping` | A shipping sentence states a cost and another a delivery time | high | quick |
| | `answer.cancel` | The answer states a cancel window or rule, and doesn't say none is stated | low | quick |
| Catalog | `catalog.category` (Shopify) | At most half the products lack a Shopify taxonomy category (`TaxonomyCategory/na` counts as missing) | high | quick |
| | `catalog.description` | Median description 50+ words (fewer than 3 products: unknown) | medium | content |
| | `catalog.variants` | No generic option names ("Option 1", "Title", "Choose an option") | low | quick |
| | `catalog.alt` | At most half the main images lack alt text (file names count as missing; not judged on WooCommerce) | low | content |
| | `catalog.excluded` (Shopify) | Info only: a product looks like CBD, sexual wellness or nicotine | – | – |
| Product page | `page.schema` | Product JSON-LD or microdata with a price | medium | theme |
| | `page.returns`, `page.shipping` | Return policy / shipping details in the product data (`hasShippingService` accepted) | medium | theme |
| | `page.buy` | A named add-to-cart button in the server HTML (compare and wishlist don't count) | medium | theme |
| | `page.labels` | Option and quantity fields of the product's own cart form have labels | medium | theme |
| | `page.gtin`, `page.rating`, `page.brand` | In the product data (a brand with no letters is missing) | low | quick / content |
| Crawler access | `ai.search` | No AI search bot disallowed | high | quick |
| | `robots.policies` | The policy page isn't blocked for OAI-SearchBot (`/policies/` on Shopify) | high | quick |
| | `ai.training` | Info only: which training bots are blocked | – | – |
| Shopify setup | `policies.listed` | `/agents.md` lists privacy, terms and refund policies | high | quick |
| | `agent.endpoint`, `agent.instructions` | Info only: endpoint answered; agents.md missing, Shopify's default, or the store's own | – | – |
| AI visibility | `visibility.overview` | Info only: searches ranked for, how many Google's AI Overviews cite the site for, the product-word search | – | – |
| | `visibility.brand` | Info only: the search for the store's name and its AI Overview | – | – |
| | `visibility.assistant` | Info only: who was asked, who named the store, the shops named instead | – | – |

- Bots graded as search: OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User, PerplexityBot, Perplexity-User,
  Applebot, Bingbot, meta-webindexer, Amzn-SearchBot. As training (info): GPTBot, ClaudeBot, Google-Extended,
  Applebot-Extended, CCBot, meta-externalagent, Amazonbot.
- Page checks without any Product data: `page.schema` fails once; GTIN, rating, returns, shipping and brand read
  `unknown`.
- Shopify-only checks and the SEJ benchmarks show on Shopify reports only.

## Report

- Score 0–100 from the weighted checks; bands 80+ ready, 55–79 needs work, under 55 at risk, each with one line on what
  it means.
- Sections: overview (score, biggest gaps, what already works, a bar per category), the buyer questions as the exchange
  with the store's AI (or "an assistant reading your pages") word for word with the scan date, how AI agents see the
  products (image, price, stock, category, alt text, the description as the endpoint returns it, worst first), the fix
  plan in impact × effort quadrants (why it matters, the page it was checked on, the benchmark, how to fix, example
  policy wording, schema.org snippets), all checks, then method, limits ("no guarantee an assistant recommends you")
  and sources.
- Benchmarks on Shopify reports: Search Engine Journal's test of 122 Shopify stores (14 Oct 2026) for returns (70 of
  88), shipping (0 of 88), cancelling (2 of 88) and `/policies/` blocked (51 of 122).
- EN and DE, light and dark, no horizontal scroll at 390 px, a Save as PDF button (A4, page number only, nothing split).
- `REPORT_BRAND` sets the wordmark; empty shows the report title alone. The brand is the owner's call (Monitorly is a
  Shopify app and reads wrong on WooCommerce or Shopware stores).

## Personal lines and the email

- Fixed EN/DE templates (`src/copy.ts`) filled from the checks, so a line can't claim what the scan didn't see. No
  model writes them.
- Up to two findings in this order: an AI assistant that didn't name the store and who it named instead ("named X,
  not your store"; named by every assistant asked, this is the line on what already works), excluded category, category, shipping answer, returns answer, page returns, AI
  search bots, `/policies/`, policies listed, description, schema, GTIN, rating, buy button, labels, cancel answer,
  variants, alt text, brand. At most one product-page finding; returns and shipping missing on the same page become one
  line.
- Then one thing that already works: a store-specific win first (returns, shipping, cancel answer, rating), the agent
  endpoint as the last resort.
- The draft: subject "How AI shopping assistants see <brand>" / "Wie KI-Shopping-Assistenten <brand> sehen", the
  checks passed, the lines, the report link, the signature and postal address. To: the sheet's `Email` or
  `Contact email`, else the address the engine found.
- Send refuses when the report expired, when the body lacks the report link, or when a send already started (`sentAt`
  is claimed first, so two clicks can't send twice).

## Statuses

Engine:

| Status | When |
|---|---|
| `done` | At least 6 checks scored; report, lines, address |
| `skipped` | robots.txt disallows the check or answered 5xx/429; fewer than 6 checks could run (the reasons under **What one scan does**) |
| `failed` | Invalid or blocked URL, the store didn't answer, engine error; the reason is passed through |

Website (`ai_readiness_prospects.status`, sheet Status in brackets):

| Status | |
|---|---|
| `new` | In the sheet, not scanned ("Not scanned" after a restore) |
| `scanning` | Claimed ("Scanning"); counts as failed after 6 minutes |
| `ready` | Report stored, draft waiting for review ("Scanned 8/12", Report link set) |
| `failed` | Engine said skipped or failed ("Not scannable" / "Scan failed"); Rescan |
| `sent` | Queued or sent ("Sent 2026-11-30") |
| `skipped` | A person or a skip rule skipped it ("Skipped", with the Skip reason); Restore brings it back once the rule no longer applies |

Take down deletes the report doc, so its link answers 404 ("Report taken down", or "Sent, report taken down"). A rescan keeps the token, so a
link already sent stays valid.

## Storage and serving (this site)

- `ai_readiness_prospects/<id>`: one per domain, with the row's fields, status, token, lines, found address, draft and
  send state. Every write is a compare-and-set on `updatedAt` in a transaction.
- `ai_readiness_reports/<token>`: the HTML (≤ 900 KB, a Firestore doc holds 1 MiB), its CSP, prospect id, expiry
  (90 days) and creation time. The token is 16 random bytes, base64url, never the lead id or store name.
- `/ai-report/<token>`: the engine's CSP plus `sandbox allow-scripts allow-modals allow-popups
  allow-popups-to-escape-sandbox`, so the page runs as an opaque origin with no access to this site's cookies or admin
  APIs. `X-Robots-Tag: noindex, nofollow`, `Referrer-Policy: no-referrer`, `nosniff`, `Cache-Control: private,
  max-age=300`. 404 for an unknown token, 410 after expiry.
- The engine's CSP: `default-src 'none'`, the PDF button's script by hash, inline styles, images from data: and
  cdn.shopify.com or the store's own host, fonts from data:, no base, forms or framing.
- Firestore rules deny all client access (`match /{document=**}` → `if false`); only the admin SDK reads these.

## Env vars

Engine (Vercel project `ai-readiness-engine`, Production):

| Var | |
|---|---|
| `ENGINE_SECRET` | HMAC secret; the same value as the website's `AI_ENGINE_SECRET` (not the site engine's) |
| `ANTHROPIC_API_KEY` | Haiku answers the buyer questions off Shopify; empty leaves them `unknown`. Also Claude's shopper answer when `VISIBILITY_ASSISTANTS` names `claude` |
| `DATAFORSEO_LOGIN`, `DATAFORSEO_PASSWORD` | Both set turns on AI visibility (app.dataforseo.com → API Access); either empty leaves it out of every report |
| `VISIBILITY_ASSISTANTS` | Optional: who gets the shopper question, comma-separated `chatgpt,perplexity,gemini,claude`; empty is the default (see AI visibility) |
| `PUBLIC_URL` | The engine's own URL, for the user agent's `/bot` link |
| `UCP_AGENT_PROFILE` | Not set: the engine uses Shopify's draft test profile (see open items) |
| `REPORT_BRAND` | Not set: no wordmark |

Website (Vercel project `navegaidweb`, Production): `AI_ENGINE_URL` (the engine's base URL; the admin calls
`/v1/scan`), `AI_ENGINE_SECRET`, `AI_SHEET_URL`, `AI_SHEET_SECRET`, `SALESHANDY_API_KEY` (shared with the site
builder), `SALESHANDY_AI_STEP_ID`, `SALESHANDY_AI_STEP_ID_DE`, `NEXT_PUBLIC_SITE_URL` for the report links, and the
optional `AI_SCAN_BATCH_SIZE`, `AI_DAILY_SEND_LIMIT`, `AI_NO_EMAIL_COUNTRIES`, `AI_GOOGLE_CLIENT_ID`,
`AI_GOOGLE_CLIENT_SECRET`, `AI_GOOGLE_REFRESH_TOKEN` and `AI_BOOKING_CALENDAR_ID`. `docs/outreach.md` has what each
does and the setup steps.

## Security

- **Signed calls only**, 16 KB body cap, 5-minute window, timing-safe compare.
- **SSRF**: every URL and redirect goes through `validateTarget` and a DNS check that blocks private, loopback and
  link-local/metadata addresses; the connection is pinned to the resolved public address (no rebinding). HTTPS only,
  same store only.
- **Store content is untrusted**: Haiku sees it only as tagged data and never decides a verdict; every store string is
  escaped on the report; the report runs sandboxed on this site with a deny-by-default CSP.
- **Data kept to a minimum**: the engine gets the store URL, country, brand and a niche word, never a person's name or
  an email address from the sheet. It returns an address only when the store's own pages show it. DataForSEO gets the
  store's domain, name, product word and market; the assistants get only the shopper question and the market; Anthropic also gets
  the policy pages' text for the buyer questions off Shopify.
- **Polite scanning**: a named user agent with a page about it, robots.txt obeyed, one page every 4 s, a 429 is
  reported instead of retried. The engine never adds to cart, checks out or submits forms.
- **Vercel**: private repo, a `public/` folder so the source isn't served as static files (the site-engine lesson),
  production only from `main`.

## Fits Hobby (and Spark)

- A scan takes about 30–60 s, at most 150 s, inside one 300 s function on both sides.
- No cron, no queue, no storage on the engine. On this site a report is one Firestore doc of roughly 100–150 KB (the
  inlined Inter font alone is ~65 KB), so 1,000 reports are about 0.15 GB of Spark's 1 GiB, one write each.
- Paid calls: Haiku for the buyer questions off Shopify (about $0.0005 a store, $0.004 at most) and, with the
  DataForSEO keys set, AI visibility (about $0.10 a store on main, about $0.033 with engine #14). Nothing else.
- Vercel's Hobby terms say non-commercial use. The owner accepted this as the scope, the same as for this site and the
  site engine.

## Risks the owner should weigh

Found in the 30 Nov research; none of them blocks a small test batch, all of them matter at volume.

- **Vercel fair use**: the fair-use guidelines list "Scrapers" under "Never fair use", and a breach can pause the
  deployment. The Terms of Service (Hobby section, updated 19 Oct 2026) still limit Hobby to personal or
  non-commercial use, though the Hobby docs page no longer says so. A paused account pauses this site too.
  (vercel.com/docs/limits/fair-use-guidelines, vercel.com/legal/terms)
- **Shopify Catalog terms**: they cover the storefront agent endpoint too: shopper experiences only, "No bulk
  harvesting… systematic or automated data collection", product data cached at most 24 h, price and availability
  10 min. The engine reads at most 3 searches and 3 questions per store and keeps no catalog, but the purpose is an
  audit, not a shopper. (shopify.dev/docs/agents/catalog)
- **Shopify bot limits**: since 7 May 2026 unsigned bots get the strictest storefront rate limits. Signing with Web Bot
  Auth alone doesn't make a third-party crawler verified: Shopify staff say it has to be registered too, with no
  promised timeline (one crawler approved in 2 days, another without an answer after 11).
  (shopify.dev/changelog/posts/bots-and-agents-should-identify-themselves-via-web-bot-auth, community.shopify.dev/t/38215)

## Research (checked 30 Nov)

Checked with Context7 (Vercel, Hono, Next.js, WooCommerce, Firebase, Lighthouse, Cloudflare's web-bot-auth) and
TinyFish search and page reads, against the vendors' own pages. Pages without a date are marked "no date".

### Shopify's agent layer

- **Agent endpoint**: `https://<store>/api/ucp/mcp` (changelog 22 Apr 2026). Tools: `search_catalog` (query,
  context, default 10 results, max 250), `lookup_catalog` (up to 10 ids), `get_product`, plus location tools for stores
  with a shop. Shopify's generated robots.txt names the endpoint; a store with its own `robots.txt.liquid` loses those
  lines, and `/.well-known/ucp` can point the endpoint at the myshopify domain. The engine falls back to the store's
  own `/api/ucp/mcp` in both cases. (shopify.dev/docs/agents/catalog/storefront-catalog)
- **Product media** is a list (first item featured) and since 15 Sep 2026 can hold video and 3D models. "One image per
  product" was what the endpoint returned in our 26 Nov runs, not a documented rule, so an image-count check could come
  back by counting `type: image`.
- **`ask_business`**: single-turn answers about return policy, shipping options, warranties and services from the
  store's knowledge base and policies; it can't place orders, change carts or start returns. Cancelling isn't named,
  which fits SEJ's 2 of 88. The old `search_shop_policies_and_faqs` tool stops on 15 Jan 2027 (changelog 11 Nov 2026).
  The answer is plain text in `structuredContent.answer.plain`. "A valid request can return an answer that explains
  why Ask can't help": when Ask itself fails, `structuredContent.messages` carries `ask_unavailable` next to an
  "unavailable" answer, which says nothing about the store. (shopify.dev/docs/agents/ask)
- **Agent profile**: any public HTTPS URL with `{ ucp: { version, services, capabilities, payment_handlers } }`
  (`services` and `payment_handlers` required, even empty). For our calls: the `dev.ucp.shopping` service with
  `catalog.search`, `catalog.lookup`, `dev.shopify.catalog`, and the `dev.ucp.common` service with
  `dev.ucp.common.ask`. Shopify also publishes `/ucp/agent-profiles/examples/draft/ask.json`, the one its Ask docs
  use, and says: "For testing, use Shopify's example Ask profile. Host your own profile." Ask is in the UCP 2026-08-25
  spec now; Shopify's dated fixtures don't declare it yet. The endpoint has its own tiers (anonymous, signed, token)
  and answers 429 with Retry-After, which should be read per response. (shopify.dev/docs/agents/profiles,
  ucp.dev/2026-08-25/specification/common/ask)
- **Default layer on every store**: `/agents.md`, `/llms.txt` and `/llms-full.txt` serve the same text (changelog
  28 May 2026) and list Privacy, Terms of service and Refund policy plus a Web Bot Auth note for agents;
  `/.well-known/ucp` (version 2026-08-25 since 4 Sep 2026); a WebMCP adapter on Liquid storefronts since 5 Aug; agentic
  checkout on by default where the country allows it. SEJ's 74 test checkouts all came back `requires_escalation`: an
  agent builds the cart, a person approves the purchase.
- **Where products go**: ChatGPT, Copilot and Meta get them through Shopify Catalog. **Gemini and Google AI Mode
  don't**: they use the Google & YouTube channel or Merchant Center. (help.shopify.com/en/manual/online-sales-channels/agentic-storefronts/products)
- **Excluded from Shopify Catalog**: 17 categories, at Shopify's discretion: alcohol; tobacco and vaping; drugs and
  smoking accessories (CBD included); prescription and medical; weapons; recreational and imitation weapons; explosives;
  science, lab and hazardous materials; adult content; sexual health; money-related products; prop money; product
  add-ons (warranties, insurance, subscriptions); finance and insurance; event tickets; live animals; Uncategorized.
  "Uncategorized" is Shopify's own classification from the product info, which "can differ" from the category set in
  admin. `catalog.excluded` flags only CBD, sexual wellness and nicotine. (help.shopify.com/en/manual/shopify-catalog/requirements)
- **Listing quality** signals: description word count, image count, reviews verified by trusted sources, variants and
  options (in stock; names with hard acronyms or numbers count against), shop policies. Every AI channel requires Terms
  of service, Privacy and Return/refund policies. Legal disclosures belong in the first 6,000 characters of a
  description. (help.shopify.com/en/manual/online-sales-channels/agentic-storefronts/agentic-home)

### Studies the report cites

- **Search Engine Journal, 122 Shopify stores** (14 Oct 2026, confirmed): 51 of 122 block `/policies/` (the old
  `robots.txt.liquid` cause comes from Shopify's docs, SEJ didn't check it per store); 65% of *stores that use
  dropdowns* have an unlabelled one; 19 of 68 have no add-to-cart in the server HTML; 7% of product pages give
  `merchantReturnDays`. Store AI answers: return window usable 70 of 88; shipping cost and arrival 0 of 88 (1 returned
  anything); cancelling 2 of 88 (8 returned anything). UCP checkouts gave no arrival estimate on any of 74 stores.
  (searchenginejournal.com/your-store-is-agent-ready-by-default-we-tested-122-shopify-stores/591767/)
- **Loop2Tech, 162 Shopify brands** (25 Oct 2026, confirmed): none block AI search crawlers (six tested), 2 block
  training crawlers; 94% (153) serve llms.txt and 83% of all 162 serve Shopify's generated file. GTIN 40%, rating 24%,
  return policy 14%, shipping 12% are shares of the 156 stores whose product pages were read.
  (loop2tech.com/blog/shopify-ai-shopping-agent-readiness)
- **Ahrefs llms.txt study** (15 Jun 2026, May logs; corrected): 137,210 domains, 28% (~38K) with a valid llms.txt, 97%
  of those files got zero requests in May; AI search bots made 1.1% of the requests that did happen. It didn't measure
  citations, so any copy should say "almost never requested", not "no effect on citations". The report doesn't mention
  llms.txt today. (ahrefs.com/blog/llmstxt-study)

### AI crawlers (vendors' own pages)

- **Search / answers**: OAI-SearchBot; Claude-SearchBot; PerplexityBot (not used for training); Googlebot (Search,
  AI Overviews and AI Mode); Storebot-Google (Shopping); Applebot (Spotlight, Siri, Safari; may also train and feed AI
  answers, opt out of answers with `nosnippet`; when robots.txt names Googlebot but not Applebot, Applebot follows the
  Googlebot group); Bingbot (Search and Copilot, no AI-specific agent); meta-webindexer;
  Amzn-SearchBot (no training); DuckAssistBot (no training); MistralAI-Index.
- **Training**: GPTBot; ClaudeBot; meta-externalagent (training and indexing); Amazonbot; MistralAI-Training. Control
  tokens that send no requests: Google-Extended (training and grounding in Gemini apps, not AI Overviews or AI Mode,
  which have their own Search Console control since 30 Oct 2026) and Applebot-Extended.
- **User-triggered**: ChatGPT-User, Perplexity-User, Google-Agent, meta-externalfetcher and Amzn-User may ignore
  robots.txt; Claude-User respects it; also MistralAI-User. New: OAI-AdsBot (checks ad landing pages).
- **New signals**: the IETF aipref token `User-Agent: __usage_ai-training` in robots.txt (Anthropic honours it since
  30 Oct 2026, Microsoft from 1 Feb 2027, Google plans 2027 as a Google-Extended block), and Bing's page-level meta tag
  `ai-grounding:disallow` / `ai-grounding:disallowextended`, which robots.txt can't express.
- Docs: developers.openai.com/api/docs/bots, support.claude.com/en/articles/8896518, docs.perplexity.ai/docs/resources/perplexity-crawlers,
  developers.google.com/crawling/docs/google-extended, support.apple.com/en-us/119829,
  developers.facebook.com/docs/sharing/webmasters/web-crawlers, developer.amazon.com/docs/amazonbot/amazonbot,
  duckduckgo.com/duckduckgo-help-pages/results/duckassistbot, docs.mistral.ai/robots,
  blogs.bing.com/webmaster/2026/10/Your-content-your-choice-clearer-preferences-for-training-and-grounding

### Standards and structured data

- **RFC 9309**: a 4xx robots.txt means the crawler "MAY access any resources"; unreachable through server or network
  errors means "MUST assume complete disallow"; more than 5 redirects counts as unavailable; don't cache over 24 h.
  The engine follows the 4xx rule but scans on after a 5xx (see open items). (rfc-editor.org/rfc/rfc9309.html)
- **Web Bot Auth**: IETF draft `draft-ietf-webbotauth-httpsig-protocol` (-01, 29 Oct 2026, Standards Track, expires
  2 May 2027). RFC 9421 signatures covering `@authority` or `@target-uri`, with `created`, `expires`, `keyid` (JWK
  SHA-256 thumbprint) and `tag="web-bot-auth"`; headers `Signature`, `Signature-Input`, `Signature-Agent`; keys as a
  JWKS at `/.well-known/http-message-signatures-directory`. Verified by Cloudflare (signed agents count as verified bots
  since 1 Jul 2026), Shopify, Akamai and Vercel Bot Protection.
- **Google product structured data**: product snippets need `name` plus `review`, `aggregateRating` or `offers` (a
  price once there is an Offer; availability recommended). Merchant listings need `name`, `image` and an `Offer` with
  a price above 0 and `priceCurrency`; `hasMerchantReturnPolicy` and `shippingDetails` are recommended.
  `OfferShippingDetails` needs `deliveryTime`, `shippingDestination.addressCountry` and `shippingRate`.
  `MerchantReturnPolicy` needs `applicableCountry` and `returnPolicyCategory` (plus `merchantReturnDays` for a finite
  window). `hasShippingService` is a `ShippingService` under `Organization` on one policy page, with
  `shippingConditions`. Merchant Center settings beat product markup, which beats organization markup. GTIN:
  `gtin`, `gtin8`, `gtin12`, `gtin13`, `gtin14`, digits only, recommended. (developers.google.com/search/docs/appearance/structured-data/merchant-listing)
- **PageSpeed Insights**: `category=AGENTIC_BROWSING` is live in the v5 API (discovery revision 20261124, Lighthouse
  13.3) with audits `agent-accessibility-tree`, `webmcp-form-coverage`, `webmcp-registered-tools`,
  `webmcp-schema-validity`, `cumulative-layout-shift`, `llms-txt`, `ard-schema`, scored as a pass fraction. The
  reference page still lists four categories. A keyless call hit the daily quota, so it needs the engine's own key.

### Platform

- **Hono on Vercel**: any file importing `hono` at `app`, `index` or `server` (root or `src/`) becomes a function on
  Fluid compute; static files go in `public/`. Our esbuild bundle in `dist` relies on a July 2026 builder fix that
  looks for the entry in `outputDirectory`; an open issue (vercel/vercel#17651) reports module resolution failing for
  that pattern in workspace sub-folders. The engine is a single package and `/health` answers, so the bundle loads.
  (vercel.com/docs/frameworks/backend/hono)
- **Vercel Hobby**: 300 s max duration (default and cap), 1M invocations, 4 h Active CPU, 360 GB-hrs Provisioned
  Memory, 100 GB Fast Data Transfer, 10 GB Fast Origin Transfer a month; 3 WAF custom rules; cron once a day (±59 min,
  now labelled legacy); 4.5 MB request and response bodies (a report is far below); 2 GB / 1 vCPU functions in `iad1`;
  runtime logs kept 1 h; a Hobby project can't use a repo owned by a GitHub organization. (vercel.com/docs/plans/hobby,
  vercel.com/docs/limits)
- **Next.js `after()`**: runs within the route's `maxDuration` (on Vercel through `waitUntil`, same timeout as the
  function), so Scan next's parallel scans share one 300 s budget. Each stops by 240 s, so 3 at once fit.
- **WooCommerce Store API**: "an unauthenticated API"; `search` and `orderby=popularity` valid, `per_page` default 10,
  max 100; published products only; images carry `alt`, often empty. (developer.woocommerce.com/docs/apis/store-api)
- **Firestore**: 1 MiB per document; Spark gives 50K reads, 20K writes and 20K deletes a day, 1 GiB stored, 10 GiB
  egress a month. (firebase.google.com/docs/firestore/quotas)
- **Claude Haiku 5.5** (`claude-haiku-5-5`): $0.10 in / $0.50 out per MTok for prompts up to 100K tokens, $0.50 /
  $2.50 above; thinking can be disabled at effort `high` or below (the engine uses `low`).

## Changed from the 26 Nov plan

| Plan (26 Nov) | Built (27–30 Nov) |
|---|---|
| Engine stores reports in its own Firestore, serves `GET /r/:token` | Engine is stateless; this site stores reports in `ai_readiness_reports` and serves `/ai-report/<token>` |
| `POST /v1/takedown`, daily cleanup cron on the engine | Take down is an admin action; links answer 410 after 90 days |
| `{ id, store_url, lang }` → `{ id, report_url, lines, status, reason }` | `{ id, url, country, lang?, brand, hint }` → report HTML + CSP, lines, status, reason, contact address, `checks_passed`, `score` |
| No AI visibility | Google's AI Overviews and one shopper question to AI assistants through DataForSEO, shown as notes, never scored (2 Dec, engine #10) |
| No Claude, no Anthropic key | Haiku 5.5 answers the buyer questions for non-Shopify stores (`ANTHROPIC_API_KEY` on the engine) |
| Shopify rows only | Any store: Shopify, WooCommerce (Store API), Shopware, Magento and others (product pages) |
| `FIREBASE_SERVICE_ACCOUNT`, `PAGESPEED_API_KEY` on the engine | Neither; PageSpeed not built |
| `report.hellomonitorly.com` | Reports on `www.navegaid.com/ai-report/<token>` |
| Limits 512 KB per page, 4 MB / ~15 requests per scan, 10 s per request | 768 KB per page (2.5 MB product pages), 6 MB per scan, 15 s per request, 150 s budget |
| Caller: the shared outreach workflow | Caller: Outreach → AI readiness in this admin, plus `npm run scan:sheet` |

## Open items

Found in the 30 Nov code review, each with a test that fails without it; merged 30 Nov (engine #6 and #7, admin #32):

- **Store AI outages read as fails**: an `ask_business` answer that carries a UCP error (`ask_unavailable`) was graded
  as the store's answer, quoted in the report and used in the email. It now stays `unknown`. (engine #6)
- **robots.txt 5xx, 429, 430**: the scan went on reading pages. RFC 9309 says a server error means complete disallow,
  so these now skip the store ("retry later") before any page is read. (engine #6)
- **Applebot fallback**: `ai.search` tested Applebot against the `*` group only; it now uses the Googlebot group when
  robots.txt names Googlebot but not Applebot, as Apple documents. (engine #6)
- **Product or policy link on another host**: robots-parser answers `undefined` (read as "not blocked") for a host
  other than the robots.txt's (www vs bare domain); rules are now tested on the scanned origin's path. (engine #6)
- **Two scores**: the email's AI Score was `checks_passed` as a plain share ("8/12" → 67) while the report's score is
  weighted by impact (62 for a Shopify store failing the returns and shipping answers, category and GTIN). The engine
  now returns `score` (engine #7) and the admin uses it for `{{AI Score}}`, with the old share for older scans (#32).

Still open, each its own change in the engine repo:

- **Agent profile**: `UCP_AGENT_PROFILE` isn't set, so the engine identifies with Shopify's draft test profile, which
  Shopify says is for testing. Host our own profile with the capabilities listed under Research.
- **Bot access at volume**: no Web Bot Auth signatures (key directory at
  `/.well-known/http-message-signatures-directory`) and no Shopify crawler registration yet.
- **Bot lists**: add DuckAssistBot and MistralAI-Index (search), MistralAI-Training (training), and the user-triggered
  Google-Agent, meta-externalfetcher, Amzn-User and MistralAI-User; read `__usage_ai-training` as a training opt-out.
- **Excluded categories**: `catalog.excluded` flags 3 of Shopify's 17 (alcohol is left out on purpose because "wine
  red" and "rum raisin" would match). Weapons, prescription/medical, tobacco beyond nicotine words and the others
  aren't flagged.
- **WAF rate limit** on `/v1/*` is planned, not confirmed in the Vercel project.
- **Free extra check**: PageSpeed Insights' `AGENTIC_BROWSING` category (WebMCP forms and tools, accessibility tree),
  with the engine's own API key.
- **Report brand** (`REPORT_BRAND`) and **report domain** (`report.hellomonitorly.com` needs the domain) are the
  owner's call.
- Later: mobile speed via the PageSpeed API, report opens on the lead page, check names aligned with Monitorly's AI
  checks, the designer's report layout (only the page template changes).

## The spreadsheet

Input: `NAVEGaid_Prospects_DACH_UK_US.xlsx`, sheet *Prospects* (research of 31 Oct), shared through its own Apps
Script web app (`AI_SHEET_URL`).

- Rows: ~666 Shopify (US 296, UK 137, DE 137, AT 56, CH 40), ~513 WooCommerce, ~40 other. The engine reads all of
  them; the admin scans in sheet order, so sort the sheet first (wellness first, then Winnability).
- Wellness: 126 of the 666 Shopify rows are health, wellness, supplement, skincare or beauty stores; 8 score
  Winnability ≥ 8. Read "Notes / check before sending" before a row goes out.
- Columns read: the store address, `Country`, `Brand` or `Name`, `Niche`, `Email` or `Contact email`. Written back:
  `Lead ID`, `Status`, `Report link`, `Skip reason`, `AI score`, `Top issue`, `Email draft` (missing columns are
  added at the end).
- The sheet's Weakness 1–3 (speed, title/meta, alt text, missing Product schema) stay the SEO angle. The engine adds
  the AI angle.

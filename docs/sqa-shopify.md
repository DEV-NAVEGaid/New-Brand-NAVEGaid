# SQA — Shopify QA Scanner backend

Source of truth: `SQA_PRD_v1.pdf` (13 September 2026). This implementation uses the existing Firestore infrastructure, including its private file storage. The shared audit core has no Shopify, database or UI dependencies. The embedded merchant UI lives at `/en/apps/shopify-qa-scanner/app` (App Bridge session tokens, no site chrome, `frame-ancestors` limited to the requesting shop and admin.shopify.com). `/[locale]/apps/shopify-qa-scanner` is the public domain audit.

## Installation and deployment

Configure a Shopify app with embedded mode, application URL `https://YOUR_ORIGIN/en/apps/shopify-qa-scanner/app`, and redirect URL `https://YOUR_ORIGIN/api/sqa/shopify/callback`. Request only `read_products,read_themes`; no customer/order access or theme write permissions are required. The Admin API version is pinned to `2026-10`.

Register the following app-specific webhook subscriptions with Shopify, all delivered to `https://YOUR_ORIGIN/api/sqa/shopify/webhooks`: `app/uninstalled`, `app_subscriptions/update`, `customers/data_request`, `customers/redact`, `shop/redact`. The last three are mandatory privacy topics and belong in the app's compliance subscription configuration. These subscriptions must be deployed in Shopify before exposing merchant installation. Example configuration to merge into the registered Shopify app's TOML:

```toml
application_url = "https://YOUR_ORIGIN/en/apps/shopify-qa-scanner/app"
embedded = true

[auth]
redirect_urls = ["https://YOUR_ORIGIN/api/sqa/shopify/callback"]

[webhooks]
api_version = "2026-10"

[[webhooks.subscriptions]]
topics = ["app/uninstalled", "app_subscriptions/update"]
uri = "/api/sqa/shopify/webhooks"

[[webhooks.subscriptions]]
compliance_topics = ["customers/data_request", "customers/redact", "shop/redact"]
uri = "/api/sqa/shopify/webhooks"

[access_scopes]
scopes = "read_products,read_themes"
```

Required server environment:

| Variable | Meaning |
|---|---|
| `SQA_SHOPIFY_API_KEY` | Registered Shopify application client ID |
| `SQA_SHOPIFY_API_SECRET` | Shopify application secret; JWT, callback and raw webhook HMAC verification |
| `SQA_SHOPIFY_APP_URL` | HTTPS origin only, with no path/query/credentials |
| `SQA_ENCRYPTION_KEY` | 32-byte AES key encoded as 64 hexadecimal characters |
| Existing Firebase Admin credentials | Durable tenant/jobs/history/quotas/leases; private JSON evidence and screenshots in Firestore file storage |
| `STORE_AUDIT_BROWSER_ENABLED=1` | Browser execution (local/CLI only; not available in Vercel functions) |
| `PLAYWRIGHT_BROWSERS_PATH` | Optional Chromium installation location |

Scans run on Vercel as resumable background slices (see `docs/sqa-backend.md`, "Vercel setup"): creation responds `202` and runs the first slice with `after()`; yielded slices continue through `/api/sqa/continue`; polling `GET /api/sqa/shopify/scans/ID` and the daily cron resume slices whose invocation died. Uninstall erasure runs in the cron through `recoverShopifyPurges`. `CRON_SECRET` is required. On Vercel, theme previews, storefront passwords and Tier 2 visual scans are rejected before quota is consumed because browser capture is unavailable there.

Optional configuration:

| Variable | Meaning |
|---|---|
| `PAGESPEED_API_KEY` | PSI fallback when local browser execution is disabled; missing rendered evidence stays unknown |
| `ANTHROPIC_API_KEY`, `STORE_AUDIT_AI_MODEL` | Optional AI review (Claude; default model `claude-haiku-5-5`) |
| `SQA_SHOPIFY_CATALOGUE_LIMIT` | Per-resource enumeration cap, default 10,000, bounded 100–50,000 |
| `SQA_PLACEHOLDER_STRINGS` | JSON literal-string array extending built-in placeholder patterns |
| `SQA_DISALLOWED_WORDS` | JSON literal-string array of merchant/agency-defined content rules |
| `SQA_CONTENT_ALLOWLIST` | JSON literal-string array of explicitly allowed words |
| `SQA_STARTER_PRICE_USD`, `SQA_PROFESSIONAL_PRICE_USD` | Deployment-selected subscription prices; PRD prices are proposals and are not hard-coded |
| `SQA_STARTER_VISUAL_LIMIT`, `SQA_PROFESSIONAL_VISUAL_LIMIT` | Positive integer paid visual quotas per billing period |
| `SQA_SHOPIFY_BILLING_TEST=true` | Shopify test subscriptions; leave false/unset in production |

Deploy `firestore.indexes.json`. Enable Firestore TTL for `sqa_oauth_states.expiresAt` and `sqa_webhook_events.expiresAt`. These collections contain state hashes and event hashes, not raw authorization codes or webhook customer payloads.

## API contract

Every authenticated route requires `Authorization: Bearer <fresh Shopify session JWT>`. The verified token establishes the shop; request bodies cannot select another tenant. API responses use `Cache-Control: no-store`.

| Route | Method | Contract |
|---|---|---|
| `/api/sqa/shopify/install?shop=STORE.myshopify.com&hmac=…&timestamp=…` | GET | Shopify-signed launch only (HMAC + ten-minute timestamp, checked before any write), then signed-state OAuth initiation and secure HTTP-only state cookie |
| `/api/sqa/shopify/callback` | GET | HMAC, ten-minute timestamp and one-time cookie-bound state verification, then offline token exchange |
| `/api/sqa/shopify/session` | POST | Verified embedded session JWT exchange for an offline token; repeat exchange preserves usage and active jobs. Returns `{ shop, name, domain }` for the app header |
| `/api/sqa/shopify/themes` | GET | Read-only themes from authenticated shop |
| `/api/sqa/shopify/billing` | GET/POST | Refresh entitlement / create configured `starter` or `professional` subscription; Shopify returns approval URL |
| `/api/sqa/shopify/scans` | POST | Body `{ "tier": "deterministic", "pageLimit": 500 }` or `{ "tier": "visual", "themeId": "gid://shopify/OnlineStoreTheme/123", "previewPassword": "..." }`. `pageLimit` is the crawl ceiling (PRD G-3): one of 100, 250, 500, 1000, or omitted/null for the full catalogue. Returns `202 { id, status }` |
| `/api/sqa/shopify/scans` | GET | Most recent 50 scans of current installation; progress plus each completed scan's `digest` (`score`, `open`, `fresh`, `resolved`, `pages`) for scan comparison; no secrets/blob paths |
| `/api/sqa/shopify/scans/ID` | GET | Progress, completed report and scan history; each history entry carries its finding document `id` and live dismissal state. Unavailable report returns no invented result |
| `/api/sqa/shopify/scans/ID/screenshot?index=0` | GET | Authenticated private screenshot from that completed report only |
| `/api/sqa/shopify/findings?after=CURSOR` | GET | Up to 100 persisted findings; `nextCursor` for subsequent pages |
| `/api/sqa/shopify/findings` | PATCH | `{ "id": "finding document ID", "dismissed": true, "reason": "optional, at most 500 characters" }`; false restores the finding |
| `/api/sqa/shopify/webhooks` | POST | Raw-body HMAC verification; idempotent uninstall, billing and privacy handling. An `app/uninstalled` triggered before the current token exchange (late or retried delivery) is ignored, so it can't wipe a reinstall |

The free plan permits ten deterministic scans per UTC calendar month. Active paid subscriptions permit unlimited deterministic scans, with explicitly configured visual quotas tied to the verified Shopify billing period. At most one active scan per tenant is admitted transactionally. Paid approval is checked with the Admin API before admission and again before optional visual execution. Missing browser/AI configuration rejects visual admission before charging quota.

## Evidence, coverage and recovery

Jobs persist catalogue and theme pagination, request/probe/render checkpoints, results and finding history. A slice holds a time-limited lease; installation and lease ownership are verified on every durable pointer update. A reclaimed slice cannot overwrite its successor. Ordinary slice yields preserve quota and do not spend the three-error retry budget. Terminal infrastructure failures return reserved quota once.

Catalogue inventory uses Admin API pagination; unpublished products without public URLs are excluded and counted. Collection URLs are fetched to establish actual reachability. An enumeration limit is explicitly recorded as truncated inventory and withholds the full-store score. Public crawl and robots/SSRF/redirect rules still apply to authenticated stores. Selecting a theme or providing a password requires browser capture; fetched HTML and rendered evidence share the authenticated preview context. The scanner never edits theme files or adds to carts/enters checkout.

Deterministic reports include every selected check, including pass/unknown outcomes and counts with units. API severity values are `critical`, `major`, `minor`, `info`: display the PRD labels Critical, Major, Warning and Informational. AI observations carry the separate Human Review / “Possible issues, review these” label and never alter the deterministic score or gate. Vision execution failures preserve the completed deterministic report, set `aiStatus=failed`, and return the visual quota unit only.

Finding identity comes from the core's stable keys and is scoped to installation and selected theme. History records first/last seen, new/recurring/resolved state and dismissal metadata. A missing issue resolves only when its matching check/rule/configuration completed, all prior locations were inspected, and there is no unresolved/skipped/truncated coverage. Unknown evidence never resolves a finding. Concurrent dismissal edits survive reconciliation.

Offline tokens and preview passwords use AES-256-GCM with the shop as authenticated associated data; tokens cannot decrypt under another tenant. Preview secrets are erased on terminal jobs. Artifacts include the installation generation in their private path. Uninstallation revokes tokens immediately and queues durable erasure after active leases expire. Erasure deletes only that installation's artifacts/scans/findings/billing records, so a reinstall is not destroyed by delayed cleanup. No customer/order data is collected; customer privacy requests are acknowledged without retaining their payloads.

Scheduling and human-review fulfillment are outside the initial PRD implementation. The embedded UI covers plan/usage, scan start, progress, the full check table, findings with fix steps, new/recurring/resolved state, dismissals and print-to-PDF export; it does not yet show Tier 2 screenshots inline (FR-17). The backend does not publish unconfigured commercial promises. Before production, validate OAuth, subscription approval/cancellation and signed Shopify webhook deliveries using a registered development shop and deployed service credentials.

Primary API references: [theme and files](https://shopify.dev/docs/api/admin-graphql/latest/queries/theme), [theme file connection](https://shopify.dev/docs/api/admin-graphql/latest/connections/OnlineStoreThemeFileConnection), [app-specific webhooks](https://shopify.dev/docs/apps/build/webhooks/get-started), [privacy subscriptions](https://shopify.dev/docs/apps/build/compliance/privacy-law-compliance).

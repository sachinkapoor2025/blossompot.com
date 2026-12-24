# HR E-Commerce Platform — Architecture

## Goals

- Full-featured e-commerce (catalog, cart, checkout, orders, admin)
- Dual payment gateways: **Stripe** (USA) and **Razorpay** (India), region-configurable
- Customer capture at every touchpoint (partial name/email saved for outreach)
- **SEO-first** storefront (SSR, metadata, sitemap, structured data)
- **AI-driven development**: developers use Cursor prompts; no manual redeploy for code edits
- **Multi-developer**: Git + branch workflow; Cursor rules keep changes consistent
- **AWS serverless**, near-zero idle cost, auto-scales under load

## Why This Stack

| Layer | Choice | Idle cost | Rationale |
|-------|--------|-----------|-----------|
| Frontend | Next.js 15 (App Router) | ~$0 on Amplify/OpenNext | SSR/SSG for SEO; deploy from GitHub without Docker |
| API | API Gateway + Lambda | $0 | Pay per request |
| Database | DynamoDB on-demand | ~$0 | No provisioned capacity; no RDS always-on cost |
| Auth | Cognito User Pool | Free tier | Login/logout, JWT, admin roles |
| Files | S3 + CloudFront | Pennies | Product images, bulk CSV uploads |
| Payments | Stripe + Razorpay | $0 until transaction | Config-driven per region |
| IaC | AWS SAM | $0 | Simpler than raw CloudFormation for serverless |
| CI/CD | GitHub Actions | Free tier | Push → deploy infra + app |

**No Docker for app code** — GitHub Actions builds and deploys directly. Cursor edits code → push → auto deploy. Docker only if you later need custom runtimes (not required now).

## Repository Layout

```
hr-ecom/
├── AGENTS.md                 # Instructions for Cursor AI
├── apps/
│   ├── web/                  # Next.js storefront + admin
│   └── api/                  # Lambda handlers (TypeScript)
├── packages/
│   └── shared/               # Types, constants, validation (Zod)
├── infrastructure/
│   ├── template.yaml         # SAM: DynamoDB, Cognito, Lambda, S3, API GW
│   └── samconfig.toml
├── .cursor/rules/            # Persistent AI coding rules
├── .github/workflows/        # deploy.yml
└── docs/
```

## DynamoDB Multi-Table Design

Per-domain tables (`PAY_PER_REQUEST`), named `blossompot-<domain>-{env}` and wired into
the Lambda via env vars (`PRODUCTS_TABLE`, `ORDERS_TABLE`, `CARTS_TABLE`,
`CUSTOMERS_TABLE`, `EVENTS_TABLE`, `CONFIG_TABLE`).

| Table | PK | SK | Notes / GSIs |
|-------|----|----|--------------|
| products | `PRODUCT#<slug>` / `CATEGORY#<slug>` | `META` | GSI1 `CATEGORY#<slug>` → products |
| orders | `ORDER#<orderId>` | `META` | GSI1 byCustomer (`USER#<key>`), GSI2 byDate (`ENTITY#ORDER`), GSI3 byStatus (`STATUS#<status>`) |
| carts | `CART#<userKey>` | `META` | GSI1 byUpdatedAt (`ENTITY#CART`) + `itemCount`; TTL `expiresAt` |
| customers | `SESSION#<sessionId>` | `PROFILE` / `LEAD#<ts>` | GSI1 lead feed (`ENTITY#LEAD`) |
| events | `SESSION#<sessionId>` | `<ts>#<eventId>` | GSI1 byTypeDay (`<type>#<yyyy-mm-dd>`); TTL `expiresAt` (90d). Rollups: PK `ROLLUP#<yyyy-mm-dd>`. Product sales: PK `PRODUCT_SALES#<yyyy-mm-dd>` / SK `META` or `PRODUCT#<slug>` |
| config | `CONFIG#PAYMENTS` | `META` | Stripe/Razorpay settings |
| config | `CONFIG#SHIPPING` | `META` | USPS rate-shopping, origin address, festival mode |
| config | `CONFIG#VENDOR_COMMISSIONS` | `META` | Marketplace commission rules (global / category / vendor) |
| config | `CONFIG#CATALOG_COUNTRIES` | `META` | Global target countries (`countries[]` of `{ countryCode, enabled }`). Missing row means USA only. Admin UI: `/admin/countries`. Not read by the storefront yet. |
| config | `CATALOGVENDOR#<slug>` | `META` | Catalog vendor `enabled` and `deliveryCountries`. Separate from global target countries and from `MVENDOR#`. |
| config | `VCOV#{vendorSlug}` | `SAREA#{areaId}` / `META` | Vendor delivery service areas (ALLOW/DENY by country, state, city, postal, prefix, radius) |
| config | `MVENDOR#<vendorId>` | `META` | Marketplace partner profile + status; lookups `MVENDOREMAIL#` / `MVENDORSLUG#`; sessions `MVENDORSESSION#`; ledger `MVENDORLEDGER#` |

**Marketplace multi-vendor model:** BlossomPot acquires the customer → customer pays BlossomPot → local vendor fulfills → BlossomPot keeps margin → vendor receives payout. Applications are never auto-published (`pending` → `under_review` → `approved`/`active` → `suspended`/`rejected`). Vendor products require admin approval (`draft` / `pending_approval` → `approved` → published). Public storefront keeps `vendorSlug`/`vendorCost` private; optional `fulfilledByName` shows “Fulfilled by / Local Partner”. ZIP coverage: `GET /marketplace/coverage?zip=`. UI: `/become-a-vendor`, `/vendor/*`, `/admin/marketplace-vendors`. Orange County machine API (`/vendors/orange-county/*`) remains separate.

**Sample marketplace catalog (dev/demo):** `npm run seed:sample-products` generates 1,000+ `isSampleProduct=true` SKUs with 4 Unsplash-licensed images each, SAMPLE VENDOR accounts, and `isSampleReview` reviews. Admin filters: All / Real / Sample; `DELETE /admin/products/sample` with confirm phrase removes all samples. Convert via `POST /admin/products/{slug}/convert-from-sample`. Validate: `npm run validate:sample-products`.

Order status lifecycle: `pending_payment → paid → (accepted/on_hold) → processing → shipped → in_transit → out_for_delivery → delivered → complete`
(plus `delivery_exception`, `cancelled` / `refunded`), with a `statusHistory[]` audit trail and tracking number.

**USPS tracking sync (single source of truth):** Order `status` plus carrier fields (`carrierTrackingStatus`, `carrierStatusDetail`, `trackingEvents[]`, `lastTrackingSyncAt`, `lastTrackingSyncError`, `lastTrackingNotificationStatus`, `deliveredAt`, `estimatedDeliveryAt`) live on the order item. Admin portal and customer My Orders / order detail both read this same record — there is no separate customer status cache. Cron `processUspsTrackingSync` (EventBridge every 15 minutes on `ReviewEmailsCronFunction`, task `trackingSync`) queries GSI3 for active poll statuses (`processing`/`shipped`/`in_transit`/`out_for_delivery`/`delivery_exception` with a tracking number), calls USPS Tracking API v3, maps via `@blossompot/shared` `mapCarrierTrackingPhase`, advances `status` only forward (never overwrites `cancelled`/`refunded`/`complete`), emails only on meaningful status change (`lastTrackingNotificationStatus` dedupe), and stops polling once status is `delivered`/`complete`. Admin manual refresh: `POST /admin/orders/{orderId}/tracking/sync`. Customer read: `GET /orders/{orderId}/tracking` (or full `GET /orders/{orderId}`).

**Orange County vendor tracking:** `POST /vendors/orange-county/tracking` accepts enum statuses (`in_transit`, `delivered`) **or** free-text USPS scan lines (e.g. `Arrived at USPS Regional Destination Facility`). Those strings are mapped with the same `mapCarrierTrackingPhase` layer and advance `order.status` for admin + customer together.

**Gift Baskets Overseas (dropship):** Dedicated wrapper API (`GboApiUrl`, planned custom domain `gbo.blossompot.com`) plus storefront `GET /gbo/*` and shop `/overseas`. After payment, GBO lines (`vendorSlug=gift-baskets-overseas`, SKU `gbo:US:123`) are posted to GBO `order/create`. Cron `trackingSync` also polls GBO `order/get`. Secrets: `GBO_API_TOKEN` (partner token from GBO support — not the portal password) and `GBO_INTERNAL_API_KEY` (`X-Gbo-Api-Key`). See `docs/VENDOR_GBO_API.md`.

Migration from the legacy single table: `npm run migrate:multitable` (copies orders +
leads/sessions; products re-seed via `import:blossompot`).

## Background jobs

| Job | Schedule | Purpose |
|-----|----------|---------|
| `ReviewEmailsCronFunction` | Every 15 minutes | Review emails + abandoned cart + pending-payment + **gifting occasion reminders** |
| `ReviewEmailsCronFunction` (`task: trackingSync`) | Every 15 minutes | **USPS tracking sync** (`processUspsTrackingSync`) plus **GBO** place-retry / status poll (`processGboTrackingSync`) |
| `ReviewEmailsCronFunction` (review path) | As due | Email customers 1 day after order is marked **Delivered** or **Complete**, linking to `/reviews` |

When admin (or Orange County vendor tracking) changes order status (accepted, processing, shipped, delivered, complete, cancelled, refunded, or paid), the API emails **both** the customer at `shippingAddress.email` and the ops inbox (`NOTIFY_EMAIL`: `order@blossompot.com`, `priya.yadav@mydgv.com`, `dgv@mydgv.com`) via **SMTP** (`notifyCustomerOrderStatusChange` in `apps/api/src/lib/email.ts` — same transactional path as paid confirmation). Admin copy includes customer contact, items, tracking, and an admin order link so the team need not open the portal for every update. **Marketing campaigns** (`/ses-email/*`, admin Email) send via **marketing SMTP** (default Mailercloud `smtp-prod.mailrcld.com:587`) configured under Admin → Email → Settings; Amazon SES API remains an optional legacy transport if `marketingTransport=ses`. Transactional `SMTP_*` env is separate and unchanged. Shipped emails include carrier/tracking when present. `pending_payment` → `cancelled` skips the customer/status pair (admin payment-failed alert only). Separately, **Delivered** or **Complete** also sets `reviewEmailDueAt` (delivery + 1 day); the cron sends one review-request email per order (`reviewEmailSentAt`).

**WhatsApp (optional, additive):** When Meta Cloud API (`WHATSAPP_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID`) and/or Twilio (`TWILIO_*`) env vars are set, the same customer notifications also send via WhatsApp (`apps/api/src/lib/whatsapp.ts` → `notifyCustomerWhatsApp`): welcome/admin/abandoned coupons, order paid + status updates, pending-payment reminders, review requests, contact ack, abandoned-cart recovery, **and gifting occasion reminders when the customer opted in**. Email remains primary — WhatsApp failures never block checkout or SMTP. Admin abandoned coupons still return a `wa.me` deep link when APIs are unset. For Meta out-of-session sends, set an approved `WHATSAPP_TEMPLATE_NAME` (freeform text only works inside the 24h customer-care window). Admin → Gifting Assistant can toggle `whatsappEnabled`; sends stay skipped if APIs are unset.

**Personal gifting assistant:** Storefront `/remember`, account dashboard (My People, Blossom Calendar, gift history, membership), `/forgot-occasion`, and `/gifting/choose/{token}`. Membership signup is a 5-step journey (plan → events → reminder channel → review → payment) at `/account?tab=membership`. Event eligibility is computed from membership start date + duration (`packages/shared` catalog: Valentine's, Chocolate Day, birthdays, anniversaries, festivals, etc.); 3/6-month plans only show occasions inside the window. Data lives on the customers table (`USER#` / `RECIPIENT#` / `OCCASION#` / `SUBSCRIPTION` / `GIFTHISTORY#` / `LOYALTY`) plus config-table plans, settings (`CONFIG#GIFTING`), reminder queues, and notification logs. Cron `processGiftingReminders` sends 10/7/3-day reminders (admin-configurable) and a choice window (default 2 hours). After no response the system **recommends** a scored gift; it does **not** auto-charge. APIs: `/gifting/*` and `/admin/gifting*`. Admin **Membership / Reminder Orders** (`/admin/membership-orders`) lists paid and pending memberships with selected events, dates, and WhatsApp/Email preferences — `GET /admin/gifting/subscriptions`. Event preview: `GET /gifting/membership/events`.

**Pending-payment reminders (SMTP):** While an order stays `pending_payment`, the shared 15‑minute cron (`scheduled.handler` → `processPendingPaymentReminders`) emails the customer **once per America/New_York calendar day** (first send ≥ 2 hours after checkout). Campaign ends after **2026-08-28** (last reminder day). Stops immediately when status leaves `pending_payment` (paid/cancelled). Tracked via `pendingPaymentReminderLastDateKey` / `pendingPaymentReminderCount`.

**Pending-payment unsubscribe:** Reminder emails include a link to `/unsubscribe/payment-reminders` (email prefilled). `POST /pending-payment-unsubscribe` stores the address in DynamoDB table `blossompot-pending-payment-unsub-{env}` (`PENDING_PAYMENT_UNSUB_TABLE`). The cron skips any order whose `shippingAddress.email` is on that list. This list is separate from SES marketing suppression.

## API Routes (Lambda)

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/products` | List/search products. Optional `country` + `postalCode` filters to vendors that can fulfill that location. Omit for full catalog (SEO). Homepage rows send `x-blossompot-home-row: 1` with a category and no search: the API reads only that primary partition and does not write bundled catalog rows. `x-blossompot-home-limit` stops that row after the same filters once enough cards remain. Category pages omit both headers and still merge every other partition. |
| GET | `/products/homepage-rows` | Four homepage sections in one request (`flowers`, `flower-bouquets`, `cakes`, `gift-hampers`). Same selection rules as four homepage `/products` calls. Each partition is queried once. |
| GET | `/combos` | Published combo records (`slug`, `name`, `productSlugs`). Does not store or return a combo price. |
| GET | `/products/{slug}` | Product detail. Optional `country` + `postalCode` adds `availability`. |
| GET/POST | `/location/check-serviceability` | Guest: country + postal → serviceable vendors |
| GET | `/admin/vendors/{vendorSlug}/service-areas` | Admin: list vendor coverage rules |
| POST | `/admin/vendors/{vendorSlug}/service-areas` | Admin: create coverage rule |
| PUT | `/admin/vendors/{vendorSlug}/service-areas/{areaId}` | Admin: update coverage rule |
| DELETE | `/admin/vendors/{vendorSlug}/service-areas/{areaId}` | Admin: delete coverage rule |
| POST | `/admin/vendors/{vendorSlug}/service-areas/import` | Admin: CSV row import |
| POST | `/admin/serviceability/test` | Admin: test one vendor + location |
| GET | `/admin/serviceability/summary` | Admin: coverage counts |
| GET | `/products/{slug}/reviews` | Published product reviews |
| POST | `/products/{slug}/reviews` | Admin: create/moderate a review |
| POST | `/products` | Admin: create product |
| PUT | `/products/{slug}` | Admin: update |
| DELETE | `/products/{slug}` | Admin: delete |
| POST | `/products/bulk` | Admin: CSV bulk upload |
| POST | `/admin/imports/fnp/preview` | Admin: read-only FNP USA workbook preview. Validates rows, the approved category map, optional unmatched-category mappings, FNP URL duplicates, and existing categories. Writes nothing. UI: `/admin/products/import`. |
| POST | `/admin/imports/fnp/commit` | Admin: commit at most 20 selected preview rows. Refuses production. Creates missing approved or explicitly mapped categories unpublished, copies each distinct FNP image to S3 once, and inserts unpublished products. Same FNP URL is a no-op. A slug owned by another product is not overwritten. |
| POST | `/admin/imports/fnp/retry` | Admin: retry up to 20 failed rows from one import batch. |
| GET | `/admin/imports/fnp` | Admin: recent FNP import batches. |
| GET | `/admin/imports/fnp/:batchId` | Admin: one FNP import batch and its row results. |
| GET | `/categories` | List categories |
| GET/PUT | `/homepage-catalog?country=` | Homepage-only derived record (gift count, category count, 13 tiles) in the config table for 45 seconds, keyed by country. Does not replace `/products` or `/gbo/gifts`. |
| GET/PUT | `/flower-guide-cards?country=` | Selected flower-guide cards for one country (USA up to 24, other guides up to 10) in the config table for 45 seconds. Does not replace `/products`, `/gbo/gifts`, or product detail. |
| POST | `/categories` | Admin: create |
| GET | `/cart` | Get cart. Optional `country` + `postalCode` flags lines that are no longer serviceable. |
| POST | `/cart/items` | Add to cart (optional `addons[]` as catalog ids or `{ id, quantity }` for BlossomPot products). Optional `deliveryCountry` + `deliveryPostal` rejects non-serviceable items. |
| PUT | `/cart/items/{lineId}` | Update quantity by cart line id |
| DELETE | `/cart/items/{lineId}` | Remove cart line |
| POST | `/checkout` | Create order + payment intent |
| GET | `/shipping/rates` | Session: USPS rate quotes for cart + destination address |
| GET | `/admin/shipping/settings` | Admin: shipping config (origin, festival mode, services) |
| PUT | `/admin/shipping/settings` | Admin: update shipping config |
| POST | `/admin/orders/{orderId}/buy-label` | Admin: purchase USPS label for order |
| POST | `/admin/orders/{orderId}/rates` | Admin: re-fetch rates for order (service override) |
| GET | `/admin/shipping/products-missing-dims` | Admin: products without weight/dimensions |
| GET | `/admin/load-test` | Super admin: load-test presets + LOAD_TEST_MODE status |
| POST | `/admin/load-test/run` | Super admin: prefer UI browser runner (`smoke` / `u100`…`u1000`). UI: `/admin/load-test` |
| GET | `/admin/expenses` | Super admin: list business expenses. UI: `/admin/expense-settlement?tab=expense` |
| POST | `/admin/expenses` | Super admin: create expense (`amount`, `expenseType`, `expenseDate`, optional `description` / `billImageUrl`) |
| PUT | `/admin/expenses/{expenseId}` | Super admin: update expense |
| DELETE | `/admin/expenses/{expenseId}` | Super admin: delete expense |
| GET | `/admin/payment-ledger` | Super admin: list gateway settlements. UI: `/admin/expense-settlement?tab=settlement` |
| POST | `/admin/payment-ledger` | Super admin: record payment (`amount`, `receivedDate`, `paymentSource`; currency auto Stripe→USD / Razorpay→INR; optional `gatewayFee` / `notes`). Rejects duplicate date+amount+currency. |
| POST | `/admin/payment-ledger/bulk` | Super admin: bulk import pre-parsed gateway rows (max 500). Skips duplicates (same date + amount + currency) with per-row messages. |
| PUT | `/admin/payment-ledger/{paymentId}` | Super admin: update payment record |
| DELETE | `/admin/payment-ledger/{paymentId}` | Super admin: delete payment record |
| GET | `/admin/payment-reconciliation` | Super admin: expected paid orders vs recorded settlements. UI: `/admin/expense-settlement?tab=reconciliation` |
| GET | `/admin/vendor-management` | Super admin: vendor order economics (sell vs vendor cost), payout balance, charts. Query `?vendor=orange-county`. UI: `/admin/vendor-management` → Vendor expense management |
| GET | `/admin/vendor-payouts` | Super admin: list vendor payout ledger (`VENDORPAY#` on config table) |
| POST | `/admin/vendor-payouts` | Super admin: record payment to vendor (`amount`, `paidDate`, `paymentMethod`, optional `orderIds` / `notes`) |
| PUT | `/admin/vendor-payouts/{payoutId}` | Super admin: update payout |
| DELETE | `/admin/vendor-payouts/{payoutId}` | Super admin: delete payout |
| GET | `/marketplace/vendor-agreement` | Public: current vendor agreement version + summary |
| GET | `/marketplace/coverage?zip=` | Public: whether active marketplace vendors serve a ZIP |
| POST | `/marketplace/vendors/apply` | Public: vendor partnership application (Pending status) |
| POST | `/marketplace/vendors/login` | Vendor portal session (Bearer token) |
| POST | `/marketplace/vendors/logout` | End vendor session |
| GET | `/marketplace/vendors/me` | Vendor: own profile |
| GET | `/marketplace/vendors/dashboard` | Vendor: order/product KPIs + health score |
| GET/POST | `/marketplace/vendors/products` | Vendor: list / upsert products (draft or pending_approval; unpublished until admin approves) |
| GET | `/marketplace/vendors/orders` | Vendor: orders containing this vendorSlug (fulfillment fields only) |
| POST | `/marketplace/vendors/orders/{orderId}/action` | Vendor: accept/reject/preparing/ready/out_for_delivery/delivered |
| POST | `/marketplace/vendors/pricing/preview` | Vendor/admin: server-side margin/fee breakdown |
| GET | `/admin/catalog-vendors` | Admin: catalog vendor registry, including vendors added later. Built-in rows fall back to code defaults. Product counts are derived from `PRODUCT#` rows. UI: `/admin/vendors`. |
| GET | `/admin/vendor-price-lists` | Admin: one product price list per vendor, read from the current `PRODUCT#` rows. Each row keeps that vendor's own price. UI: `/admin/vendor-price-lists`. |
| POST | `/admin/catalog-vendors` | Admin: create a catalog vendor. Slug must be unique. Storage is DynamoDB. Does not create products. |
| GET | `/admin/catalog-vendors/{vendorSlug}` | Admin: one catalog vendor, including derived product count. UI: `/admin/vendors/{vendorSlug}`. |
| PUT | `/admin/catalog-vendors/{vendorSlug}` | Admin: update name, status, delivery countries, method, source, and default inventory. Does not change the slug or existing product inventory. |
| POST | `/admin/catalog-vendors/{vendorSlug}/trash` | Admin: move a vendor to Trash after the vendor name is confirmed. Products and orders stay. New shopping treats the vendor as disabled. |
| POST | `/admin/catalog-vendors/{vendorSlug}/restore` | Admin: restore a trashed vendor as disabled. |
| DELETE | `/admin/catalog-vendors/{vendorSlug}` | Admin: permanently delete a trashed custom vendor record only when it has no products. Built-in vendors and product rows are not deleted. No automatic 30-day purge. |
| GET | `/admin/catalog-countries` | Admin: global target countries, including disabled ones. Missing `CONFIG#CATALOG_COUNTRIES` returns USA enabled. UI: `/admin/countries`. Not wired to the storefront. |
| PUT | `/admin/catalog-countries` | Admin: replace that list. Requires a known ISO-2 code, no duplicates, and at least one enabled country. Does not change vendor rows. |
| GET | `/catalog-countries` | Public: globally enabled countries only (`countryCode`, `name`). The country selector does not call this yet. |

**Global target countries vs vendor delivery countries.** A global country answers “can a customer select this country?” A catalog vendor’s `deliveryCountries` answers “can this vendor deliver there?” Both must eventually be true before a product is shoppable, together with the existing vendor enablement and product rules. Admin manages the two lists separately: `/admin/countries` for global target countries, and `/admin/vendors` for each vendor’s delivery countries. Saving one list does not change the other. A vendor may list GB while the global list is still USA only; that GB capability stays stored and is not customer-selectable. `clampShoppingCountry()` still forces the storefront to the United States, and the country selector, product lists, cart, and checkout do not read `CONFIG#CATALOG_COUNTRIES` yet.
| GET | `/admin/marketplace/vendors` | Admin: list/filter marketplace vendor applications. UI: `/admin/marketplace-vendors` |
| GET | `/admin/marketplace/vendors/{vendorId}` | Admin: vendor detail |
| PATCH | `/admin/marketplace/vendors/{vendorId}/status` | Admin: pending→under_review→approved/active→suspended/rejected (+ optional temp password) |
| GET | `/admin/marketplace/products` | Admin: vendor-submitted products (`?approvalStatus=`) |
| PATCH | `/admin/marketplace/products/{slug}/approval` | Admin: approve/reject/pause + set customer sell price |
| GET/PUT | `/admin/marketplace/commissions` | Admin get / Super-admin put configurable commission rules (`CONFIG#VENDOR_COMMISSIONS`) |
| GET | `/admin/vendor-api/health` | Admin: Orange County Vendor API health console (UI: `/admin/vendor-management` → Vendor API) |
| GET | `/admin/vendor-api/auth-check` | Admin: prove missing vendor key returns 401 |
| GET | `/admin/vendor-api/orders` | Admin: proxy list/search vendor orders (`days`/`limit`/`cursor`/`status`/`updatedSince`) |
| GET | `/admin/vendor-api/orders/{orderId}` | Admin: proxy get one vendor order (`OC#####` or UUID) |
| POST | `/admin/vendor-api/shipment` | Admin: proxy AWB update (`orderNumber`, `courierName`, `awb`) |
| POST | `/admin/vendor-api/tracking` | Admin: proxy tracking status (`orderNumber`, `currentShipmentStatus`) |
| GET | `/gbo/health` | Gift Baskets Overseas wrapper health (token configured + country count). See `docs/VENDOR_GBO_API.md` |
| GET | `/gbo/countries` | GBO serviced countries |
| GET | `/gbo/categories?country=` | GBO gift categories for a destination country |
| GET | `/gbo/gifts?country=` | GBO gift catalog (`price_min` / `price_max` / `category` optional) |
| GET | `/gbo/gifts/{productId}?country=` | GBO gift detail |
| GET/POST | `/admin/gbo/*` | Admin: GBO catalog proxy + place/sync BlossomPot orders. UI: `/admin/vendor-management?tab=gbo` |
| GET | `/vendors/orange-county/orders` | **Dedicated Vendor API only** (`VendorApiUrl` / `orange-county.blossompot.com`). Last **15 days**; default = post-payment statuses (`paid`…`complete`); paginated (`limit`/`cursor`/`nextCursor`); human `orderId`=`OC#####`; vendorCost (not retail). Override with `?status=`. See `docs/VENDOR_ORANGE_COUNTY_API.md` |
| GET | `/vendors/orange-county/orders/{orderId}` | Same vendor API; `{orderId}` accepts `OC10001` or internal UUID |
| POST | `/vendors/orange-county/shipment` | Vendor posts AWB + courier (`orderNumber`, `courierName`, `awb`) |
| POST | `/vendors/orange-county/orders/{orderId}/shipment` | Same AWB update with order id in path |
| POST | `/vendors/orange-county/tracking` | Vendor posts tracking (`orderNumber`, `currentShipmentStatus`) |
| POST | `/vendors/orange-county/orders/{orderId}/tracking` | Same tracking update with order id in path |
| POST | `/webhooks/stripe` | Stripe webhook |

**Product add-ons (BlossomPot only):** Fixed extras (`packages/shared/src/lib/product-addons.ts`). Shown on PDP when `allowsAddons` is true (not Orange County or Gift Baskets Overseas). Shoppers pick quantity per add-on (1–10); nested on `CartItem.addons` with `quantity`; line totals include `price × quantity`. Merge key includes quantities. OC/GBO products reject addons server-side.

### Scale notes (catalog / concurrency)

- DynamoDB stays on-demand (scales with traffic; no always-on fee).
- Catalog: categories via GSI1 (no Scan). Category names use a 30-second public cache. Product lists, homepage rows, product detail, and Gift Baskets Overseas gifts stay `Cache-Control: no-store` because they carry price, stock, location, and vendor availability. Identical in-flight reads share one Lambda execution. The Lambda partition cache is 60 seconds and refreshes price and stock after 2 seconds. Category pages return the full filtered list; the storefront shows 24 products per browser page. DynamoDB `Limit` is not used on those queries because publication, vendor, country, and menu-fit filters run after the partition read. Cross-listed matches are loaded with `BatchGetItem`. A related-product request does not re-read commerce fields when that partition was just loaded.
- Storefront HTML for `/`, category pages, and product pages stays dynamic (`force-dynamic`, `revalidate = 0`, `Cache-Control: no-store`). The document includes the shopper's delivery country, prices, and stock, so it is not a shared CDN document. Amplify serves that HTML. The CloudFront distribution in this stack fronts the upload bucket only. The homepage starts its catalog read from the country hint while the enabled-country check finishes. Product metadata and the product page share one product read per request.
- Events: `page_view` rollups sampled to protect hot partitions.
- Cart: parallel Gets + single Put.
- Optional later: Lambda provisioned concurrency if cold-start p95 must drop (adds fixed monthly cost).

| POST | `/webhooks/razorpay` | Razorpay webhook |
| POST | `/leads` | Save partial customer info |
| POST | `/pending-payment-unsubscribe` | Public: opt out of pending-payment reminder emails (DynamoDB list) |
| POST | `/events` | First-party analytics events (batched, public) |
| GET | `/orders` | User orders |
| GET | `/orders/{orderId}` | Order detail (owner/admin) — includes tracking sync fields |
| GET | `/orders/{orderId}/tracking` | Owner/admin: tracking snapshot (status, carrier events, last sync) |
| GET | `/admin/orders` | Admin: list orders (filter `?status=`) |
| GET | `/admin/orders/{orderId}` | Admin: order detail |
| POST | `/admin/orders/{orderId}/tracking/sync` | Admin: refresh USPS tracking and advance order status if changed |
| GET | `/admin/analytics/order-routes` | Admin: Order Route overview list (first/last touch per order). UI: `/admin/analytics?tab=order-routes` |
| GET | `/admin/orders/{orderId}/route` | Admin: detailed Order Route journey timeline. UI: `/admin/orders/{orderId}/route` (from Analytics → Order routes) |
| PATCH | `/admin/orders/{orderId}` | Admin: update status + tracking; emails customer + order@blossompot on each status step; schedules review email 1 day after delivered |
| GET | `/admin/analytics/sales` | Admin: day/week/month payments received (excludes refunds); day windows start at **12:00 AM IST** (`Asia/Kolkata`) |
| GET | `/admin/analytics/product-sales` | Admin: Product Sales Intelligence summary (KPIs, rankings, alerts, opportunities, category/vendor, co-purchase). Query `?preset=` (`today`…`this_year`/`custom`) + optional `from`/`to`. UI: `/admin/product-sales` |
| GET | `/admin/analytics/product-sales/products` | Admin: paginated product performance rows (`q`, filters, `sort`, `dir`, `page`) |
| GET | `/admin/analytics/product-sales/products/{slug}` | Admin: product detail + trend (`granularity=daily\|weekly\|monthly`) + recommendations. UI: `/admin/product-sales/{slug}` |
| GET | `/admin/analytics/product-sales/compare` | Admin: compare 2–8 products (`?slugs=a,b`) |
| GET | `/admin/analytics/product-sales/export` | Admin: full filtered export payload (CSV built in UI) |
| POST | `/admin/analytics/product-sales/rebuild` | Admin: rebuild daily product-sales rollups for range |
| GET/PUT | `/admin/analytics/product-sales/config` | Admin: configurable growth-score weights (`CONFIG#PRODUCT_SALES_INTEL`) |
| GET | `/admin/analytics/overview` | Admin: traffic + funnel (`?days=`) |
| GET | `/admin/analytics/products` | Admin: most-viewed products |
| GET | `/admin/analytics/searches` | Admin: top + zero-result searches |
| GET | `/admin/analytics/visitors` | Admin: visitor analytics (`?days=` or `?from=&to=` YYYY-MM-DD); totals, byDay (unique sessions/day), by-country, session list |
| GET | `/admin/live-visitors` | Admin: currently active storefront visitors (presence TTL ~3 min; geo map + detail list in Visitor analytics UI) |

### Product Sales Intelligence

Admin **Product Sales Intelligence** (`/admin/product-sales`) aggregates **paid order line items** into product-level performance.

**Include:** `paid | accepted | on_hold | processing | shipped | delivered | complete`  
**Exclude:** `pending_payment`, `cancelled`, payment IDs matching `_loadtest_` / `_dev_`  
**Refunds:** full-order `refunded` status only (no partial refund amounts). Refund merchandise is attributed to the original paid day and excluded from revenue.

**Metrics (order-time data):**
- Gross = `(line unit price + add-ons) × qty`
- Discount allocated by eligible merchandise share of order-level `discount`
- Net = gross − allocated discount
- Estimated profit = net USD − `vendorCost × qty` when cost is known (line snapshot preferred); otherwise `null`
- Orders = unique orders containing the SKU; Units = sum of quantities

**Scale:** daily rollups on the events table — `PK=PRODUCT_SALES#yyyy-mm-dd`, `SK=META|PRODUCT#slug`. Paid/refund status changes mark the day dirty; next dashboard read rebuilds that day. Growth-score weights live in `CONFIG#PRODUCT_SALES_INTEL`.

**Unavailable (intentionally null until integrated):** page views, add-to-cart, conversion, ad spend, ROAS, repeat-purchase rate, geo/segment splits.

| GET | `/admin/sessions` | Admin: recent visitor sessions (`?days=` or `?from=&to=` & `identity=all|known|anonymous`) |
| GET | `/admin/sessions/{sessionId}` | Admin: full visitor journey |
| GET | `/admin/customers/{email}` | Admin: unified customer profile (orders, leads, carts, sessions) |
| GET | `/admin/search` | Admin: global search by name/email/phone (`?q=`) |
| GET | `/admin/carts/abandoned` | Admin: abandoned carts (CSV in UI) |
| GET | `/admin/leads` | Admin: captured leads |
| GET/POST | `/ses-email/reminders*` | Admin: checkout-nudge audience (manual fetch, send, soft-delete). UI: `/admin/email/nudges` |
| GET/POST | `/ses-email/*` | Marketing campaigns (admin auth): dashboard, campaigns, recipients, templates, queue, analytics (+ per-email activity), suppression, bounce sync, settings. UI at `/admin/email` |
| POST | `/webhooks/mailercloud` | Mailercloud bounce/complaint/unsub → marketing `SUPPRESS#` (skipped on next import/send) |
| GET | `/email/open/{token}` | Open tracking pixel |
| GET | `/email/click/{token}` | Click tracking redirect |
| GET | `/email/unsubscribe/{token}` | Unsubscribe → suppression list |
| GET | `/config/payments` | Public payment region config |
| GET | `/blog-images` | Public blog hero image map (slug → URL) |
| PUT | `/admin/blog-images` | Admin: update blog hero images |

## Payment Flow

1. Checkout reads `CONFIG#PAYMENTS` → region (`US` → Stripe, `IN` → Razorpay)
2. Create order in DynamoDB (status: `pending_payment`)
3. Create Stripe PaymentIntent or Razorpay Order
4. Client completes payment (Razorpay also calls `POST /payments/razorpay/verify`)
5. **Webhook is source of truth** (`POST /webhooks/stripe`, `POST /webhooks/razorpay`) → `paid` + inventory. Stripe also confirms on return via `POST /payments/stripe/confirm`.
6. Safety net: hourly cron reconciles Razorpay `pending_payment` orders against Razorpay capture API; admin can **Sync payment from Razorpay** on the order page

Requires GitHub secret `RAZORPAY_WEBHOOK_SECRET` and Razorpay Dashboard webhook to `{API}/webhooks/razorpay` for events `payment.captured`, `order.paid`, `qr_code.credited`.

Secrets (Stripe/Razorpay keys) live in **SSM Parameter Store** / **Secrets Manager** / GitHub Actions secrets, never in code.

## Customer / Lead Capture

Every form blur or debounced keystroke can POST to `/leads`:

- Anonymous `sessionId` (cookie) + optional `userId` after login
- Fields: name (partial OK), email, phone, page, product viewed
- Stored as `LEAD#` and `SESSION#` for CRM-style outreach

## SEO

- Next.js `generateMetadata` per product/category page
- `/sitemap.xml`, `/sitemap-geo.xml`, `/sitemap-locations.xml`, `/sitemap-flowers.xml`, `/robots.txt` dynamic routes
- **Flower Knowledge Centre:** `/flower-guide` — encyclopedia, seasons, occasions, care, comparisons, glossary. Only reviewed/published flower pages are indexable. See `docs/FLOWER-KNOWLEDGE-CENTRE.md`.
- JSON-LD Product schema on product pages
- Canonical URLs, Open Graph tags (www host)
- **Sample products:** `isSampleProduct` + `SAMPLE_PRODUCT_INDEXABLE` (default off) — excluded from public list/sitemap/PDP until real inventory
- **Private:** `/admin`, `/vendor`, cart/checkout/account/wishlist noindex + robots disallow
- **Audit:** `npm run audit:seo` / `audit:seo-tech` / `audit:crawlers` — see `docs/SEARCH_READINESS.md` and `docs/SEO-ARCHITECTURE.md`
- **Nationwide USA geo:** SoT is `apps/web/src/lib/content/geo/locations.data.json` (52 states/territories + 639 cities). Public URLs `/gifts-to-{slug}` rewrite to `/locations/[slug]`. Publish wave via `GEO_PUBLISH_WAVE` (`states` | `cities-200` | `all`). Content: `npm run geo:generate` / `npm run geo:validate`. Index: `/delivery-locations`. Display labels only via `locationLabel()` — never concatenate name+state.
- **International locations:** SoT is `apps/web/src/lib/content/geo/international/` (Canada, Australia, Europe origin markets). Hub `/locations/`. Hierarchical `/locations/{market}/...`. USA `/locations/united-states/{state}/{city}` **301**s to `/gifts-to-*`. Quality gate: `npm run assert:international-geo`. See `docs/LOCATION-ARCHITECTURE.md`.
- **Crawlers / security:** `docs/CRAWLER-POLICY.md`, `docs/SECURITY.md`, `docs/SEARCH-ENGINE-SETUP.md`

## Multi-Developer + Cursor Workflow

1. Clone repo, open in Cursor
2. Read `AGENTS.md` and `.cursor/rules/`
3. Log into admin portal locally or staging
4. Prompt: *"Add wishlist feature"* or *"Improve checkout UX"*
5. Cursor edits `apps/web` and `apps/api` following conventions
6. Push a `feature/**` branch → GitHub Actions builds and tests only. It does not deploy.
7. Multiple devs: feature branches, shared types in `packages/shared`

Admin credentials for staging are in team 1Password / SSM — developers never share source code in prompts; Cursor has repo access.

## AWS Deployment (GitHub Actions)

```
push main  → test + build → sam deploy --config-env prod (blossompot-prod, blossompot-products-prod, API stage /prod) → Amplify branch main
push dev   → test + build → sam deploy --config-env default (blossompot-dev, blossompot-products-dev, API stage /dev) → Amplify branch dev
feature/** → test + build only
```

Manual `workflow_dispatch` requires `environment=dev` or `environment=prod` and the matching branch (`dev` or `main`). It does not default to production. Dev deploys do not receive production payment, SMTP, WhatsApp, Twilio, USPS, Orange County, or GBO secrets. Optional dev test keys, when configured in GitHub, must use `sk_test_` / `pk_test_` / `rzp_test_` prefixes. The dev products table starts empty; catalog and FNP imports are not part of deploy.

`amplify.yml` selects `blossompot-dev` for `AWS_BRANCH=dev` and `blossompot-prod` for `main`. Any other Amplify branch fails the build. A dev build fails if the dev stack API URL is missing. `NEXT_PUBLIC_APP_ENV=dev` is exported in the same shell as `npm run build` so an Amplify console value cannot keep the production API (`apps/web/src/lib/env.ts`).

### Estimated Monthly Cost (Low Traffic / Idle)

| Service | ~Cost |
|---------|-------|
| DynamoDB on-demand | $0–5 |
| Lambda + API GW | $0–3 |
| S3 + CloudFront | $1–5 |
| Cognito | $0 (under 50k MAU) |
| **Total idle/low** | **~$0–15/mo** |

Scales automatically; no manual intervention.

## Environment Variables

See `apps/web/.env.example` and `infrastructure/template.yaml` Parameters section.

## Future Extensions (prompt-ready)

- Wishlist, reviews, coupons, inventory alerts
- Email (SES), SMS (SNS)
- Multi-currency, multi-language
- Analytics (Plausible / GA4)
- Abandoned cart emails (+ WhatsApp when phone + API configured)

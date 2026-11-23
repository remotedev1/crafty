# Crafty Online Store Edition

Crafty is a production-oriented DIY jewellery catalogue, inventory, sales, customer, SEO, reviews, analytics, and media-management platform built with Next.js, TypeScript, PostgreSQL, Prisma, Tailwind CSS, ImageKit, and Better Auth.

## Online Store + PhonePe Edition

This cumulative archive contains the complete Crafty catalogue platform through Milestone 7A plus the online-commerce release. It adds customer carts, authenticated checkout, transactional stock reservations, PhonePe Standard Checkout v2, customer order tracking, administrator fulfilment, and a provider-neutral payment adapter for future gateways.

### Included

- Next.js 16 App Router, React 19, strict TypeScript, and Tailwind CSS v4
- Better Auth, PostgreSQL, Prisma 7, RBAC, audit logs, and protected administration
- Nested catalogue, products, variants, batch imports, single-warehouse inventory, sales, returns, wishlists, enquiries, and moderated reviews
- Modern editorial storefront, advanced SEO, first-party analytics, Core Web Vitals, and CSV reports
- ImageKit DAM browser with direct uploads, metadata synchronization, copy controls, and usage-safe permanent deletion
- Business profile, contacts, GSTIN, regional defaults, logo/favicon references, social links, and storefront announcement
- AES-256-GCM encrypted notification webhook secrets, HMAC signatures, event preferences, test delivery, and delivery history
- Scheduled maintenance experience with optional contact details and indexing control

## Start locally

```bash
npm install
cp .env.example .env
npm run docker:up
npm run db:generate
npm run db:deploy
npm run db:seed:demo
npm run dev
```

On Windows Command Prompt, use `copy .env.example .env`. Generate the settings encryption key with `openssl rand -base64 32`.

The demo seed can be rerun: it reuses seeded user IDs, refreshes their roles, revokes their sessions, and preserves existing passwords and related business records. Use a disposable database when a completely fresh dataset is required.

Open:

- `http://localhost:3000`
- `http://localhost:3000/admin/media`
- `http://localhost:3000/admin/settings`
- `http://localhost:3000/admin/settings/business`
- `http://localhost:3000/admin/settings/notifications`
- `http://localhost:3000/admin/settings/maintenance`

## Verify

```bash
npm run format:check
npm run db:validate
npm run db:generate
npm run lint
npm run typecheck
npm test
npm run build:webpack
npm audit
```

## Online purchasing

This edition includes authenticated checkout, retry-safe stock reservations, PhonePe Standard Checkout v2, full cancellation/refund administration, customer order history, and admin fulfilment.

For local payment testing, set `PAYMENT_DUMMY_ENABLED=1`, provide a random `PAYMENT_DUMMY_SECRET` of at least 16 characters, restart the app, then enable the dummy provider under `/admin/settings/commerce`. `PAYMENT_DUMMY_OUTCOME` accepts `COMPLETED`, `FAILED`, or `PENDING`. The dummy adapter and completion API are hard-disabled when `NODE_ENV=production`.

## Database migrations

The repository includes a Prisma baseline plus an incremental commerce-hardening migration. Fresh databases should use `npm run db:deploy`; production deployment no longer uses `prisma db push`.

If a database already contains the pre-hardening schema from this project, back it up and baseline that existing schema once. The following deploy then applies the refund additions:

```bash
npx prisma migrate resolve --applied 20260814000000_baseline
npm run db:deploy
```

Do not mark the baseline as applied on an empty database.

## Error black box

The project includes a redacted error recorder and admin investigation screen at `/admin/errors`.

## Reservation expiry in production

The production Compose example includes a `reservation-expirer` service that calls the protected
`POST /api/commerce/expire-reservations` endpoint on a recurring interval. Configure
`COMMERCE_CRON_SECRET` to a long random value shared only with that scheduler.
`COMMERCE_EXPIRY_INTERVAL_SECONDS` defaults to 60 seconds and is clamped to a minimum of 15 seconds.
The worker waits for the application readiness check before it starts and keeps retrying future sweeps
after transient failures.

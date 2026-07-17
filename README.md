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
npm run db:seed
npm run dev
```

On Windows Command Prompt, use `copy .env.example .env`. Generate the settings encryption key with `openssl rand -base64 32`.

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

See [`docs/MEDIA-SETTINGS-MAINTENANCE.md`](docs/MEDIA-SETTINGS-MAINTENANCE.md) and the other module documentation in [`docs/`](docs/).

## Online purchasing

This edition includes an authenticated shopping cart, PhonePe Standard Checkout v2, stock reservations, customer order history, admin fulfilment, and a provider adapter interface for future gateways. Read `docs/ONLINE-COMMERCE-PHONEPE.md` before enabling commerce.

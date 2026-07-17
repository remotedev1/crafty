# Changelog

## 0.8.0-beta.1 — Online commerce and PhonePe

- Added guest cart and authenticated checkout.
- Added transactional stock reservations and expiry cleanup.
- Added PhonePe Standard Checkout v2 OAuth, payment creation, status reconciliation, and authenticated idempotent webhooks.
- Added online orders, customer tracking, admin fulfilment, and completed-sale posting.
- Added provider-neutral payment adapter registry for future gateways.
- Added commerce settings for providers, shipping, configurable tax, reservation duration, and quantity limits.

## 0.7.0-alpha.1 — Milestone 7A

- Added the ImageKit media library with direct uploads, synchronization, and usage-safe deletion.
- Added business identity, GST, regional, contact, social, logo, favicon, and announcement settings.
- Added encrypted signed-webhook preferences, test delivery, delivery history, and operational event dispatch.
- Added scheduled public-catalogue maintenance controls and a storefront maintenance experience.
- Added media, notification, and maintenance permissions, migration, tests, and documentation.

## 0.6.0-alpha.3 - Milestone 6C

- Added privacy-aware first-party storefront page, product, search, wishlist, enquiry, and review events.
- Added Core Web Vitals collection through Next.js `useReportWebVitals`.
- Added traffic-source, conversion-funnel, search-demand, product-performance, and sales-comparison reporting.
- Added inventory ageing buckets, working-capital valuation, and CSV export.
- Added Do Not Track and Global Privacy Control handling without storing visitor IP addresses.
- Added analytics schema, migration, permissions, tests, and operational documentation.

## 0.6.0-alpha.2 — Milestone 6B

- Added signed-in customer product reviews with one review per product.
- Added 1–5 star ratings, titles, long-form feedback, and up to three secure ImageKit photos.
- Added pending, approved, rejected, and hidden moderation states.
- Added administrator approval, rejection, hide, revision notes, and optimistic concurrency.
- Added customer review history, editing/resubmission, and withdrawal.
- Added verified-purchase matching against completed sales.
- Added append-only moderation events, audit entries, PostgreSQL constraints, and review permissions.
- Added public rating summaries, approved review lists, review JSON-LD, and review analytics.
- Added six review tests and advanced the cumulative suite to 70 passing tests.

## 0.6.0-alpha.1 — Milestone 6A

- Added dynamic XML sitemap and robots metadata routes.
- Added organization, website search, breadcrumb, item-list, and ProductGroup variant JSON-LD.
- Added canonical and `noindex, follow` controls for filtered catalogue URLs.
- Added generated Open Graph and Twitter social preview images with catalogue-image overrides.
- Added database-backed SEO settings and audited 307/308 redirect management.
- Added a real 404 response for unresolved legacy URLs and redirect hit tracking.
- Added an administrator SEO score with metadata and image readiness diagnostics.
- Added SEO permissions, migration, singleton seed, documentation, and eight built-in tests.

## 0.4.0-alpha.2 — Milestone 4B

- Added draft sales with customer, channel, payment, discount, tax, and immutable line snapshots.
- Added atomic monthly sale and return numbering.
- Added append-only reservation movements for reserve, release, and consume operations.
- Added direct and reserved sale completion connected to the inventory movement ledger.
- Added safe cancellation, partial/complete returns, restock and damaged quantities, and refund tracking.
- Added sales administration, sale detail timelines, dashboard indicators, and a date-range sales report with CSV export.
- Added sales permissions, PostgreSQL constraints, migration triggers, documentation, and seven built-in tests.

## 0.4.0-alpha.1 — Milestone 4A

- Added a single-warehouse inventory balance for every product variant.
- Added append-only stock movements for receipts, issues, adjustments, damage, and returns.
- Added reorder points, target stock, low/out-of-stock detection, and inventory valuation.
- Added variant inventory detail and global movement-history screens.
- Added serializable stock mutations, optimistic concurrency, database constraints, and ledger immutability triggers.
- Added inventory audit logs, tests, migration backfill, and complete module documentation.

All notable Crafty milestone changes are documented here.

## 0.3.0-alpha.2 — Milestone 3B

### Added

- Native UTF-8 CSV template generation and standards-aware CSV parsing
- Product import previews grouped by base SKU with multiple variants
- Database and in-file identifier duplicate detection
- Category-path and master-data slug resolution
- ImageKit URL and file-ID mapping for imported media
- Persistent import jobs, normalized source rows, downloadable error reports, and duplicate-checksum handling
- Explicit import commit/cancel workflow using a serializable all-or-nothing transaction
- Product bulk status, featured, category, percentage-price, archive, and restore operations
- Same-origin protection for browser mutation endpoints
- Import-specific permissions, audit entries, PostgreSQL migration, constraints, documentation, and tests

### Changed

- Product list now supports transactional selection-based bulk management
- Later variant rows may omit repeated product-level values
- Advanced the project version to `0.3.0-alpha.2`

## 0.3.0-alpha.1 — Milestone 3A

### Added

- Product information model with stable slugs, SKUs, barcodes, content, publishing, measurements, and SEO controls
- Product variant model with integer-paise pricing, compare-at price, cost, colour, material, dimensions, and custom options
- Product gallery backed by ImageKit media assets with roles, ordering, and contextual alt text
- Explicit category, collection, material, colour, tag, and label product relationships
- Product list, search, filters, pagination, detail, create, edit, archive, and restore interfaces
- Product-specific read/manage permissions and role assignments
- Optimistic concurrency for products and variants
- Transactional synchronization and product audit events
- PostgreSQL constraints and partial indexes for one default variant and one cover image
- Seven built-in product validation tests
- Product architecture and milestone documentation

### Changed

- Replaced the product placeholder with the complete Milestone 3A administration module
- Advanced the project version to `0.3.0-alpha.1`

## 0.2.0-alpha.2 — Milestone 2B

### Added

- Collection management with ImageKit media, scheduling, featured placement, SEO, and ordering
- Material management with composition and care instructions
- Colour management with validated one- and two-tone swatches
- Tag management with optional administration display colours
- Product-label management with badge styling, priority, schedules, and future rule JSON
- Separate read/manage permissions for every master-data domain
- Server-side search, status filtering, pagination, archive/restore, reorder, and audit events
- PostgreSQL constraints and indexes for all master-data tables
- Six built-in master-data validation tests
- Master-data architecture and milestone documentation

### Changed

- Expanded catalog navigation and role permission seeds
- Generalized ImageKit upload controls for category and collection folders
- Advanced the project version to `0.2.0-alpha.2`

## 0.2.0-alpha.1 — Milestone 2A

### Added

- Production `Category` and reusable `MediaAsset` Prisma models
- PostgreSQL migration for category hierarchy, media metadata, indexes, and constraints
- Unlimited-depth category tree with search and status filters
- Category create, edit, move, reorder, archive, and restore Server Actions
- Collision-safe materialized paths and optimistic concurrency protection
- ImageKit direct-upload authentication using native server and browser APIs
- Category image, banner, accessibility text, and SEO fields
- Category permissions and role assignments
- Category architecture and operating documentation
- Built-in slug, path, tree, search, and status-filter tests

### Changed

- Extended audit actions for archive, restore, and reorder operations
- Replaced the category placeholder route with the functional management module
- Advanced the project version to `0.2.0-alpha.1`

## 0.1.0-alpha.3 — Milestone 1C

### Added

- Responsive administration shell with mobile drawer and collapsible desktop sidebar
- Permission-aware grouped navigation and protected module placeholder routes
- Keyboard administration search using the native dialog API
- Light, dark, and system theme preferences without an additional package
- Reusable badge, page-header, statistic-card, empty-state, and SVG icon primitives
- Dashboard readiness overview, quick actions, route loading state, and error boundary
- Dashboard architecture and operations documentation

### Changed

- Updated the public landing page for the dashboard milestone
- Expanded design tokens for dark mode, status tones, sidebar surfaces, and card shadows
- Advanced the project version to `0.1.0-alpha.3`

## 0.1.0-alpha.2 — Milestone 1B

### Added

- Better Auth email/password authentication and optional Google sign-in
- Registration, sign-in, sign-out, recovery, reset, and verification interfaces
- Persistent session, account, verification, role, permission, and audit models
- Server-side data-access-layer authorization
- Protected customer account and admin routes
- Session revocation controls
- Idempotent role/permission and first-super-admin seed
- Authentication migration and operational documentation

### Changed

- Expanded environment validation for authentication and email delivery
- Added Prisma generation to CI and production verification
- Updated the landing page for the authentication milestone

## 0.1.0-alpha.1 — Milestone 1A

### Added

- Next.js, TypeScript, Tailwind CSS, Prisma, and PostgreSQL foundation
- Docker development database
- Environment and formatting helpers
- Health endpoint and resilient root application states
- CI, setup, and architecture documentation

## 0.5.0-alpha.1 - Public catalogue

- Added a responsive editorial storefront inspired by modern fashion retail design.
- Added nested category and collection landing pages.
- Added public product search, filters, pagination, and availability indicators.
- Added ImageKit-aware galleries, variant selection, enquiry links, related products, and recently viewed history.
- Added basic product structured data and dynamic public metadata.
- Kept the admin, account, and authentication surfaces excluded from search indexing.

## 0.5.0-alpha.2 - Milestone 5B

- Added guest wishlists stored with native Web Storage.
- Added automatic guest-to-account wishlist merging after sign-in.
- Added database-backed customer wishlists and idempotent wishlist items.
- Added wishlist heart controls to product cards and product details.
- Added wishlist count in the storefront header.
- Added private/public sharing controls and opaque shared wishlist links.
- Added wishlist analytics for administrators.
- Added wishlist schema migration, documentation, and built-in tests.

## 0.5.0-alpha.3 - Milestone 5C

- Added product enquiries, general questions, and detailed custom jewellery requests.
- Added server-proxied ImageKit reference-image uploads with validation and abuse throttling.
- Added opaque guest tracking links and signed-in customer request history.
- Added admin enquiry filters, assignment, priorities, status transitions, internal notes, and contact shortcuts.
- Added append-only enquiry activity history, permissions, PostgreSQL migration, documentation, and tests.

# Crafty Operations — UI/UX redesign and functional hardening (first pass)

Date: 2026-11-17
Source of truth: `Crafty-Catalog-Admin-Updated-Complete-Source.zip` (the previous delivered baseline). No other project or database was substituted.

## Scope audited

The **Operations** group in `src/config/admin-navigation.ts` consists of Inventory, Enquiries, Online orders, Sales, Reviews, Reports and Analytics. Reviewed the associated nested management/detail/report pages, existing permission guards and relevant repository and action components. The UI overhaul retains the existing admin shell, footer, navbar, sidebar, and light/dark tokens.

## Initial findings

- Online Orders showed only the newest 100 records, with no filtering or pagination to locate older records.
- Review listing pagination silently discarded the active status/rating/verified/search filters.
- Enquiries, Reviews and Sales used separate, inconsistent search form layouts with no obvious reset control.
- Enquiry badges and review moderation confirmation banners used fixed light-mode colours.
- The sale draft selector had no text/SKU finder for large variant lists.
- Online Order details loaded payment attempts and refund records but did not display them.
- Stock movement history was readable but visually verbose; related dashboard cards and report pages used inconsistent densities.

## Implementation delivered

1. **Shared Operations UI:** Theme-aware, accessible GET search panel with labels, Apply and Clear controls, and an adaptive layout; shared bounded query, pagination and safe list-return helpers.
2. **Online Orders:** Database-backed order-number/customer/email lookup across the *full* order history, fulfilment and payment filters, bounded 25-row pagination, mobile cards and desktop table, actionable empty state. Payment/refund details are now visible on order detail pages. No payment/refund mutations were changed.
3. **Enquiries:** Matching-count display, cleaner responsive cards, labelled filters, reset, filter-preserving pagination and list-return link. Semantic theme-aware status and priority badges.
4. **Sales:** Consistent filters, matching-count display, create-draft variant/SKU search, controlled picker, disabled Add for invalid/already-selected options, accessible subtotal, and filtered-list return link. Stock reserve/complete/return actions are unchanged.
5. **Inventory:** Matching variant count, denser inventory cards, bounded page handling, compact movement timeline and filtered-list return link. Append-only stock ledger and stock adjustment actions remain unchanged.
6. **Reviews:** Consistent labelled filters/reset, correct pagination with search/status/rating/verified filters intact, responsive queue cards, theme-safe stars and feedback alerts, and filtered-list return link. Moderation actions are unchanged.
7. **Reports and Analytics:** More cohesive report index and responsive reporting cards, consistent date-range controls, reset options, and compact panel styling. Existing SQL aggregation and CSV exports are unchanged.
8. **Security/permissions:** Existing `requirePermission` and `hasPermission` checks are retained; new SQL uses Prisma parameter binding and does not interpolate search text into the SQL source. Return paths are limited to exact `/admin/...` list routes and an allowlisted query-string set.

## Files

Modified Operations admin pages under:

- `src/app/admin/{inventory,enquiries,orders,sales,reviews,reports}/...`
- `src/modules/{commerce,enquiries,inventory,sales,reviews}/...`

Added:

- `src/modules/admin/components/operations-filter-panel.tsx`
- `src/modules/admin/operations/query.ts`
- `tests/unit/admin/operations-query.test.ts`

## Validation results (actual)

- **Passed:** TypeScript/TSX syntax check over 161 related module source files; zero parse diagnostics.
- **Passed:** Standalone strict TypeScript check of `operations/query.ts` using the globally installed TypeScript compiler.
- **Passed:** 17 focused Node runtime assertions on search normalization, page validation, filtered URLs, and safe return paths.
- **Passed:** Internal source-import path check across all modified/new TS/TSX files.
- **Not run:** Full project TypeScript typecheck, Next.js production build, Vitest runner, Playwright, DB-backed CRUD/ledger/refund integration, and browser visual regressions. The extracted source's `node_modules` is incomplete and the required local services were not verified. The new Vitest test file has **not** been executed by Vitest in this environment.

### Recommended validation on developer workstation

```bash
npm ci
npm run db:generate
npm run typecheck
npx vitest run tests/unit/admin/operations-query.test.ts
npm run test:unit
npm run test:integration
npm run build
npm run test:e2e
```

Use a disposable development/test database for the integration and E2E suites; do not run destructive testing against production.

Check on desktop and mobile in both themes: `/admin/inventory`, `/admin/inventory/movements`, `/admin/enquiries`, `/admin/orders`, `/admin/sales`, `/admin/reviews`, `/admin/reports`, and `/admin/reports/analytics`. Test order searching with old order records, payment status filtering, moderation pagination with all filters active, sale creation and safe stock actions. Follow and return from list records to verify restored filters.

## Database and safety

- **Prisma schema changes:** None.
- **Migrations:** None.
- **Dependencies added:** None.
- **Transactional stock/payment logic:** Not changed.
- **Known gap:** Database-backed operation tests, full typecheck/build, and live responsive visual QA are still outstanding. Do not treat this source-only verification as production certification.

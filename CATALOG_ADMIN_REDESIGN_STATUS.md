# Crafty Catalog Administration — Redesign Status

Source of truth: `Crafty-Admin-Theme-Fixed-Complete-Source.zip`, applied as a focused patch to the latest available project. This package is a **verified syntax-checkable partial implementation**, **not a fully certified catalog rewrite**.

## Completed changes

### Shared layout / phase 1
- Continued using the existing AdminShell, PageHeader, StatCard and design tokens (light/dark-aware CSS variables).
- Responsive, denser desktop table for shared master data pages (collections, brands, materials, colours, tags, product labels); existing mobile card presentation retained.
- Master data/category search and keyboard-labelled inputs adjusted; no replacement of the established backend flows.

### Products / phase 2
- Product listing now has a responsive desktop table + mobile cards, SKU, thumbnail, category, brand, variant count, inventory availability, price range, status, updated date and actions.
- Search, status, category, sort, archive visibility and pagination preserve their meaning across navigation; selected sorting options: recently updated, oldest updated, A–Z and Z–A.
- Stock availability is calculated as `max(0, onHand - reserved)` for each linked inventory row; products without inventory rows are labelled untracked. Low/out-of-stock variant counts are displayed from existing row values. These are **listing summaries**, not inventory ledger mutations.
- View/edit links preserve the originating filter state through a constrained `/admin/products?...` return URL, not arbitrary redirect destinations.
- Bulk toolbar shows a real selection count, contextual inputs, archive/restore confirmations and persistent post-operation messages (fixes success feedback getting cleared).

### Product editor / phase 3 (partial)
- Navigable sections for identity, content, placement, variants, media, measurements and SEO.
- A best-effort unsaved-change warning for reload/close and Cancel links; dirty state also tracks variant rows and product media operations.
- Duplicate-variant SKU hint in the editor. Existing server-side validation remains authoritative.
- Backend guard added to reject omitting/archiving variants that have nonzero inventory/reservations or linked sales/orders; no inventory bypasses and no schema migration.
- The legacy editor workflow and media provider were preserved; no major CRUD API rewrite attempted.

### Categories, sizes, collections and reference data / phases 4–5 (partial)
- Sizes page now offers a searchable, responsive table and summaries of size-bearing variants. Sizes are still derived from `ProductVariant.optionValues`; no fake independent Size CRUD was invented.
- Category and shared master data forms now warn about unsaved changes when leaving via Cancel or a browser unload.
- Colours form offers a synchronized native colour picker, HEX input and live two-tone swatch. Server validation still decides accepted formats.
- The shared admin table now covers collections, brands, materials, colours, tags and labels. Their original CRUD actions, validations and permissions remain.

### Imports / phase 6 (partial)
- CSV selection and 5 MB local validation, clearer prepare/validate/review steps.
- Recent jobs presented in a denser table, retaining real status and record counts.
- Import detail displays review and outcome states, plus an explicit confirmation step before submitting the existing server action. The existing atomic commit service is unchanged.

### Checks / phase 7 (partial)
- Added `tests/unit/products/catalog-list-context.test.ts` and `tests/unit/products/variant-removal-policy.test.ts` (Vitest suites intended for local execution).
- Pure TypeScript runtime assertions were executed with Node type stripping: 12 checks passed for redirect protection and variant archive constraints.
- Modified/new TS/TSX files passed TypeScript parser checks. Internal aliased imports were checked for file resolution.
- **NOT VERIFIED:** Next.js build, complete `tsc --noEmit`, lint, Vitest runner, database integration tests, Playwright end-to-end tests, browser screenshots. In the provided sandbox, `node_modules` contains package directories but the Next.js/Prisma/Vitest executables and package files are missing; `npm run typecheck` stops at `prisma: not found`.

## Still needed before production use

1. Install dependencies from `package-lock.json` (`npm ci`) on the local project and run typecheck, lint, build and the two new Vitest tests.
2. Execute isolated **database-backed** CRUD and integrity tests for product create/update/archive/restore, variant prices and SKU uniqueness, inventory/stock-in, purchases and reservations, concurrent writes and audit log rollback. Run against a throwaway test database, **not production**.
3. Add Playwright coverage of all Catalog pages, including small screens, keyboard access, modal confirmations, light/dark mode and unsaved-change behaviour. The current browser-navigation warning is best-effort, not a router-level blocker.
4. Finish workflow gaps: complete collection product-association management, safe low-stock filtering and appropriate server-backed sort options, deeper category hierarchy usability, batch import negative/concurrent tests and remaining field-level validation edge cases.
5. Test revised variant-removal safeguards against historical order/purchase records in the real schema. If legacy rows contain invalid inventory references, establish a data remediation plan before deployment.
6. Do not call this catalog production-certified until the complete build and all relevant unit/integration/E2E suites pass.

## Apply and verify

Extract the patch into the root of your **latest** working Crafty project (back it up first), or extract the complete source into a fresh directory. No new dependency or migration was introduced.

```powershell
npm ci
npm run db:validate
npm run db:generate
npm run typecheck
npm run lint
npx vitest run tests/unit/products
npm run build
```

Run integration tests only with a configured disposable test database. Do not run database reset, seed or deletion commands against production.

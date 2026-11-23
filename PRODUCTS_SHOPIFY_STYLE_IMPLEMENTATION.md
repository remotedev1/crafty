# Crafty Products — Shopify-inspired admin UI implementation (17 November 2026)

## Source and scope

Base: `Crafty-Stock-In-Updated-Complete-Source.zip` supplied in the conversation. This is an incremental product-administration update; the previous Auth, Account, Catalog, Operations, and Goods Receipt work remains intact.

## Implemented in this pass

- Reorganized `/admin/products/new` and `/admin/products/[id]/edit` into responsive ~70/30 main/side columns. Product information, copy, ImageKit media, variant pricing, measurements and SEO are in the main column. Publishing status, scheduled publication, featured/made-to-order flags, primary category/brand, taxonomy and read-only metadata are in the side column.
- Converted taxonomy groups into accessible, compact disclosures. All original form `name` keys and server actions remain unchanged.
- Added status shortcuts on `/admin/products` with live counts. The Archived shortcut includes archived records automatically.
- Added server-side Brand and calculated stock-availability filtering; stock availability uses Prisma's **onHand > reserved** comparison. Extended sort options to created date; search remains server-backed with a 450-ms debounce. Search/filter/sort/archived state survives pagination, and returns to the filtered list after product creation or editing.
- Added an additive variant combination planner (sizes plus optional colours) with deduplication, SKU collision handling, and a limit of 100 variants per product. Existing variants and their IDs are not automatically replaced or removed.
- Added searchable, collapsible variant rows and bulk selling-price editing with confirmation, compare-at protection and a separate product-save step.
- Displayed read-only inventory quantities for existing variants (on-hand, reserved, calculated available) with links to the existing stock history and Stock In workflow.
- Corrected premature clearing of the unsaved-changes warning on submit. Form values remain dirty until the server action navigates after successful persistence.
- Added strict-typed pure planner and Vitest unit tests for combinations, duplicate prevention, SKU suffixes and limits.

## Intentionally preserved

- Better Auth role/permission gates, product server actions, Prisma relationships, audit logging, transactional product/variant synchronization, ImageKit uploads and inventory ledger.
- Product/variant identifiers, version checks and purchase/sale dependency protections.
- Existing media reordering, replacement, removal, and individual variant image editing.
- Database schema and package dependencies (neither modified).

## Verification completed in this environment

- TypeScript transpilation/syntax checks for the changed TS and TSX files: passed.
- Internal `@/` source import resolution checks: passed.
- Standalone strict TypeScript typecheck of the pure combination planner: passed (0 diagnostics).
- Nine focused runtime/source assertions: passed (combination generation, duplicate handling, SKU collisions, limits, and form structure).
- ZIP archive integrity checks: passed.

## Validation still required

The local `node_modules` tree is incomplete; `next`, `react`, `vitest` and other project dependencies are absent. Consequently **full application typechecking, Next.js build, Vitest and Playwright could not be run here**. Database-backed queries and transaction behaviour also have not been exercised against PostgreSQL.

On a working copy with dependencies and a safe development/test PostgreSQL database, run:

```sh
npm ci
npm run db:generate
npm run typecheck
npm run test:unit
npm run test:integration
npm run build
npm run test:e2e
```

Priority manual/E2E checks:
1. Product list search, brand/stock/status/category filters, all sort orders, pagination and archived view.
2. Create product with images and variants; ensure successful redirect preserves the previous filtered list.
3. Edit product and verify original variant IDs, order history, inventory and audit logs remain unchanged where they should.
4. Generate size/colour combinations; verify duplicate combinations are skipped, prices must be entered and conflicting SKUs are rejected.
5. Apply bulk price updates; test compare-at constraints and cancel/unsaved warnings.
6. Check ImageKit upload, gallery reordering, error feedback, and linked variant image screen.
7. Check the page on mobile/tablet/desktop and in dark/light modes, including keyboard operation.

## Deferred from the full brief

- Product sorting by calculated **variant price** (not safely expressible as a trivial Prisma Product `orderBy`; needs a purpose-built query and database regression tests).
- Drag-and-drop media ordering (existing reliable move controls retained).
- Exhaustive product transaction, database integration and Playwright coverage.
- Product-level cost/price fields not in the schema (pricing remains variant-specific).

**Production readiness:** Not certified. Run the above application and database tests before deployment.

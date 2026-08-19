# Crafty Remediation Status

Source baseline: `craftyv1(1).zip`

## Baseline protection

- Original test files in uploaded ZIP: **81**
- Original test files modified: **0**
- New regression/contract test files added: **14**
- Existing tests remain protected and unchanged.

## High-severity fixes completed

### PAY-001 — PhonePe webhook retry recovery
**Status: FIXED**
- Failed verified webhook processing remains retryable.
- Active processing claims prevent concurrent duplicate processing.
- Stale claims recover after a lease.
- Added DB regression coverage.

### CHECKOUT-001 — Checkout catalogue freshness
**Status: FIXED**
- Product/variant state and authoritative price are revalidated inside the serializable checkout transaction.
- Catalogue rows are locked before reservation.
- Stale catalogue state fails before order/reservation creation.

### AUTHZ-001 — Stale governance actor privileges
**Status: FIXED**
- Sensitive user/role mutations reload and lock the actor's current account/roles inside the transaction.
- Stale SUPER_ADMIN snapshots cannot authorize protected operations.

### CAT-001 — Concurrent category move integrity
**Status: FIXED**
- Category structural moves use the high-contention serializable transaction helper.
- Moving category and descendants are locked.
- Descendant version checks prevent stale subtree path rewrites.

### PROD-001 / PROD-002 — Variant resurrection on restore
**Status: FIXED**
- Single and bulk restore use archive timestamp provenance.
- Variants intentionally removed before product archive remain archived.

### PROD-003 — Bulk restore changes default variant
**Status: FIXED AS PART OF PROD-002**
- Bulk archive no longer destroys the original `isDefault` state.
- Restore no longer assigns an arbitrary first variant as default.

### RES-001 — Payment completion vs reservation expiry
**Status: FIXED**
- PostgreSQL time is the authoritative expiry clock inside payment finalization.
- A payment after expiry deterministically leaves the order expired, releases reservation stock, records payment completion, creates no sale, and requires refund.

### CONC-001 — Concurrent online refund provider submission
**Status: FIXED**
- Refund provider submission is database single-flight.
- Only the winning CREATED/FAILED -> PENDING claim calls `refundPayment`.
- Concurrent callers reconcile through provider status.
- Added an 8-request concurrency regression test requiring one provider submission.

### OPS-001 — Broken `ci:quality`
**Status: FIXED**
- Added the missing `test:business` npm script using the repository's existing live business test runner.
- Added a contract test validating all `npm run` references in `ci:quality`.

### OPS-002 / RES-002 — Missing production reservation scheduler
**Status: FIXED FOR DOCUMENTED DOCKER DEPLOYMENT**
- Added recurring `reservation-expirer` service to production Compose.
- Uses the same production env file and protected bearer secret.
- Waits for readiness and continues sweeping after transient failures.

## Reclassified high finding

### SALES-001 — Generic partial returns on WEBSITE sales
**Status: RECLASSIFIED — CURRENT BUSINESS CONTRACT**
- During remediation an existing protected integration test was found that explicitly supports a manual partial return on a WEBSITE sale and then refunds only the remaining paid amount through the online refund flow.
- The proposed blanket WEBSITE-return rejection was therefore reverted.
- No existing test was changed.
- This is now a business-policy decision, not a code defect to force against the current contract.

## Medium / medium-high fixes completed

### SEC-001 — Process-local enquiry/review upload throttling
**Status: FIXED**
- Public enquiry, enquiry-upload and review-upload throttling now use shared PostgreSQL buckets.
- Keys are SHA-256 hashed before persistence.
- Atomic counting works across replicas/restarts.

### ANALYTICS-001 — Client-controlled analytics throttling
**Status: FIXED**
- Production analytics routes use shared PostgreSQL-backed throttling.
- Trusted server identity is preferred where available.
- A separate global endpoint ceiling prevents unlimited session-ID rotation bypass.

### MEDIA-001 — Malformed admin media URL
**Status: FIXED**
- Malformed URLs return controlled validation errors instead of escaping URL-constructor exceptions.

### MEDIA-002 — Client-authoritative media metadata
**Status: FIXED**
- Admin media sync verifies `fileId` against ImageKit.
- Persisted name, URL, path, dimensions, MIME/size and tags come from authoritative ImageKit metadata, not the browser payload.

### CAT-002 — Weaker category transaction strategy
**Status: FIXED AS PART OF CAT-001**
- Structural category updates now use the hardened serializable retry strategy.

### ARCH-001 — Duplicated publishability business rules
**Status: FIXED**
- Added one canonical product publishability policy.
- Normal and bulk product publishing now use the same required-field rule.

### SALES-002 — Returned-unit reporting inconsistency
**Status: FIXED**
- Sales report summary, daily units and top-product units consistently use net fulfilled units (`fulfilled - returned`).

### ENQ-001 — Enquiry attachment metadata trust
**Status: FIXED**
- Enquiry attachments are re-verified against ImageKit before persistence.
- Only assets from the enquiry folder carrying the enquiry tag are accepted.
- Persisted attachment metadata is authoritative ImageKit metadata.
- Enquiry product eligibility also now matches scheduled-publication storefront semantics.

### REVIEW-001 — Review image metadata trust
**Status: FIXED**
- Review images are re-verified against ImageKit.
- Only assets from the review folder carrying the review tag are accepted.
- Persisted metadata is authoritative.
- Malformed image URLs now fail cleanly.

### ERROR-001 — Arbitrary client error metadata / PII risk
**Status: FIXED**
- Client error metadata is now allowlisted to the fields actually emitted by the browser error collector (`filename`, `line`, `column`).
- Arbitrary form/customer payload metadata is no longer accepted for persistence.

### OPS-003 — Reservation-expiry backlog handling
**Status: FIXED AS PART OF OPS-002**
- The recurring scheduler repeatedly processes bounded batches, allowing backlog to drain instead of relying on a one-shot sweep.

### OPS-004 — Cron secret outside typed environment contract
**Status: FIXED**
- `COMMERCE_CRON_SECRET` and sweep interval are part of typed server environment configuration.
- Production startup requires the cron secret.
- Expiry API reads the typed configuration instead of raw `process.env`.

### AUTH-001 — Explicit origin defense for session revocation
**Status: FIXED**
- Session revocation now applies Crafty's explicit same-origin policy in addition to framework protections.
- Host/proxy handling is aligned with Crafty's existing local/demo/trusted-proxy behavior.

### AUTH-002 — Bootstrap overwrites customized system-role permissions
**Status: FIXED WITHOUT BREAKING EXISTING ROLE GOVERNANCE**
- Existing Super Admin capability to customize non-SUPER_ADMIN system roles is preserved.
- Authorization bootstrap now seeds default permissions only when a system role is first created.
- Existing role permission customizations are no longer deleted/rebuilt on later bootstrap runs.

## Additional hardening introduced

- Authoritative ImageKit asset verification helper.
- Canonical product publishability policy.
- Shared DB-backed rate-limit storage and migration.
- Scheduled-product eligibility consistency for enquiries.

## Verification status

- Original tests hash comparison: **PASS — 81/81 unchanged**
- New tests added: **14**
- Production Compose YAML parse: **PASS**
- Static/source invariant checks: **PASS**
- Full Vitest execution: **BLOCKED in this workspace**
- Full project TypeScript check: **BLOCKED by missing installed dependencies/generated Prisma client in uploaded ZIP**

A global `tsc` invocation was attempted. Its output is dominated by missing `next`, React, Node typings and generated Prisma types because `node_modules` is not present. No runtime/typecheck PASS is claimed.

## Remaining low-priority / policy work

- `DOC-001` stale package/project description (low severity).
- SALES-001 only if the business decides WEBSITE sales must never permit manual partial return before provider refund.

## New Playwright E2E regression layer

Status: ADDED

New E2E specs:
- `tests/e2e/specs/regression/checkout-freshness.spec.ts`
- `tests/e2e/specs/regression/expired-payment.spec.ts`
- `tests/e2e/specs/regression/product-restore-provenance.spec.ts`

Coverage:
- Customer checkout persists the latest authoritative variant price.
- A payment completed after reservation expiry remains expired, releases reserved stock, and creates no sale.
- Admin archive/restore does not resurrect a variant that was intentionally removed before product archive, and the original default variant remains default.

Command:
`npm run test:e2e:regression`

Notes:
- These Playwright tests complement the lower-level DB concurrency tests; they do not attempt to duplicate every race inside the browser.
- Existing E2E specs were not modified.


## Business-suite follow-up: Part 8 / Part 12

### Sale financial arithmetic
Status: FIXED
- WEBSITE sale finalization now folds order shipping into Sale.subtotalInPaise because Sale has no separate shipping field.
- This preserves the Sale invariant: total = subtotal - discount + tax while keeping the order/provider total unchanged.

### Demo finalized-order integrity
Status: FIXED IN SEED/RECONCILIATION
- Demo seed now idempotently repairs legacy sale arithmetic.
- Finalized ORD-DEMO orders receive coherent WEBSITE sale linkage, sale items, exact-once SALE_OUT history, and reservation CONSUME history.
- Re-running the demo seed repairs existing demo rows that were created by the earlier incomplete seed.

### High-contention checkout stress
Status: HARDENED
- Checkout catalogue freshness uses compatible FOR SHARE locks so concurrent checkouts do not serialize on product/variant rows while catalogue writes remain blocked during validation.
- High-contention transaction acquisition/timeout budgets were increased for remote Neon execution without changing the existing tests.

Recommended after replacing the project files:
1. `npm run db:seed:demo` (repairs existing demo data)
2. `npm run test:business`

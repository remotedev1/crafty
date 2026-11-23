# Transaction Hardening Pass

## Scope completed

This pass strengthens the existing commerce architecture rather than redesigning it.

### 1. Database-enforced invariants

Migration `20260821010000_transaction_hardening` adds validated PostgreSQL constraints for:

- `0 <= reserved <= onHand`.
- Non-negative reorder/target stock.
- Stock movement arithmetic: `balanceBefore + quantityDelta = balanceAfter`.
- Reservation movement arithmetic: `reservedBefore + quantityDelta = reservedAfter`.
- Positive online order quantities and exact line arithmetic.
- Non-negative/reconciling online order totals.
- Positive payment/refund amounts.
- Sale monetary invariants.
- Sale item reservation/fulfil/return quantity invariants.
- Return line split/refund invariants.

The constraints are added `NOT VALID` and then explicitly validated so migration deployment stops on corrupt historical data instead of grandfathering it.

### 2. Explicit online reservation ownership

`InventoryReservationMovement` now has `orderId` and an `OnlineOrder` relation.

Historical online reservation rows are backfilled from deterministic `online-order-*` idempotency keys.

Checkout release and consume now calculate the order's net reservation directly from its reservation ledger. Aggregate `inventory_item.reserved` is no longer enough to authorize a release/consume.

A unique partial database index prevents more than one RESERVE / RELEASE / CONSUME phase for the same online order + inventory item.

### 3. Exact-once physical stock ownership

`InventoryMovement` now has `orderId` for online stock-out/refund-restock movements.

Historical online stock movements are backfilled from deterministic idempotency keys.

A unique partial database index prevents duplicate physical online stock movements for the same order + inventory item + movement type even if a future bug changes the idempotency string.

### 4. Guarded writes

Reserve/release/consume inventory updates now include defensive SQL predicates and verify the affected row count. A write aborts if the expected invariant no longer holds.

### 5. Late-payment reconciliation

`OnlineOrder` now records:

- `paymentReconciliationRequiredAt`
- `paymentReconciliationResolvedAt`

A provider success arriving after expiry/cancellation/payment failure:

- does not consume somebody else's inventory;
- marks the payment completed;
- marks the order for reconciliation;
- records only one reconciliation event across provider retries;
- emits `PAYMENT_RECONCILIATION_REQUIRED` through the existing webhook notification system after transaction commit.

A completed refund resolves the reconciliation marker.

`npm run db:check:payment-reconciliation` exits non-zero while unresolved reconciliation cases exist.

### 6. Certification cannot silently skip DB tests

`npm run test:integration` now uses `scripts/run-db-integration-tests.mjs`, which always sets `RUN_DB_INTEGRATION_TESTS=true`.

New gates:

- `npm run verify:transaction-hardening`
- `npm run db:preflight:transaction-hardening`
- `npm run test:transaction-hardening`
- `npm run db:check:payment-reconciliation`
- `npm run certify:transactions`

### 7. New/extended tests

Added `tests/integration/business/transaction-hardening.integration.test.ts` covering:

- DB rejection of `reserved > onHand`.
- DB rejection of invalid movement arithmetic.
- Two orders sharing one inventory aggregate, cancelling one releases only its own reservation.
- DB rejection of a second RESERVE business phase with a different idempotency key.

Extended payment-after-expiry coverage to verify:

- reconciliation marker is set;
- repeated provider completion creates only one reconciliation event.

Extended Part 12 final integrity audit to verify:

- online movements have explicit order ownership;
- terminal orders retain zero net reservation;
- late paid closed orders are marked for reconciliation;
- refunded reconciliation cases are resolved.

## Verification performed in this environment

PASS:

- `node scripts/verify-transaction-hardening.mjs` — 18/18 checks.
- Repository alias import scan — 0 missing `@/...` imports.
- TypeScript compiler diagnostic filter showed no diagnostics in the changed commerce/hardening files.
- JS runner syntax checks passed.

Environment limitation:

The supplied archive did not include `node_modules`. A clean `npm ci` was attempted but did not complete in the execution environment, so Prisma validation/generation and DB-backed Vitest execution are not claimed as passed here.

## Recommended deployment/test sequence

Before applying to a valuable database, take a backup.

```bash
npm ci
npm run db:validate
npm run db:generate
npm run db:preflight:transaction-hardening
npm run db:deploy:test
npm run db:repair:test
npm run test:transaction-hardening
npm run test:integration
npm run db:check:payment-reconciliation
npm run lint
npm run typecheck
npm run build
```

After those pass on the test database, run the equivalent production backup + `npm run db:deploy` flow.

## Important migration behavior

If the preflight or migration reports invalid historical commerce rows, do not bypass the constraint. Repair the data first. The hardening is intentionally fail-closed.

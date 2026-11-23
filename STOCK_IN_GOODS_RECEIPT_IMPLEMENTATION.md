# Crafty — Dedicated Stock In / Goods Receipt

## New admin location

- Route: `/admin/inventory/stock-in`
- Sidebar: **Operations → Stock In** (visible with `inventory.manage` permission)
- Entry points: admin dashboard shortcuts, Inventory listing **+ Stock In**, and the **+ Receive stock** button on a specific variant.

## Receiving stock

1. Open **Operations → Stock In**.
2. Search for a product by name, variant, SKU, or barcode (at least two characters).
3. Click **Add** for each correct variant; the same variant cannot be added twice.
4. Enter the received quantity (positive whole units) and optional unit cost in rupees for each variant.
5. Enter optional supplier/source, invoice/reference, and receipt note. If no reference is supplied, Crafty generates a reference from the receipt token.
6. Click **Review receipt**. Check each variant, quantity and cost before posting.
7. Click **Confirm & post stock**. On success, review the receipt summary or visit **Movement history**.

## Data and safety

- This feature extends the existing `InventoryItem` balances and append-only `InventoryMovement` ledger; **no Prisma schema migration** and **no new package dependency**.
- All receipt lines are committed in **one database transaction**. A missing, archived, or overflowing variant aborts the entire receipt.
- Stock records are locked in variant-ID order. Transactions for the same receipt token are also serialized with a PostgreSQL advisory lock.
- Each movement has its own unique `idempotencyKey`. Resending an identical posted receipt is a no-op and returns a success message. Attempts to reuse a token with changed lines are rejected.
- All movements create audit log entries associated with the operator. Existing inventory snapshots, reservations, product prices, and order logic are preserved.
- Receipt unit cost is stored on the **movement ledger**. This screen does *not* update the product's canonical cost/price, create a supplier database record, or book financial accounts. Supplier/source appears in the ledger note and audit metadata. To create a full procurement/PO workflow, that should be a separate approved feature.
- Positive quantities and unit costs, duplicate variants, maximum 50 lines, payload size, references, permissions and server-side values are validated before writing.
- The UI handles server-reported errors; balances and inventory summary paths are revalidated after posting.

## Validation completed here

- 14 TS/TSX source/test files checked with the TypeScript transpiler (syntax only).
- 19 focused executable smoke checks passed for input validation, idempotency-key format, navigation permission and transactional code checks.
- 5 simulated transaction scenarios passed: multi-line posting, identical retry, changed retry, missing variant rollback, and overflow rollback.
- Changed source imports and ZIP archive integrity checked.

### Still required locally

The available extracted `node_modules` folder does not contain the installed Next.js/Vitest packages and there is no live database connected in this environment. **Full typecheck, Next.js build, Vitest, PostgreSQL integration, and Playwright UI tests were not run or certified.**

After applying the patch against the latest Operations-redesigned Crafty version, on your own configured development database run:

```bash
npm ci
npm run db:generate
npm run typecheck
npm run test:unit -- tests/unit/inventory/stock-receipt-validation.test.ts
npm run build
```

### Recommended manual validation (development database)

- A user without `inventory.manage` cannot open Stock In or post receipts.
- Search by product name, SKU, and barcode; choose the correct variant.
- Receive 2 different variants together, confirm both balances and matching ledger entries.
- Repeat the exact same submitted receipt token (e.g. simulate a retry after a timeout): quantity must not increase twice.
- Reject zero, negative, decimal, duplicate, or excessive quantities and invalid money.
- Include an inactive/deleted or missing variant: no line should post.
- Receive stock while a separate sale/checkout is updating another shared variant; confirm balances never become invalid.
- Test on mobile, desktop, light theme, and dark theme.

## Files included

- New `src/app/admin/inventory/stock-in/page.tsx`
- New `src/modules/inventory/stock-in/{actions,service,constants,validation,stock-in-editor}.ts(x)`
- New `tests/unit/inventory/stock-receipt-validation.test.ts`
- Updated navigation, route authorization policy, admin dashboard, inventory listing/detail, breadcrumbs, and system documentation.

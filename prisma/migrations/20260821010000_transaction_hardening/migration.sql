-- Transaction hardening: database-enforced balances and explicit online-order reservation ownership.

ALTER TABLE "inventory_reservation_movement"
  ADD COLUMN IF NOT EXISTS "orderId" TEXT;

-- Backfill historical online-order reservation movements from their deterministic idempotency keys.
UPDATE "inventory_reservation_movement" irm
SET "orderId" = split_part(irm."idempotencyKey", ':', 2)
WHERE irm."orderId" IS NULL
  AND irm."idempotencyKey" ~ '^online-order-(reserve|release|consume):[^:]+:[^:]+$'
  AND EXISTS (
    SELECT 1 FROM "online_order" oo
    WHERE oo."id" = split_part(irm."idempotencyKey", ':', 2)
  );

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'inventory_reservation_movement_orderId_fkey'
  ) THEN
    ALTER TABLE "inventory_reservation_movement"
      ADD CONSTRAINT "inventory_reservation_movement_orderId_fkey"
      FOREIGN KEY ("orderId") REFERENCES "online_order"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "inventory_reservation_movement_orderId_occurredAt_idx"
  ON "inventory_reservation_movement"("orderId", "occurredAt");

-- One reservation phase per online order + inventory item. Existing idempotency keys remain the
-- request-level exact-once guard; this index also protects the business identity at the DB layer.
CREATE UNIQUE INDEX IF NOT EXISTS "inventory_reservation_online_order_phase_uq"
  ON "inventory_reservation_movement"("orderId", "inventoryItemId", "type")
  WHERE "orderId" IS NOT NULL;

ALTER TABLE "inventory_movement"
  ADD COLUMN IF NOT EXISTS "orderId" TEXT;

UPDATE "inventory_movement" im
SET "orderId" = split_part(im."idempotencyKey", ':', 2)
WHERE im."orderId" IS NULL
  AND im."idempotencyKey" ~ '^online-order-(stock|refund-stock):[^:]+:[^:]+$'
  AND EXISTS (
    SELECT 1 FROM "online_order" oo
    WHERE oo."id" = split_part(im."idempotencyKey", ':', 2)
  );

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'inventory_movement_orderId_fkey'
  ) THEN
    ALTER TABLE "inventory_movement"
      ADD CONSTRAINT "inventory_movement_orderId_fkey"
      FOREIGN KEY ("orderId") REFERENCES "online_order"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "inventory_movement_orderId_occurredAt_idx"
  ON "inventory_movement"("orderId", "occurredAt");

CREATE UNIQUE INDEX IF NOT EXISTS "inventory_movement_online_order_phase_uq"
  ON "inventory_movement"("orderId", "inventoryItemId", "type")
  WHERE "orderId" IS NOT NULL;

-- Inventory aggregate invariants.
ALTER TABLE "inventory_item"
  ADD CONSTRAINT "inventory_item_onHand_nonnegative_ck" CHECK ("onHand" >= 0) NOT VALID,
  ADD CONSTRAINT "inventory_item_reserved_nonnegative_ck" CHECK ("reserved" >= 0) NOT VALID,
  ADD CONSTRAINT "inventory_item_reserved_le_onHand_ck" CHECK ("reserved" <= "onHand") NOT VALID,
  ADD CONSTRAINT "inventory_item_reorderPoint_nonnegative_ck" CHECK ("reorderPoint" >= 0) NOT VALID,
  ADD CONSTRAINT "inventory_item_targetStock_nonnegative_ck" CHECK ("targetStock" IS NULL OR "targetStock" >= 0) NOT VALID;

-- Ledger arithmetic must always reconcile.
ALTER TABLE "inventory_movement"
  ADD CONSTRAINT "inventory_movement_before_nonnegative_ck" CHECK ("balanceBefore" >= 0) NOT VALID,
  ADD CONSTRAINT "inventory_movement_after_nonnegative_ck" CHECK ("balanceAfter" >= 0) NOT VALID,
  ADD CONSTRAINT "inventory_movement_reconciles_ck" CHECK ("balanceBefore" + "quantityDelta" = "balanceAfter") NOT VALID;

ALTER TABLE "inventory_reservation_movement"
  ADD CONSTRAINT "inventory_reservation_before_nonnegative_ck" CHECK ("reservedBefore" >= 0) NOT VALID,
  ADD CONSTRAINT "inventory_reservation_after_nonnegative_ck" CHECK ("reservedAfter" >= 0) NOT VALID,
  ADD CONSTRAINT "inventory_reservation_reconciles_ck" CHECK ("reservedBefore" + "quantityDelta" = "reservedAfter") NOT VALID;

-- Commerce quantity/money invariants that should never rely solely on TypeScript validation.
ALTER TABLE "online_order_item"
  ADD CONSTRAINT "online_order_item_quantity_positive_ck" CHECK ("quantity" > 0) NOT VALID,
  ADD CONSTRAINT "online_order_item_unit_price_nonnegative_ck" CHECK ("unitPriceInPaise" >= 0) NOT VALID,
  ADD CONSTRAINT "online_order_item_line_total_ck" CHECK ("lineTotalInPaise" = "unitPriceInPaise" * "quantity") NOT VALID;

ALTER TABLE "online_order"
  ADD CONSTRAINT "online_order_subtotal_nonnegative_ck" CHECK ("subtotalInPaise" >= 0) NOT VALID,
  ADD CONSTRAINT "online_order_discount_nonnegative_ck" CHECK ("discountInPaise" >= 0) NOT VALID,
  ADD CONSTRAINT "online_order_shipping_nonnegative_ck" CHECK ("shippingInPaise" >= 0) NOT VALID,
  ADD CONSTRAINT "online_order_tax_nonnegative_ck" CHECK ("taxInPaise" >= 0) NOT VALID,
  ADD CONSTRAINT "online_order_total_nonnegative_ck" CHECK ("totalInPaise" >= 0) NOT VALID,
  ADD CONSTRAINT "online_order_discount_le_subtotal_ck" CHECK ("discountInPaise" <= "subtotalInPaise") NOT VALID,
  ADD CONSTRAINT "online_order_total_reconciles_ck" CHECK (
    "totalInPaise" = "subtotalInPaise" - "discountInPaise" + "shippingInPaise" + "taxInPaise"
  ) NOT VALID;

ALTER TABLE "sale"
  ADD CONSTRAINT "sale_subtotal_nonnegative_ck" CHECK ("subtotalInPaise" >= 0) NOT VALID,
  ADD CONSTRAINT "sale_discount_nonnegative_ck" CHECK ("discountInPaise" >= 0) NOT VALID,
  ADD CONSTRAINT "sale_tax_nonnegative_ck" CHECK ("taxInPaise" >= 0) NOT VALID,
  ADD CONSTRAINT "sale_total_nonnegative_ck" CHECK ("totalInPaise" >= 0) NOT VALID,
  ADD CONSTRAINT "sale_paid_nonnegative_ck" CHECK ("paidInPaise" >= 0) NOT VALID,
  ADD CONSTRAINT "sale_refunded_nonnegative_ck" CHECK ("refundedInPaise" >= 0) NOT VALID,
  ADD CONSTRAINT "sale_discount_le_subtotal_ck" CHECK ("discountInPaise" <= "subtotalInPaise") NOT VALID,
  ADD CONSTRAINT "sale_total_reconciles_ck" CHECK (
    "totalInPaise" = "subtotalInPaise" - "discountInPaise" + "taxInPaise"
  ) NOT VALID,
  ADD CONSTRAINT "sale_paid_le_total_ck" CHECK ("paidInPaise" <= "totalInPaise") NOT VALID,
  ADD CONSTRAINT "sale_refunded_le_paid_ck" CHECK ("refundedInPaise" <= "paidInPaise") NOT VALID;

ALTER TABLE "sale_item"
  ADD CONSTRAINT "sale_item_quantity_positive_ck" CHECK ("quantity" > 0) NOT VALID,
  ADD CONSTRAINT "sale_item_reserved_nonnegative_ck" CHECK ("reservedQuantity" >= 0) NOT VALID,
  ADD CONSTRAINT "sale_item_fulfilled_nonnegative_ck" CHECK ("fulfilledQuantity" >= 0) NOT VALID,
  ADD CONSTRAINT "sale_item_returned_nonnegative_ck" CHECK ("returnedQuantity" >= 0) NOT VALID,
  ADD CONSTRAINT "sale_item_reserved_le_quantity_ck" CHECK ("reservedQuantity" <= "quantity") NOT VALID,
  ADD CONSTRAINT "sale_item_fulfilled_le_quantity_ck" CHECK ("fulfilledQuantity" <= "quantity") NOT VALID,
  ADD CONSTRAINT "sale_item_returned_le_fulfilled_ck" CHECK ("returnedQuantity" <= "fulfilledQuantity") NOT VALID,
  ADD CONSTRAINT "sale_item_money_nonnegative_ck" CHECK (
    "unitPriceInPaise" >= 0 AND "discountInPaise" >= 0 AND "taxInPaise" >= 0 AND "lineTotalInPaise" >= 0
  ) NOT VALID;

ALTER TABLE "sale_return"
  ADD CONSTRAINT "sale_return_refund_nonnegative_ck" CHECK ("refundInPaise" >= 0) NOT VALID;

ALTER TABLE "sale_return_item"
  ADD CONSTRAINT "sale_return_item_quantity_positive_ck" CHECK ("quantity" > 0) NOT VALID,
  ADD CONSTRAINT "sale_return_item_restock_nonnegative_ck" CHECK ("restockQuantity" >= 0) NOT VALID,
  ADD CONSTRAINT "sale_return_item_damaged_nonnegative_ck" CHECK ("damagedQuantity" >= 0) NOT VALID,
  ADD CONSTRAINT "sale_return_item_split_ck" CHECK ("restockQuantity" + "damagedQuantity" = "quantity") NOT VALID,
  ADD CONSTRAINT "sale_return_item_refund_nonnegative_ck" CHECK (
    "unitRefundInPaise" >= 0 AND "lineRefundInPaise" >= 0
  ) NOT VALID;

ALTER TABLE "payment_attempt"
  ADD CONSTRAINT "payment_attempt_amount_positive_ck" CHECK ("amountInPaise" > 0) NOT VALID;

ALTER TABLE "payment_refund"
  ADD CONSTRAINT "payment_refund_amount_positive_ck" CHECK ("amountInPaise" > 0) NOT VALID;

-- VALIDATE separately so an invalid existing database fails deployment with a precise invariant name.
ALTER TABLE "inventory_item" VALIDATE CONSTRAINT "inventory_item_onHand_nonnegative_ck";
ALTER TABLE "inventory_item" VALIDATE CONSTRAINT "inventory_item_reserved_nonnegative_ck";
ALTER TABLE "inventory_item" VALIDATE CONSTRAINT "inventory_item_reserved_le_onHand_ck";
ALTER TABLE "inventory_item" VALIDATE CONSTRAINT "inventory_item_reorderPoint_nonnegative_ck";
ALTER TABLE "inventory_item" VALIDATE CONSTRAINT "inventory_item_targetStock_nonnegative_ck";
ALTER TABLE "inventory_movement" VALIDATE CONSTRAINT "inventory_movement_before_nonnegative_ck";
ALTER TABLE "inventory_movement" VALIDATE CONSTRAINT "inventory_movement_after_nonnegative_ck";
ALTER TABLE "inventory_movement" VALIDATE CONSTRAINT "inventory_movement_reconciles_ck";
ALTER TABLE "inventory_reservation_movement" VALIDATE CONSTRAINT "inventory_reservation_before_nonnegative_ck";
ALTER TABLE "inventory_reservation_movement" VALIDATE CONSTRAINT "inventory_reservation_after_nonnegative_ck";
ALTER TABLE "inventory_reservation_movement" VALIDATE CONSTRAINT "inventory_reservation_reconciles_ck";
ALTER TABLE "online_order_item" VALIDATE CONSTRAINT "online_order_item_quantity_positive_ck";
ALTER TABLE "online_order_item" VALIDATE CONSTRAINT "online_order_item_unit_price_nonnegative_ck";
ALTER TABLE "online_order_item" VALIDATE CONSTRAINT "online_order_item_line_total_ck";
ALTER TABLE "online_order" VALIDATE CONSTRAINT "online_order_subtotal_nonnegative_ck";
ALTER TABLE "online_order" VALIDATE CONSTRAINT "online_order_discount_nonnegative_ck";
ALTER TABLE "online_order" VALIDATE CONSTRAINT "online_order_shipping_nonnegative_ck";
ALTER TABLE "online_order" VALIDATE CONSTRAINT "online_order_tax_nonnegative_ck";
ALTER TABLE "online_order" VALIDATE CONSTRAINT "online_order_total_nonnegative_ck";
ALTER TABLE "online_order" VALIDATE CONSTRAINT "online_order_discount_le_subtotal_ck";
ALTER TABLE "online_order" VALIDATE CONSTRAINT "online_order_total_reconciles_ck";
ALTER TABLE "sale" VALIDATE CONSTRAINT "sale_subtotal_nonnegative_ck";
ALTER TABLE "sale" VALIDATE CONSTRAINT "sale_discount_nonnegative_ck";
ALTER TABLE "sale" VALIDATE CONSTRAINT "sale_tax_nonnegative_ck";
ALTER TABLE "sale" VALIDATE CONSTRAINT "sale_total_nonnegative_ck";
ALTER TABLE "sale" VALIDATE CONSTRAINT "sale_paid_nonnegative_ck";
ALTER TABLE "sale" VALIDATE CONSTRAINT "sale_refunded_nonnegative_ck";
ALTER TABLE "sale" VALIDATE CONSTRAINT "sale_discount_le_subtotal_ck";
ALTER TABLE "sale" VALIDATE CONSTRAINT "sale_total_reconciles_ck";
ALTER TABLE "sale" VALIDATE CONSTRAINT "sale_paid_le_total_ck";
ALTER TABLE "sale" VALIDATE CONSTRAINT "sale_refunded_le_paid_ck";
ALTER TABLE "sale_item" VALIDATE CONSTRAINT "sale_item_quantity_positive_ck";
ALTER TABLE "sale_item" VALIDATE CONSTRAINT "sale_item_reserved_nonnegative_ck";
ALTER TABLE "sale_item" VALIDATE CONSTRAINT "sale_item_fulfilled_nonnegative_ck";
ALTER TABLE "sale_item" VALIDATE CONSTRAINT "sale_item_returned_nonnegative_ck";
ALTER TABLE "sale_item" VALIDATE CONSTRAINT "sale_item_reserved_le_quantity_ck";
ALTER TABLE "sale_item" VALIDATE CONSTRAINT "sale_item_fulfilled_le_quantity_ck";
ALTER TABLE "sale_item" VALIDATE CONSTRAINT "sale_item_returned_le_fulfilled_ck";
ALTER TABLE "sale_item" VALIDATE CONSTRAINT "sale_item_money_nonnegative_ck";
ALTER TABLE "sale_return" VALIDATE CONSTRAINT "sale_return_refund_nonnegative_ck";
ALTER TABLE "sale_return_item" VALIDATE CONSTRAINT "sale_return_item_quantity_positive_ck";
ALTER TABLE "sale_return_item" VALIDATE CONSTRAINT "sale_return_item_restock_nonnegative_ck";
ALTER TABLE "sale_return_item" VALIDATE CONSTRAINT "sale_return_item_damaged_nonnegative_ck";
ALTER TABLE "sale_return_item" VALIDATE CONSTRAINT "sale_return_item_split_ck";
ALTER TABLE "sale_return_item" VALIDATE CONSTRAINT "sale_return_item_refund_nonnegative_ck";
ALTER TABLE "payment_attempt" VALIDATE CONSTRAINT "payment_attempt_amount_positive_ck";
ALTER TABLE "payment_refund" VALIDATE CONSTRAINT "payment_refund_amount_positive_ck";

ALTER TABLE "online_order"
  ADD COLUMN IF NOT EXISTS "paymentReconciliationRequiredAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "paymentReconciliationResolvedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "online_order_payment_reconciliation_idx"
  ON "online_order"("paymentReconciliationRequiredAt", "paymentReconciliationResolvedAt")
  WHERE "paymentReconciliationRequiredAt" IS NOT NULL;

ALTER TYPE "NotificationEventType" ADD VALUE IF NOT EXISTS 'PAYMENT_RECONCILIATION_REQUIRED';

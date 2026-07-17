-- Sales documents, stock reservations, completion, and returns.
ALTER TYPE "InventoryMovementType" ADD VALUE IF NOT EXISTS 'SALE_OUT';
ALTER TYPE "InventoryMovementType" ADD VALUE IF NOT EXISTS 'SALE_RETURN_IN';

CREATE TYPE "InventoryReservationMovementType" AS ENUM ('RESERVE', 'RELEASE', 'CONSUME');
CREATE TYPE "SaleStatus" AS ENUM (
  'DRAFT', 'RESERVED', 'COMPLETED', 'CANCELLED', 'PARTIALLY_RETURNED', 'RETURNED'
);
CREATE TYPE "SaleChannel" AS ENUM ('ADMIN', 'WHATSAPP', 'OFFLINE', 'OTHER');
CREATE TYPE "SalePaymentStatus" AS ENUM (
  'UNPAID', 'PARTIALLY_PAID', 'PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'
);
CREATE TYPE "SalePaymentMethod" AS ENUM ('CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'OTHER');
CREATE TYPE "SaleReturnStatus" AS ENUM ('COMPLETED');

CREATE TABLE "document_sequence" (
  "key" TEXT NOT NULL,
  "value" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "document_sequence_pkey" PRIMARY KEY ("key"),
  CONSTRAINT "document_sequence_value_check" CHECK ("value" >= 0)
);

CREATE TABLE "sale" (
  "id" TEXT NOT NULL,
  "saleNumber" TEXT NOT NULL,
  "status" "SaleStatus" NOT NULL DEFAULT 'DRAFT',
  "channel" "SaleChannel" NOT NULL DEFAULT 'ADMIN',
  "paymentStatus" "SalePaymentStatus" NOT NULL DEFAULT 'UNPAID',
  "paymentMethod" "SalePaymentMethod",
  "customerName" VARCHAR(160),
  "customerEmail" VARCHAR(320),
  "customerPhone" VARCHAR(40),
  "subtotalInPaise" INTEGER NOT NULL,
  "discountInPaise" INTEGER NOT NULL DEFAULT 0,
  "taxInPaise" INTEGER NOT NULL DEFAULT 0,
  "totalInPaise" INTEGER NOT NULL,
  "paidInPaise" INTEGER NOT NULL DEFAULT 0,
  "refundedInPaise" INTEGER NOT NULL DEFAULT 0,
  "notes" VARCHAR(2000),
  "version" INTEGER NOT NULL DEFAULT 1,
  "completedAt" TIMESTAMP(3),
  "cancelledAt" TIMESTAMP(3),
  "createdById" TEXT NOT NULL,
  "updatedById" TEXT,
  "completedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "sale_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sale_money_check" CHECK (
    "subtotalInPaise" >= 0 AND
    "discountInPaise" >= 0 AND
    "taxInPaise" >= 0 AND
    "totalInPaise" >= 0 AND
    "paidInPaise" >= 0 AND
    "refundedInPaise" >= 0 AND
    "discountInPaise" <= "subtotalInPaise" AND
    "totalInPaise" = "subtotalInPaise" - "discountInPaise" + "taxInPaise" AND
    "paidInPaise" <= "totalInPaise" AND
    "refundedInPaise" <= "paidInPaise"
  ),
  CONSTRAINT "sale_version_check" CHECK ("version" >= 1)
);

CREATE TABLE "sale_item" (
  "id" TEXT NOT NULL,
  "saleId" TEXT NOT NULL,
  "variantId" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL,
  "reservedQuantity" INTEGER NOT NULL DEFAULT 0,
  "fulfilledQuantity" INTEGER NOT NULL DEFAULT 0,
  "returnedQuantity" INTEGER NOT NULL DEFAULT 0,
  "unitPriceInPaise" INTEGER NOT NULL,
  "discountInPaise" INTEGER NOT NULL DEFAULT 0,
  "taxInPaise" INTEGER NOT NULL DEFAULT 0,
  "lineTotalInPaise" INTEGER NOT NULL,
  "skuSnapshot" TEXT NOT NULL,
  "productNameSnapshot" TEXT NOT NULL,
  "variantNameSnapshot" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "sale_item_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sale_item_quantities_check" CHECK (
    "quantity" > 0 AND
    "reservedQuantity" >= 0 AND
    "fulfilledQuantity" >= 0 AND
    "returnedQuantity" >= 0 AND
    "reservedQuantity" <= "quantity" AND
    "fulfilledQuantity" <= "quantity" AND
    "returnedQuantity" <= "fulfilledQuantity"
  ),
  CONSTRAINT "sale_item_money_check" CHECK (
    "unitPriceInPaise" >= 0 AND
    "discountInPaise" >= 0 AND
    "taxInPaise" >= 0 AND
    "lineTotalInPaise" >= 0
  )
);

CREATE TABLE "sale_return" (
  "id" TEXT NOT NULL,
  "returnNumber" TEXT NOT NULL,
  "saleId" TEXT NOT NULL,
  "status" "SaleReturnStatus" NOT NULL DEFAULT 'COMPLETED',
  "refundInPaise" INTEGER NOT NULL DEFAULT 0,
  "reason" VARCHAR(500),
  "notes" VARCHAR(2000),
  "processedById" TEXT NOT NULL,
  "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sale_return_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sale_return_refund_check" CHECK ("refundInPaise" >= 0)
);

CREATE TABLE "sale_return_item" (
  "id" TEXT NOT NULL,
  "returnId" TEXT NOT NULL,
  "saleItemId" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL,
  "restockQuantity" INTEGER NOT NULL DEFAULT 0,
  "damagedQuantity" INTEGER NOT NULL DEFAULT 0,
  "unitRefundInPaise" INTEGER NOT NULL,
  "lineRefundInPaise" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sale_return_item_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sale_return_item_quantity_check" CHECK (
    "quantity" > 0 AND
    "restockQuantity" >= 0 AND
    "damagedQuantity" >= 0 AND
    "restockQuantity" + "damagedQuantity" = "quantity"
  ),
  CONSTRAINT "sale_return_item_money_check" CHECK (
    "unitRefundInPaise" >= 0 AND "lineRefundInPaise" >= 0
  )
);

CREATE TABLE "inventory_reservation_movement" (
  "id" TEXT NOT NULL,
  "inventoryItemId" TEXT NOT NULL,
  "type" "InventoryReservationMovementType" NOT NULL,
  "quantityDelta" INTEGER NOT NULL,
  "reservedBefore" INTEGER NOT NULL,
  "reservedAfter" INTEGER NOT NULL,
  "saleId" TEXT,
  "saleItemId" TEXT,
  "reference" TEXT,
  "idempotencyKey" TEXT,
  "actorId" TEXT,
  "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "inventory_reservation_movement_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "inventory_reservation_delta_check" CHECK (
    ("type" = 'RESERVE' AND "quantityDelta" > 0) OR
    ("type" IN ('RELEASE', 'CONSUME') AND "quantityDelta" < 0)
  ),
  CONSTRAINT "inventory_reservation_balance_check" CHECK (
    "reservedBefore" >= 0 AND
    "reservedAfter" >= 0 AND
    "reservedAfter" = "reservedBefore" + "quantityDelta"
  )
);

CREATE UNIQUE INDEX "sale_saleNumber_key" ON "sale"("saleNumber");
CREATE INDEX "sale_status_createdAt_idx" ON "sale"("status", "createdAt");
CREATE INDEX "sale_paymentStatus_createdAt_idx" ON "sale"("paymentStatus", "createdAt");
CREATE INDEX "sale_customerEmail_idx" ON "sale"("customerEmail");
CREATE INDEX "sale_customerPhone_idx" ON "sale"("customerPhone");
CREATE INDEX "sale_completedAt_idx" ON "sale"("completedAt");
CREATE UNIQUE INDEX "sale_item_saleId_variantId_key" ON "sale_item"("saleId", "variantId");
CREATE INDEX "sale_item_variantId_createdAt_idx" ON "sale_item"("variantId", "createdAt");
CREATE INDEX "sale_item_saleId_idx" ON "sale_item"("saleId");
CREATE UNIQUE INDEX "sale_return_returnNumber_key" ON "sale_return"("returnNumber");
CREATE INDEX "sale_return_saleId_processedAt_idx" ON "sale_return"("saleId", "processedAt");
CREATE INDEX "sale_return_processedById_processedAt_idx" ON "sale_return"("processedById", "processedAt");
CREATE UNIQUE INDEX "sale_return_item_returnId_saleItemId_key" ON "sale_return_item"("returnId", "saleItemId");
CREATE INDEX "sale_return_item_saleItemId_idx" ON "sale_return_item"("saleItemId");
CREATE UNIQUE INDEX "inventory_reservation_movement_idempotencyKey_key" ON "inventory_reservation_movement"("idempotencyKey");
CREATE INDEX "inventory_reservation_movement_inventoryItemId_occurredAt_idx" ON "inventory_reservation_movement"("inventoryItemId", "occurredAt");
CREATE INDEX "inventory_reservation_movement_saleId_occurredAt_idx" ON "inventory_reservation_movement"("saleId", "occurredAt");
CREATE INDEX "inventory_reservation_movement_saleItemId_idx" ON "inventory_reservation_movement"("saleItemId");
CREATE INDEX "inventory_reservation_movement_actorId_occurredAt_idx" ON "inventory_reservation_movement"("actorId", "occurredAt");

ALTER TABLE "sale" ADD CONSTRAINT "sale_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "sale" ADD CONSTRAINT "sale_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "sale" ADD CONSTRAINT "sale_completedById_fkey" FOREIGN KEY ("completedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "sale_item" ADD CONSTRAINT "sale_item_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sale"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sale_item" ADD CONSTRAINT "sale_item_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "sale_return" ADD CONSTRAINT "sale_return_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "sale_return" ADD CONSTRAINT "sale_return_processedById_fkey" FOREIGN KEY ("processedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "sale_return_item" ADD CONSTRAINT "sale_return_item_returnId_fkey" FOREIGN KEY ("returnId") REFERENCES "sale_return"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sale_return_item" ADD CONSTRAINT "sale_return_item_saleItemId_fkey" FOREIGN KEY ("saleItemId") REFERENCES "sale_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "inventory_reservation_movement" ADD CONSTRAINT "inventory_reservation_movement_inventoryItemId_fkey" FOREIGN KEY ("inventoryItemId") REFERENCES "inventory_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "inventory_reservation_movement" ADD CONSTRAINT "inventory_reservation_movement_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "inventory_reservation_movement" ADD CONSTRAINT "inventory_reservation_movement_saleItemId_fkey" FOREIGN KEY ("saleItemId") REFERENCES "sale_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "inventory_reservation_movement" ADD CONSTRAINT "inventory_reservation_movement_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Reservation movements are append-only, matching the stock movement ledger.
CREATE OR REPLACE FUNCTION prevent_inventory_reservation_movement_mutation()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'inventory_reservation_movement is append-only; create a compensating movement instead';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER inventory_reservation_movement_no_update
BEFORE UPDATE ON "inventory_reservation_movement"
FOR EACH ROW EXECUTE FUNCTION prevent_inventory_reservation_movement_mutation();

CREATE TRIGGER inventory_reservation_movement_no_delete
BEFORE DELETE ON "inventory_reservation_movement"
FOR EACH ROW EXECUTE FUNCTION prevent_inventory_reservation_movement_mutation();

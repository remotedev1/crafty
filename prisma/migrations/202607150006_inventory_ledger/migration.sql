-- Single-warehouse immutable inventory ledger.
CREATE TYPE "InventoryMovementType" AS ENUM (
  'INITIAL_STOCK',
  'STOCK_IN',
  'STOCK_OUT',
  'ADJUSTMENT_IN',
  'ADJUSTMENT_OUT',
  'DAMAGE',
  'RETURN_IN'
);

CREATE TABLE "inventory_item" (
  "id" TEXT NOT NULL,
  "variantId" TEXT NOT NULL,
  "onHand" INTEGER NOT NULL DEFAULT 0,
  "reserved" INTEGER NOT NULL DEFAULT 0,
  "reorderPoint" INTEGER NOT NULL DEFAULT 0,
  "targetStock" INTEGER,
  "version" INTEGER NOT NULL DEFAULT 1,
  "lastMovementAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "inventory_item_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "inventory_item_quantities_check" CHECK (
    "onHand" >= 0 AND
    "reserved" >= 0 AND
    "reserved" <= "onHand" AND
    "reorderPoint" >= 0 AND
    ("targetStock" IS NULL OR "targetStock" >= "reorderPoint") AND
    "version" >= 1
  )
);

CREATE TABLE "inventory_movement" (
  "id" TEXT NOT NULL,
  "inventoryItemId" TEXT NOT NULL,
  "type" "InventoryMovementType" NOT NULL,
  "quantityDelta" INTEGER NOT NULL,
  "balanceBefore" INTEGER NOT NULL,
  "balanceAfter" INTEGER NOT NULL,
  "unitCostInPaise" INTEGER,
  "reference" TEXT,
  "note" VARCHAR(1000),
  "idempotencyKey" TEXT,
  "actorId" TEXT,
  "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "inventory_movement_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "inventory_movement_delta_check" CHECK ("quantityDelta" <> 0),
  CONSTRAINT "inventory_movement_balance_check" CHECK (
    "balanceBefore" >= 0 AND
    "balanceAfter" >= 0 AND
    "balanceAfter" = "balanceBefore" + "quantityDelta"
  ),
  CONSTRAINT "inventory_movement_cost_check" CHECK (
    "unitCostInPaise" IS NULL OR "unitCostInPaise" >= 0
  )
);

CREATE UNIQUE INDEX "inventory_item_variantId_key" ON "inventory_item"("variantId");
CREATE INDEX "inventory_item_onHand_reorderPoint_idx" ON "inventory_item"("onHand", "reorderPoint");
CREATE INDEX "inventory_item_lastMovementAt_idx" ON "inventory_item"("lastMovementAt");
CREATE UNIQUE INDEX "inventory_movement_idempotencyKey_key" ON "inventory_movement"("idempotencyKey");
CREATE INDEX "inventory_movement_inventoryItemId_occurredAt_idx" ON "inventory_movement"("inventoryItemId", "occurredAt");
CREATE INDEX "inventory_movement_type_occurredAt_idx" ON "inventory_movement"("type", "occurredAt");
CREATE INDEX "inventory_movement_actorId_occurredAt_idx" ON "inventory_movement"("actorId", "occurredAt");
CREATE INDEX "inventory_movement_reference_idx" ON "inventory_movement"("reference");

ALTER TABLE "inventory_item"
  ADD CONSTRAINT "inventory_item_variantId_fkey"
  FOREIGN KEY ("variantId") REFERENCES "product_variant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "inventory_movement"
  ADD CONSTRAINT "inventory_movement_inventoryItemId_fkey"
  FOREIGN KEY ("inventoryItemId") REFERENCES "inventory_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "inventory_movement"
  ADD CONSTRAINT "inventory_movement_actorId_fkey"
  FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Every existing variant receives one stock balance row.
INSERT INTO "inventory_item" (
  "id", "variantId", "onHand", "reserved", "reorderPoint", "version", "createdAt", "updatedAt"
)
SELECT
  'inventory_' || "id",
  "id",
  0,
  0,
  0,
  1,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "product_variant"
ON CONFLICT ("variantId") DO NOTHING;

-- Ledger rows are append-only. Corrections must be represented by compensating movements.
CREATE OR REPLACE FUNCTION prevent_inventory_movement_mutation()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'inventory_movement is append-only; create a compensating movement instead';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER inventory_movement_no_update
BEFORE UPDATE ON "inventory_movement"
FOR EACH ROW EXECUTE FUNCTION prevent_inventory_movement_mutation();

CREATE TRIGGER inventory_movement_no_delete
BEFORE DELETE ON "inventory_movement"
FOR EACH ROW EXECUTE FUNCTION prevent_inventory_movement_mutation();

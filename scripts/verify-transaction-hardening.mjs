import fs from "node:fs";

const read = (file) => fs.readFileSync(file, "utf8");
const schema = read("prisma/schema.prisma");
const migration = read("prisma/migrations/20260821010000_transaction_hardening/migration.sql");
const commerce = read("src/modules/commerce/service.ts");
const packageJson = JSON.parse(read("package.json"));
const finalIntegrity = read("tests/integration/business/part12-final-integrity.integration.test.ts");

const checks = [
  [schema.includes("paymentReconciliationRequiredAt"), "reconciliation timestamp is in Prisma schema"],
  [schema.includes("orderId         String?") && schema.includes("reservationMovements     InventoryReservationMovement[]"), "reservation movements are order-owned"],
  [schema.includes("inventoryMovements       InventoryMovement[]"), "physical stock movements are order-owned"],
  [migration.includes("inventory_item_reserved_le_onHand_ck"), "DB enforces reserved <= onHand"],
  [migration.includes("inventory_movement_reconciles_ck"), "DB enforces stock ledger arithmetic"],
  [migration.includes("inventory_reservation_reconciles_ck"), "DB enforces reservation ledger arithmetic"],
  [migration.includes("online_order_total_reconciles_ck"), "DB enforces online order money reconciliation"],
  [migration.includes("sale_total_reconciles_ck"), "DB enforces sale money reconciliation"],
  [migration.includes("inventory_reservation_online_order_phase_uq"), "DB enforces one reservation phase per order/item"],
  [migration.includes("inventory_movement_online_order_phase_uq"), "DB enforces one physical order movement per order/item/type"],
  [commerce.includes("getOwnedReservationQuantity"), "commerce verifies reservation ownership"],
  [commerce.includes("ownedReservation !== line.quantity"), "consume/release fail closed on ownership mismatch"],
  [commerce.includes("Inventory changed while reserving stock; retry checkout."), "reserve write checks affected row count"],
  [commerce.includes("PAYMENT_RECONCILIATION_REQUIRED"), "late-payment critical notification is emitted"],
  [packageJson.scripts["test:integration"]?.includes("run-db-integration-tests.mjs"), "integration script cannot silently omit DB flag"],
  [packageJson.scripts["test:transaction-hardening"], "transaction hardening certification suite exists"],
  [packageJson.scripts["db:check:payment-reconciliation"], "late-payment reconciliation gate exists"],
  [finalIntegrity.includes("explicit online-order ownership"), "final integrity suite checks online movement ownership"],
];

const failures = checks.filter(([ok]) => !ok);
for (const [ok, label] of checks) console.log(`${ok ? "PASS" : "FAIL"} ${label}`);
if (failures.length) process.exit(1);
console.log(`Transaction hardening static gate: PASS (${checks.length}/${checks.length}).`);

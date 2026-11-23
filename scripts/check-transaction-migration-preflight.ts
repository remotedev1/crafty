import { prisma } from "@/lib/db";

type CountRow = { count: bigint };

async function count(sql: TemplateStringsArray) {
  const rows = await prisma.$queryRaw<CountRow[]>(sql);
  return Number(rows[0]?.count ?? 0n);
}

async function main() {
  const checks = [
    ["inventory balances", await count`
      SELECT COUNT(*)::bigint AS "count" FROM "inventory_item"
      WHERE "onHand" < 0 OR "reserved" < 0 OR "reserved" > "onHand"
         OR "reorderPoint" < 0 OR ("targetStock" IS NOT NULL AND "targetStock" < 0)
    `],
    ["stock ledger arithmetic", await count`
      SELECT COUNT(*)::bigint AS "count" FROM "inventory_movement"
      WHERE "balanceBefore" < 0 OR "balanceAfter" < 0
         OR "balanceBefore" + "quantityDelta" <> "balanceAfter"
    `],
    ["reservation ledger arithmetic", await count`
      SELECT COUNT(*)::bigint AS "count" FROM "inventory_reservation_movement"
      WHERE "reservedBefore" < 0 OR "reservedAfter" < 0
         OR "reservedBefore" + "quantityDelta" <> "reservedAfter"
    `],
    ["online order totals", await count`
      SELECT COUNT(*)::bigint AS "count" FROM "online_order"
      WHERE "subtotalInPaise" < 0 OR "discountInPaise" < 0 OR "shippingInPaise" < 0
         OR "taxInPaise" < 0 OR "totalInPaise" < 0 OR "discountInPaise" > "subtotalInPaise"
         OR "totalInPaise" <> "subtotalInPaise" - "discountInPaise" + "shippingInPaise" + "taxInPaise"
    `],
    ["online order items", await count`
      SELECT COUNT(*)::bigint AS "count" FROM "online_order_item"
      WHERE "quantity" <= 0 OR "unitPriceInPaise" < 0
         OR "lineTotalInPaise" <> "unitPriceInPaise" * "quantity"
    `],
    ["sale totals", await count`
      SELECT COUNT(*)::bigint AS "count" FROM "sale"
      WHERE "subtotalInPaise" < 0 OR "discountInPaise" < 0 OR "taxInPaise" < 0
         OR "totalInPaise" < 0 OR "paidInPaise" < 0 OR "refundedInPaise" < 0
         OR "discountInPaise" > "subtotalInPaise"
         OR "totalInPaise" <> "subtotalInPaise" - "discountInPaise" + "taxInPaise"
         OR "paidInPaise" > "totalInPaise" OR "refundedInPaise" > "paidInPaise"
    `],
    ["sale item quantities", await count`
      SELECT COUNT(*)::bigint AS "count" FROM "sale_item"
      WHERE "quantity" <= 0 OR "reservedQuantity" < 0 OR "fulfilledQuantity" < 0
         OR "returnedQuantity" < 0 OR "reservedQuantity" > "quantity"
         OR "fulfilledQuantity" > "quantity" OR "returnedQuantity" > "fulfilledQuantity"
         OR "unitPriceInPaise" < 0 OR "discountInPaise" < 0 OR "taxInPaise" < 0 OR "lineTotalInPaise" < 0
    `],
    ["sale return items", await count`
      SELECT COUNT(*)::bigint AS "count" FROM "sale_return_item"
      WHERE "quantity" <= 0 OR "restockQuantity" < 0 OR "damagedQuantity" < 0
         OR "restockQuantity" + "damagedQuantity" <> "quantity"
         OR "unitRefundInPaise" < 0 OR "lineRefundInPaise" < 0
    `],
    ["payment attempts", await count`
      SELECT COUNT(*)::bigint AS "count" FROM "payment_attempt" WHERE "amountInPaise" <= 0
    `],
    ["payment refunds", await count`
      SELECT COUNT(*)::bigint AS "count" FROM "payment_refund" WHERE "amountInPaise" <= 0
    `],
  ] as const;

  let invalid = 0;
  for (const [label, value] of checks) {
    console.log(`${value === 0 ? "OK" : "INVALID"} | ${label}: ${value}`);
    invalid += value;
  }
  if (invalid) {
    console.error(`Transaction migration preflight failed with ${invalid} invalid row(s). Repair the database before deploying the hardening migration.`);
    process.exitCode = 2;
  } else {
    console.log("Transaction migration preflight: PASS.");
  }
}

main()
  .catch((error) => {
    console.error("Transaction migration preflight could not run.", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

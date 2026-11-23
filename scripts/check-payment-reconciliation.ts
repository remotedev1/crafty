import { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/db";

type ReconciliationRow = {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  customerEmail: string;
  totalInPaise: number;
  paymentReconciliationRequiredAt: Date;
};

async function main() {
  const unresolved = await prisma.$queryRaw<ReconciliationRow[]>(Prisma.sql`
    SELECT "id", "orderNumber", "status"::text AS "status",
      "paymentStatus"::text AS "paymentStatus", "customerEmail", "totalInPaise",
      "paymentReconciliationRequiredAt"
    FROM "online_order"
    WHERE "paymentReconciliationRequiredAt" IS NOT NULL
      AND "paymentReconciliationResolvedAt" IS NULL
    ORDER BY "paymentReconciliationRequiredAt" ASC
    LIMIT 100
  `);

  if (!unresolved.length) {
    console.log("Payment reconciliation: OK (0 unresolved late/closed-order payments).");
    return;
  }

  console.error(`Payment reconciliation: ${unresolved.length} unresolved order(s).`);
  for (const order of unresolved) {
    console.error(
      `${order.orderNumber} | ${order.status}/${order.paymentStatus} | ₹${(
        order.totalInPaise / 100
      ).toFixed(2)} | ${order.customerEmail} | required ${order.paymentReconciliationRequiredAt.toISOString()}`,
    );
  }
  process.exitCode = 2;
}

main()
  .catch((error) => {
    console.error("Payment reconciliation check failed.", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

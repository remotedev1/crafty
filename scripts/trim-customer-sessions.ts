/**
 * One-time cleanup for customer sessions created before the five-session rule.
 * Preview by default. Apply with: npm run auth:trim-customer-sessions -- --apply
 * Requires a configured PostgreSQL connection. Never run against the wrong DB.
 */
import { prisma } from "../src/lib/db";
import { CUSTOMER_SESSION_LIMIT, enforceCustomerSessionLimit } from "../src/modules/auth/customer-session-limit";
import { ROLE_KEYS } from "../src/modules/auth/permissions";

async function main() {
  const apply = process.argv.includes("--apply");
  let cursor = "";
  let affectedUsers = 0;
  let affectedSessions = 0;
  let examined = 0;

  while (true) {
    const users = await prisma.userRole.findMany({
      where: { role: { key: ROLE_KEYS.customer }, ...(cursor ? { userId: { gt: cursor } } : {}) },
      orderBy: { userId: "asc" },
      take: 100,
      select: { userId: true },
    });
    if (!users.length) break;
    for (const { userId } of users) {
      examined++;
      if (apply) {
        const deleted = await enforceCustomerSessionLimit(userId);
        if (deleted) { affectedUsers++; affectedSessions += deleted; }
      } else {
        const count = await prisma.session.count({ where: { userId } });
        if (count > CUSTOMER_SESSION_LIMIT) { affectedUsers++; affectedSessions += count - CUSTOMER_SESSION_LIMIT; }
      }
    }
    cursor = users[users.length - 1].userId;
    if (users.length < 100) break;
  }
  console.log(`${apply ? "Applied" : "Preview"}: ${examined} customer accounts inspected; ${affectedUsers} accounts exceeded ${CUSTOMER_SESSION_LIMIT} sessions; ${affectedSessions} old sessions ${apply ? "revoked" : "would be revoked"}.`);
  if (!apply) console.log("No data changed. Rerun with --apply after confirming the database connection.");
}

main().catch((error) => { console.error("Customer session cleanup failed:", error); process.exitCode = 1; }).finally(() => prisma.$disconnect());

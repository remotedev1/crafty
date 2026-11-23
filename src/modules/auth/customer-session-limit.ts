/** Keep at most five stored sessions per customer; most recent sign-ins win. */
import { prisma } from "@/lib/db";
import { ROLE_KEYS } from "@/modules/auth/permissions";
import { sessionIdsBeyondLimit } from "@/modules/auth/session-retention-policy";

export { CUSTOMER_SESSION_LIMIT } from "@/modules/auth/session-retention-policy";

export async function enforceCustomerSessionLimit(userId: string): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const customer = await tx.userRole.findFirst({
      where: { userId, role: { key: ROLE_KEYS.customer } },
      select: { userId: true },
    });
    if (!customer) return 0;

    // Serialize concurrent cleanups for the same user (PostgreSQL transaction lock).
    // Each cleanup reads the latest committed sessions after acquiring the lock.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${userId})::bigint)`;

    const sessions = await tx.session.findMany({
      where: { userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { id: true },
    });
    const staleIds = sessionIdsBeyondLimit(sessions);
    if (staleIds.length === 0) return 0;

    const revoked = await tx.session.deleteMany({
      where: { userId, id: { in: staleIds } },
    });
    return revoked.count;
  });
}

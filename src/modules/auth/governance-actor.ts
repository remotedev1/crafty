import { Prisma } from "@/generated/prisma/client";

export class GovernanceActorStateError extends Error {
  constructor(readonly code: "ACTOR_NOT_FOUND" | "ACTOR_NOT_ACTIVE") {
    super(code);
    this.name = "GovernanceActorStateError";
  }
}

export async function getCurrentGovernanceActor(
  tx: Prisma.TransactionClient,
  actorId: string,
): Promise<{ id: string; roles: string[] }> {
  const users = await tx.$queryRaw<Array<{ id: string; status: string }>>(Prisma.sql`
    SELECT "id", "status"::text
    FROM "user"
    WHERE "id" = ${actorId}
    FOR SHARE
  `);
  const user = users[0];
  if (!user) throw new GovernanceActorStateError("ACTOR_NOT_FOUND");
  if (user.status !== "ACTIVE") throw new GovernanceActorStateError("ACTOR_NOT_ACTIVE");

  const roles = await tx.$queryRaw<Array<{ key: string }>>(Prisma.sql`
    SELECT r."key"
    FROM "user_role" ur
    JOIN "role" r ON r."id" = ur."roleId"
    WHERE ur."userId" = ${actorId}
    ORDER BY r."key"
    FOR SHARE OF ur, r
  `);

  return { id: user.id, roles: roles.map((role) => role.key) };
}

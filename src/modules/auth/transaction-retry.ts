import type { Prisma } from "@/generated/prisma/client";
import { runSerializableTransaction } from "@/lib/serializable-transaction";

export function runAuthSerializable<T>(
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return runSerializableTransaction(work, { operationName: "auth" });
}

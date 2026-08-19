import type { Prisma } from "@/generated/prisma/client";
import { runSerializableTransaction } from "@/lib/serializable-transaction";

// runSerializableTransaction centralizes Prisma.TransactionIsolationLevel.Serializable.
export function runAuthSerializable<T>(
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return runSerializableTransaction(work, { operationName: "auth" });
}

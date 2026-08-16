import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";

export type SerializableRetryOptions = Readonly<{
  maxAttempts?: number;
  maxWaitMs?: number;
  timeoutMs?: number;
  retryUniqueConstraint?: boolean;
  baseDelayMs?: number;
  maxDelayMs?: number;
}>;

const DEFAULT_MAX_ATTEMPTS = 5;
const DEFAULT_MAX_WAIT_MS = 2_000;
const DEFAULT_TIMEOUT_MS = 8_000;
const DEFAULT_BASE_DELAY_MS = 5;
const DEFAULT_MAX_DELAY_MS = 60;

export const HIGH_CONTENTION_TRANSACTION_OPTIONS: SerializableRetryOptions = {
  maxAttempts: 10,
  maxWaitMs: 1_500,
  timeoutMs: 6_000,
  baseDelayMs: 8,
  maxDelayMs: 120,
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
}

function collectErrorSignals(error: unknown): ReadonlySet<string> {
  const signals = new Set<string>();
  const seen = new Set<unknown>();
  let current: unknown = error;

  for (let depth = 0; current != null && depth < 6 && !seen.has(current); depth += 1) {
    seen.add(current);

    if (current instanceof Error) {
      signals.add(current.name.toLowerCase());
      signals.add(current.message.toLowerCase());
    } else if (typeof current === "string") {
      signals.add(current.toLowerCase());
    }

    const record = asRecord(current);
    if (!record) break;

    for (const key of ["code", "kind", "sqlState", "sqlstate", "severity"] as const) {
      const value = record[key];
      if (typeof value === "string") signals.add(value.toLowerCase());
    }

    const meta = asRecord(record.meta);
    if (meta) {
      for (const key of ["code", "kind", "sqlState", "sqlstate", "message"] as const) {
        const value = meta[key];
        if (typeof value === "string") signals.add(value.toLowerCase());
      }
    }

    current = record.cause;
  }

  return signals;
}

/**
 * PostgreSQL SERIALIZABLE transactions may be intentionally aborted with SQLSTATE 40001.
 * Prisma can surface that as P2034, P2010 + meta.code=40001, or an adapter-level
 * TransactionWriteConflict. All of those represent the same retry-the-whole-transaction
 * requirement.
 */
export function isRetryableTransactionError(
  error: unknown,
  options: Pick<SerializableRetryOptions, "retryUniqueConstraint"> = {},
): boolean {
  const record = asRecord(error);
  const code = typeof record?.code === "string" ? record.code : undefined;

  if (code === "P2034" || code === "40001") return true;
  if (options.retryUniqueConstraint && code === "P2002") return true;

  const signals = collectErrorSignals(error);
  const combined = [...signals].join("\n");

  return (
    signals.has("40001") ||
    combined.includes("transactionwriteconflict") ||
    combined.includes("could not serialize") ||
    combined.includes("serialization failure") ||
    combined.includes("serialization_failure") ||
    combined.includes("concurrent update") ||
    combined.includes("read/write dependencies among transactions")
  );
}

function retryDelay(attempt: number, baseDelayMs: number, maxDelayMs: number): Promise<void> {
  const exponentialMs = Math.min(baseDelayMs * 2 ** attempt, maxDelayMs);
  // Full jitter prevents a burst of aborted transactions from retrying in lock-step.
  const jitterMs = Math.floor(Math.random() * Math.max(1, exponentialMs + 1));
  return new Promise((resolve) => setTimeout(resolve, jitterMs));
}

export async function runSerializableTransaction<T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
  options: SerializableRetryOptions = {},
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  const maxWaitMs = options.maxWaitMs ?? DEFAULT_MAX_WAIT_MS;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const baseDelayMs = options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
  const maxDelayMs = options.maxDelayMs ?? DEFAULT_MAX_DELAY_MS;

  let lastError: unknown;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: maxWaitMs,
        timeout: timeoutMs,
      });
    } catch (error) {
      lastError = error;
      const finalAttempt = attempt === maxAttempts - 1;
      if (finalAttempt || !isRetryableTransactionError(error, options)) throw error;
      await retryDelay(attempt, baseDelayMs, maxDelayMs);
    }
  }

  throw lastError;
}

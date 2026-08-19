import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";

export type SerializableRetryOptions = Readonly<{
  maxAttempts?: number;
  maxWaitMs?: number;
  timeoutMs?: number;
  retryUniqueConstraint?: boolean;
  baseDelayMs?: number;
  maxDelayMs?: number;
  maxRetryDurationMs?: number;
  operationName?: string;
  slowThresholdMs?: number;
}>;

const DEFAULT_MAX_ATTEMPTS = 5;
const DEFAULT_MAX_WAIT_MS = 2_000;
const DEFAULT_TIMEOUT_MS = 8_000;
const DEFAULT_BASE_DELAY_MS = 25;
const DEFAULT_MAX_DELAY_MS = 1_000;
const DEFAULT_SLOW_THRESHOLD_MS = 1_000;

export const HIGH_CONTENTION_TRANSACTION_OPTIONS: SerializableRetryOptions = {
  // Real high-contention workflows can legitimately see many PostgreSQL 40001
  // serialization aborts before one contender gets a clean snapshot. Keep the
  // normal profile conservative, but give stock/checkout/sales bursts enough
  // attempts and jitter to converge instead of surfacing transient conflicts.
  maxAttempts: 20,
  maxWaitMs: 3_000,
  timeoutMs: 10_000,
  baseDelayMs: 50,
  maxDelayMs: 2_000,
  maxRetryDurationMs: 45_000,
};

function asRecord(
  value: unknown,
): Record<string, unknown> | null {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

function collectErrorSignals(
  error: unknown,
): ReadonlySet<string> {
  const signals = new Set<string>();
  const seen = new Set<unknown>();

  let current: unknown = error;

  for (
    let depth = 0;
    current != null &&
    depth < 6 &&
    !seen.has(current);
    depth += 1
  ) {
    seen.add(current);

    if (current instanceof Error) {
      signals.add(current.name.toLowerCase());
      signals.add(current.message.toLowerCase());
    } else if (typeof current === "string") {
      signals.add(current.toLowerCase());
    }

    const record = asRecord(current);

    if (!record) {
      break;
    }

    for (const key of [
      "code",
      "kind",
      "sqlState",
      "sqlstate",
      "severity",
    ] as const) {
      const value = record[key];

      if (typeof value === "string") {
        signals.add(value.toLowerCase());
      }
    }

    const meta = asRecord(record.meta);

    if (meta) {
      for (const key of [
        "code",
        "kind",
        "sqlState",
        "sqlstate",
        "message",
      ] as const) {
        const value = meta[key];

        if (typeof value === "string") {
          signals.add(value.toLowerCase());
        }
      }
    }

    current = record.cause;
  }

  return signals;
}

/**
 * PostgreSQL SERIALIZABLE transactions may be intentionally
 * aborted with SQLSTATE 40001.
 *
 * Prisma may surface that as:
 * - P2034
 * - P2010 + meta.code = 40001
 * - adapter-level TransactionWriteConflict
 *
 * All represent the same requirement:
 * retry the entire transaction.
 */
export function isRetryableTransactionError(
  error: unknown,
  options: Pick<
    SerializableRetryOptions,
    "retryUniqueConstraint"
  > = {},
): boolean {
  const record = asRecord(error);

  const code =
    typeof record?.code === "string"
      ? record.code
      : undefined;

  if (code === "P2034" || code === "40001") {
    return true;
  }

  if (
    options.retryUniqueConstraint &&
    code === "P2002"
  ) {
    return true;
  }

  const signals = collectErrorSignals(error);
  const combined = [...signals].join("\n");

  return (
    signals.has("40001") ||
    combined.includes("transactionwriteconflict") ||
    combined.includes("could not serialize") ||
    combined.includes("serialization failure") ||
    combined.includes("serialization_failure") ||
    combined.includes("concurrent update") ||
    combined.includes(
      "read/write dependencies among transactions",
    )
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Full-jitter exponential backoff.
 *
 * Example with base 25ms:
 *
 * attempt 1 -> 0..25ms
 * attempt 2 -> 0..50ms
 * attempt 3 -> 0..100ms
 * attempt 4 -> 0..200ms
 * attempt 5 -> 0..400ms
 * attempt 6+ -> capped by maxDelayMs
 *
 * Full jitter prevents many conflicting transactions from
 * waking up and retrying at exactly the same time.
 */
function calculateRetryDelay(
  attempt: number,
  baseDelayMs: number,
  maxDelayMs: number,
): number {
  const exponentialDelay = Math.min(
    maxDelayMs,
    baseDelayMs *
      2 ** Math.max(0, attempt - 1),
  );

  return Math.floor(
    Math.random() * (exponentialDelay + 1),
  );
}

export async function runSerializableTransaction<T>(
  operation: (
    tx: Prisma.TransactionClient,
  ) => Promise<T>,
  options: SerializableRetryOptions = {},
): Promise<T> {
  const maxAttempts =
    options.maxAttempts ??
    DEFAULT_MAX_ATTEMPTS;

  const maxWaitMs =
    options.maxWaitMs ??
    DEFAULT_MAX_WAIT_MS;

  const timeoutMs =
    options.timeoutMs ??
    DEFAULT_TIMEOUT_MS;

  const baseDelayMs =
    options.baseDelayMs ??
    DEFAULT_BASE_DELAY_MS;

  const maxDelayMs =
    options.maxDelayMs ??
    DEFAULT_MAX_DELAY_MS;

  const maxRetryDurationMs =
    options.maxRetryDurationMs;

  const operationName =
    options.operationName ??
    "serializable-transaction";

  const slowThresholdMs =
    options.slowThresholdMs ??
    DEFAULT_SLOW_THRESHOLD_MS;

  const startedAt = Date.now();

  let lastError: unknown;

  for (
    let attempt = 1;
    attempt <= maxAttempts;
    attempt += 1
  ) {
    try {
      const result = await prisma.$transaction(
        operation,
        {
          isolationLevel:
            Prisma.TransactionIsolationLevel
              .Serializable,

          maxWait: maxWaitMs,
          timeout: timeoutMs,
        },
      );

      const durationMs =
        Date.now() - startedAt;

      if (
        durationMs >= slowThresholdMs
      ) {
        logger.warn(
          "Slow serializable transaction",
          {
            operation: operationName,
            durationMs,
            attempts: attempt,
          },
        );
      }

      return result;
    } catch (error) {
      lastError = error;

      const retryable =
        isRetryableTransactionError(
          error,
          options,
        );

      const elapsedMs = Date.now() - startedAt;
      const finalAttempt = attempt >= maxAttempts;
      const retryBudgetExhausted =
        maxRetryDurationMs !== undefined &&
        elapsedMs >= maxRetryDurationMs;

      if (!retryable || finalAttempt || retryBudgetExhausted) {
        if (retryable) {
          logger.error(
            "Serializable transaction retries exhausted",
            {
              operation: operationName,
              attempts: attempt,
              durationMs: elapsedMs,
              retryBudgetExhausted,
            },
          );
        }

        throw error;
      }

      const calculatedDelayMs = calculateRetryDelay(
        attempt,
        baseDelayMs,
        maxDelayMs,
      );
      const remainingBudgetMs =
        maxRetryDurationMs === undefined
          ? calculatedDelayMs
          : Math.max(0, maxRetryDurationMs - elapsedMs);
      const delayMs = Math.min(calculatedDelayMs, remainingBudgetMs);

      logger.warn(
        "Retrying serializable transaction",
        {
          operation: operationName,
          attempt,
          maxAttempts,
          delayMs,
        },
      );

      await sleep(delayMs);
    }
  }

  throw lastError;
}
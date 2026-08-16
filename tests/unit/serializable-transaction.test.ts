import { describe, expect, it } from "vitest";

import { isRetryableTransactionError } from "@/lib/serializable-transaction";

describe("serializable transaction retry classification", () => {
  it("retries Prisma P2034 transaction conflicts", () => {
    expect(isRetryableTransactionError({ code: "P2034" })).toBe(true);
  });

  it("retries raw PostgreSQL 40001 errors surfaced through Prisma metadata", () => {
    expect(
      isRetryableTransactionError({
        code: "P2010",
        meta: { code: "40001", message: "could not serialize access due to concurrent update" },
      }),
    ).toBe(true);
  });

  it("retries adapter TransactionWriteConflict errors", () => {
    expect(
      isRetryableTransactionError(new Error("DriverAdapterError: TransactionWriteConflict")),
    ).toBe(true);
  });

  it("walks nested adapter causes", () => {
    expect(
      isRetryableTransactionError({
        name: "DriverAdapterError",
        cause: { code: "40001", message: "serialization failure" },
      }),
    ).toBe(true);
  });

  it("does not retry arbitrary unique violations unless the caller opts in", () => {
    expect(isRetryableTransactionError({ code: "P2002" })).toBe(false);
    expect(isRetryableTransactionError({ code: "P2002" }, { retryUniqueConstraint: true })).toBe(
      true,
    );
  });

  it("does not retry normal business errors", () => {
    expect(isRetryableTransactionError(new Error("Insufficient stock"))).toBe(false);
  });
});

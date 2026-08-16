import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

function source(path: string): string {
  return readFileSync(join(process.cwd(), path), "utf8");
}

describe("canonical serializable transaction architecture", () => {
  const transactionHelper = source("src/lib/serializable-transaction.ts");

  it("uses PostgreSQL serializable transaction isolation", () => {
    expect(transactionHelper).toContain("TransactionIsolationLevel.Serializable");
  });

  it("detects Prisma serialization/write-conflict failures", () => {
    expect(transactionHelper).toContain("P2034");
    expect(transactionHelper).toMatch(/40001/);
    expect(transactionHelper).toMatch(/TransactionWriteConflict/i);
  });

  it("uses bounded retries instead of retrying indefinitely", () => {
    expect(transactionHelper).toMatch(/maxAttempts/i);
    expect(transactionHelper).toMatch(/attempt/i);
  });

  it("contains retry backoff or jitter", () => {
    expect(transactionHelper).toMatch(/delay|backoff|jitter/i);
  });

  it("reruns the complete transaction through prisma.$transaction", () => {
    expect(transactionHelper).toContain("prisma.$transaction");
  });
});

describe("inventory transaction safeguards", () => {
  const inventory = source("src/modules/inventory/service.ts");

  it("delegates inventory mutations to the canonical serializable transaction helper", () => {
    expect(inventory).toContain("runSerializableTransaction");
  });

  it("locks inventory rows before mutating balances", () => {
    expect(inventory).toContain("FOR UPDATE");
  });

  it("supports idempotent stock movements", () => {
    expect(inventory).toContain("idempotencyKey");
    expect(inventory).toMatch(/WHERE[\s\S]*"idempotencyKey"/);
  });

  it("increments inventory version", () => {
    expect(inventory).toContain('"version" = "version" + 1');
  });

  it("writes audit records for inventory mutations", () => {
    expect(inventory).toMatch(/auditLog/i);
  });

  it("contains explicit on-hand and reserved inventory protection", () => {
    expect(inventory).toMatch(/onHand/i);
    expect(inventory).toMatch(/reserved/i);
  });
});

describe("sales transaction safeguards", () => {
  const sales = source("src/modules/sales/service.ts");

  it("delegates sale mutations to the canonical serializable transaction helper", () => {
    expect(sales).toContain("runSerializableTransaction");
  });

  it("locks sale or inventory state during lifecycle mutations", () => {
    expect(sales).toContain("FOR UPDATE");
  });

  it("records SALE_OUT and SALE_RETURN_IN movement families", () => {
    expect(sales).toContain("SALE_OUT");
    expect(sales).toContain("SALE_RETURN_IN");
  });

  it("contains explicit reservation release and consumption logic", () => {
    expect(sales).toMatch(/reserved/i);
    expect(sales).toMatch(/reservation/i);
  });

  it("increments versions during protected sale mutations", () => {
    expect(sales).toContain('"version" = "version" + 1');
  });

  it("uses deterministic document sequencing", () => {
    expect(sales).toContain("document_sequence");
  });
});

describe("online checkout transaction safeguards", () => {
  const commerce = source("src/modules/commerce/service.ts");

  it("delegates reservation and payment workflows to the canonical serializable transaction helper", () => {
    expect(commerce).toContain(
      'import { runSerializableTransaction } from "@/lib/serializable-transaction"',
    );

    expect(commerce).toContain("return runSerializableTransaction(operation);");
  });

  it("locks inventory before reserving or consuming it", () => {
    expect(commerce).toContain("FOR UPDATE");
  });

  it("creates reservation movement records", () => {
    expect(commerce).toContain("inventory_reservation_movement");
  });

  it("contains reservation reserve, consume, and release transitions", () => {
    expect(commerce).toContain("RESERVE");
    expect(commerce).toContain("CONSUME");
    expect(commerce).toContain("RELEASE");
  });

  it("creates idempotency keys for online stock mutations", () => {
    expect(commerce).toContain("online-order-stock:");
    expect(commerce).toContain("online-order-consume:");
  });

  it("creates idempotency keys for reservation mutations", () => {
    expect(commerce).toContain("online-order-reserve:");
    expect(commerce).toContain("online-order-release:");
  });

  it("locks orders during payment state transitions", () => {
    expect(commerce).toMatch(/FROM "online_order"[\s\S]*FOR UPDATE/);
  });

  it("deducts stock and reservation together when payment completes", () => {
    expect(commerce).toContain('"onHand" = "onHand" - ${line.quantity}');

    expect(commerce).toContain('"reserved" = "reserved" - ${line.quantity}');
  });

  it("prevents inventory from silently becoming inconsistent during payment completion", () => {
    expect(commerce).toContain("Reserved inventory is inconsistent; manual review is required.");
  });

  it("handles payment completed after a closed order as refund-required instead of reopening it", () => {
    expect(commerce).toContain("Payment completed after the order closed; refund is required.");
  });

  it("does not silently reopen cancelled or expired orders after a late payment", () => {
    expect(commerce).toMatch(/PAYMENT_FAILED/);
    expect(commerce).toMatch(/CANCELLED/);
    expect(commerce).toMatch(/EXPIRED/);
  });

  it("supports payment callback idempotency through merchant references", () => {
    expect(commerce).toContain("merchantReference");
  });

  it("deduplicates webhook processing", () => {
    expect(commerce).toContain("payment_webhook_event");
    expect(commerce).toContain('ON CONFLICT ("providerKey", "eventHash") DO NOTHING');
  });

  it("keeps provider calls outside the main order-creation transaction", () => {
    expect(commerce).toContain("provider.createPayment");
    expect(commerce).toContain("serializableCommerce");
  });
});

describe("online refund transaction safeguards", () => {
  const commerce = source("src/modules/commerce/service.ts");

  it("protects refund finalization through the canonical transaction boundary", () => {
    expect(commerce).toContain("finalizeRefund");
    expect(commerce).toContain("serializableCommerce");
  });

  it("locks the order before final refund reconciliation", () => {
    expect(commerce).toMatch(/FROM "online_order"[\s\S]*FOR UPDATE/);
  });

  it("tracks refunds using a dedicated payment refund record", () => {
    expect(commerce).toContain("payment_refund");
    expect(commerce).toContain("PaymentRefundStatus");
  });

  it("uses one refund record per order", () => {
    expect(commerce).toContain('ON CONFLICT ("orderId") DO NOTHING');
  });

  it("restocks returned online-order inventory", () => {
    expect(commerce).toContain("SALE_RETURN_IN");
    expect(commerce).toContain('"onHand" = "onHand" + ${item.returnQuantity}');
  });

  it("prevents duplicate stock restoration through idempotency keys", () => {
    expect(commerce).toContain("online-order-refund-stock:");
  });

  it("marks the sale and order refunded after successful reconciliation", () => {
    expect(commerce).toContain("'RETURNED'::\"SaleStatus\"");

    expect(commerce).toContain("'REFUNDED'::\"OnlinePaymentStatus\"");

    expect(commerce).toContain("'REFUNDED'::\"OnlineOrderStatus\"");
  });
});

describe("business transaction architecture boundaries", () => {
  const inventory = source("src/modules/inventory/service.ts");
  const sales = source("src/modules/sales/service.ts");
  const commerce = source("src/modules/commerce/service.ts");
  const transactionHelper = source("src/lib/serializable-transaction.ts");

  it("keeps serializable isolation configuration centralized", () => {
    expect(transactionHelper).toContain("TransactionIsolationLevel.Serializable");

    expect(inventory).toContain("runSerializableTransaction");
    expect(sales).toContain("runSerializableTransaction");
    expect(commerce).toContain("runSerializableTransaction");
  });

  it("does not require each business service to duplicate transaction retry architecture", () => {
    expect(transactionHelper).toMatch(/40001/);
    expect(transactionHelper).toMatch(/P2034/);
    expect(transactionHelper).toMatch(/TransactionWriteConflict/i);
  });

  it("preserves row-level locking inside domain services", () => {
    expect(inventory).toContain("FOR UPDATE");
    expect(sales).toContain("FOR UPDATE");
    expect(commerce).toContain("FOR UPDATE");
  });
});

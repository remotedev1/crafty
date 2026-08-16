-- CreateEnum
CREATE TYPE "PaymentRefundStatus" AS ENUM ('CREATED', 'PENDING', 'COMPLETED', 'FAILED');

-- AlterEnum
ALTER TYPE "OnlineOrderEventType" ADD VALUE 'REFUND_INITIATED' BEFORE 'NOTE_ADDED';
ALTER TYPE "OnlineOrderEventType" ADD VALUE 'REFUNDED' BEFORE 'NOTE_ADDED';

-- CreateTable
CREATE TABLE "payment_refund" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "providerKey" TEXT NOT NULL,
    "merchantRefundReference" TEXT NOT NULL,
    "providerRefundId" TEXT,
    "status" "PaymentRefundStatus" NOT NULL DEFAULT 'CREATED',
    "amountInPaise" INTEGER NOT NULL,
    "reason" VARCHAR(1000),
    "failureCode" TEXT,
    "failureMessage" TEXT,
    "providerResponse" JSONB,
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "payment_refund_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payment_refund_merchantRefundReference_key" ON "payment_refund"("merchantRefundReference");

-- CreateIndex
CREATE UNIQUE INDEX "payment_refund_providerRefundId_key" ON "payment_refund"("providerRefundId");

-- CreateIndex
CREATE INDEX "payment_refund_providerKey_status_createdAt_idx" ON "payment_refund"("providerKey", "status", "createdAt");

-- CreateIndex
CREATE INDEX "payment_refund_actorId_createdAt_idx" ON "payment_refund"("actorId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "payment_refund_orderId_key" ON "payment_refund"("orderId");

-- AddForeignKey
ALTER TABLE "payment_refund" ADD CONSTRAINT "payment_refund_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "online_order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_refund" ADD CONSTRAINT "payment_refund_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

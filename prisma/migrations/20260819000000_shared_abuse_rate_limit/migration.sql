-- Shared rate-limit buckets for abuse-sensitive public/customer operations.
-- Only SHA-256 hashes of composite rate-limit keys are stored; raw IP/user identifiers are not persisted here.
CREATE TABLE "abuse_rate_limit" (
    "keyHash" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "resetAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "abuse_rate_limit_pkey" PRIMARY KEY ("keyHash")
);

CREATE INDEX "abuse_rate_limit_resetAt_idx" ON "abuse_rate_limit"("resetAt");

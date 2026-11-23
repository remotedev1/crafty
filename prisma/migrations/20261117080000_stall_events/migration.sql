CREATE TABLE "stall_event" (
 "id" TEXT NOT NULL,
 "title" VARCHAR(140) NOT NULL,
 "description" TEXT NOT NULL,
 "status" VARCHAR(16) NOT NULL DEFAULT 'DRAFT',
 "venue" VARCHAR(200),
 "city" VARCHAR(120),
 "address" VARCHAR(500),
 "mapsUrl" VARCHAR(2048),
 "startsAt" TIMESTAMP(3),
 "endsAt" TIMESTAMP(3),
 "stallNumber" VARCHAR(80),
 "images" JSONB NOT NULL DEFAULT '[]'::jsonb,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "stall_event_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "stall_event_status_startsAt_idx" ON "stall_event"("status", "startsAt");

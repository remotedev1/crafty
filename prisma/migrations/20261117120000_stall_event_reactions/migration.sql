CREATE TABLE "stall_event_reaction" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "visitorHash" VARCHAR(64) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stall_event_reaction_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "stall_event_reaction_eventId_visitorHash_key" ON "stall_event_reaction"("eventId", "visitorHash");
CREATE INDEX "stall_event_reaction_eventId_idx" ON "stall_event_reaction"("eventId");
ALTER TABLE "stall_event_reaction" ADD CONSTRAINT "stall_event_reaction_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "stall_event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

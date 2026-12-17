-- Add retry columns to outbox_events for per-event delivery with max attempts
-- See: A3 - per-event outbox delivery + migration (attempts, last_error, failed_at)

ALTER TABLE "outbox_events"
  ADD COLUMN "attempts" int NOT NULL DEFAULT 0,
  ADD COLUMN "last_error" text,
  ADD COLUMN "failed_at" timestamptz;

-- Update the pending index to also filter by attempts < MAX_DELIVERY_ATTEMPTS
DROP INDEX IF EXISTS "outbox_pending";
CREATE INDEX "outbox_pending" ON "outbox_events" ("id")
  WHERE "published_at" IS NULL AND "attempts" < 10;
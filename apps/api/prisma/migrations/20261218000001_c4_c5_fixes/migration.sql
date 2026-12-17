-- C4: Add user_unlocks table for astronaut unlock tracking
-- C5: Fix rooms_public_open partial index to match design doc

-- C4: user_unlocks table
CREATE TABLE "user_unlocks" (
  "user_id"    uuid NOT NULL REFERENCES "users" ON DELETE CASCADE,
  "item_key"   text NOT NULL,
  "source"     text NOT NULL,
  "unlocked_at" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("user_id", "item_key")
);
CREATE INDEX "user_unlocks_user_id_idx" ON "user_unlocks" ("user_id");

-- C5: Fix rooms_public_open index to be the partial index from the design
-- Design says: CREATE INDEX rooms_public_open ON rooms (room_type, status, created_at DESC)
--             WHERE room_type = 'public' AND status <> 'closed'
-- Current migration has: CREATE INDEX "rooms_public_open" ON "rooms" ("room_type", "status", "created_at" DESC);
DROP INDEX IF EXISTS "rooms_public_open";
CREATE INDEX "rooms_public_open" ON "rooms" ("room_type", "status", "created_at" DESC)
  WHERE "room_type" = 'public' AND "status" <> 'closed';
-- B3: Make focus_idempotency a FULL unique index per the design doc.
-- The base migration made it partial (WHERE status IN ('running','paused')), which
-- allowed a second session with the same key to be created after the first one
-- finished. With a full unique index, a repeated key always returns the first
-- session ("repeats return the first result"). Postgres allows multiple NULLs in
-- a unique index, so sessions without a key are unaffected.
DROP INDEX IF EXISTS "focus_idempotency";
CREATE UNIQUE INDEX "focus_idempotency" ON "focus_sessions" ("user_id", "idempotency_key");

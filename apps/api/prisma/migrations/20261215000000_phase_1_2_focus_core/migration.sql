-- SpaceStudy Phase 1-2: identity, personal ship, focus, statistics, outbox.
-- Transcribed from the design doc's schema, keeping the database-level
-- guarantees the doc relies on: citext uniqueness, CHECK constraints and the
-- partial unique indexes that make duplicate sessions impossible.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

-- Identity
CREATE TABLE "users" (
  "id"             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "email"          citext UNIQUE NOT NULL,
  "username"       citext UNIQUE NOT NULL,
  "password_hash"  text NOT NULL,
  "account_status" text NOT NULL DEFAULT 'active'
    CHECK ("account_status" IN ('active','suspended','deleted')),
  "created_at"     timestamptz NOT NULL DEFAULT now(),
  "updated_at"     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE "refresh_tokens" (
  "id"         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id"    uuid NOT NULL REFERENCES "users" ON DELETE CASCADE,
  "token_hash" text UNIQUE NOT NULL,
  "family_id"  uuid NOT NULL,
  "expires_at" timestamptz NOT NULL,
  "revoked_at" timestamptz
);
CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens" ("user_id");
CREATE INDEX "refresh_tokens_family_id_idx" ON "refresh_tokens" ("family_id");

CREATE TABLE "profiles" (
  "user_id"            uuid PRIMARY KEY REFERENCES "users" ON DELETE CASCADE,
  "display_name"       text NOT NULL,
  "timezone"           text NOT NULL DEFAULT 'UTC',
  "avatar_preferences" jsonb,
  "audio_preferences"  jsonb,
  "focus_defaults"     jsonb,
  "updated_at"         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE "astronauts" (
  "user_id"               uuid PRIMARY KEY REFERENCES "users" ON DELETE CASCADE,
  "character_model"       text NOT NULL,
  "outfit"                text,
  "color_scheme"          text,
  "animation_preferences" jsonb,
  "updated_at"            timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE "spaceships" (
  "id"                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "owner_id"          uuid UNIQUE NOT NULL REFERENCES "users" ON DELETE CASCADE,
  "environment_theme" text NOT NULL,
  "customization"     jsonb,
  "object_states"     jsonb,
  "last_visited_at"   timestamptz,
  "created_at"        timestamptz NOT NULL DEFAULT now(),
  "updated_at"        timestamptz NOT NULL DEFAULT now()
);

-- Rooms: table exists in Phase 1-2 so focus_sessions.room_id and its partial
-- index are valid; nothing writes here until Phase 3.
CREATE TABLE "rooms" (
  "id"               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "host_user_id"     uuid NOT NULL REFERENCES "users",
  "name"             text NOT NULL,
  "room_type"        text NOT NULL CHECK ("room_type" IN ('public','private','friends')),
  "access_code_hash" text,
  "max_participants" smallint NOT NULL DEFAULT 12 CHECK ("max_participants" BETWEEN 2 AND 50),
  "status"           text NOT NULL DEFAULT 'waiting' CHECK ("status" IN ('waiting','active','closed')),
  "created_at"       timestamptz NOT NULL DEFAULT now(),
  "closed_at"        timestamptz
);
CREATE INDEX "rooms_public_open" ON "rooms" ("room_type", "status", "created_at" DESC);

-- Focus
CREATE TABLE "focus_sessions" (
  "id"               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id"          uuid NOT NULL REFERENCES "users" ON DELETE CASCADE,
  "room_id"          uuid REFERENCES "rooms" ON DELETE SET NULL,
  "session_type"     text NOT NULL CHECK ("session_type" IN ('solo','room')),
  "status"           text NOT NULL CHECK ("status" IN ('running','paused','completed','cancelled')),
  "focus_duration_s" int NOT NULL CHECK ("focus_duration_s" BETWEEN 300 AND 7200),
  "break_duration_s" int NOT NULL CHECK ("break_duration_s" BETWEEN 0 AND 3600),
  "started_at"       timestamptz NOT NULL,
  "paused_at"        timestamptz,
  "total_paused_ms"  bigint NOT NULL DEFAULT 0,
  "ends_at"          timestamptz NOT NULL,
  "break_ends_at"    timestamptz,
  "completed_at"     timestamptz,
  "cancelled_at"     timestamptz,
  "version"          int NOT NULL DEFAULT 0,
  "idempotency_key"  text,
  "credited_focus_s" int,
  "created_at"       timestamptz NOT NULL DEFAULT now(),
  CHECK (("session_type" = 'room') = ("room_id" IS NOT NULL)),
  CHECK (("status" = 'paused') = ("paused_at" IS NOT NULL)),
  CHECK ("ends_at" > "started_at")
);

-- One open session per user, enforced by the database rather than by a check in
-- code, so two concurrent POST /focus/start requests cannot both succeed.
CREATE UNIQUE INDEX "one_open_solo" ON "focus_sessions" ("user_id")
  WHERE "session_type" = 'solo' AND "status" IN ('running','paused');
CREATE UNIQUE INDEX "one_open_per_room" ON "focus_sessions" ("room_id")
  WHERE "status" IN ('running','paused');
-- Idempotency key reuse is allowed once the session has finished (completed/cancelled).
-- The partial index only enforces uniqueness for open sessions.
CREATE UNIQUE INDEX "focus_idempotency" ON "focus_sessions" ("user_id", "idempotency_key")
  WHERE "status" IN ('running','paused');
CREATE INDEX "focus_history" ON "focus_sessions" ("user_id", "started_at" DESC);

CREATE TABLE "user_daily_stats" (
  "user_id"            uuid NOT NULL REFERENCES "users" ON DELETE CASCADE,
  "local_date"         date NOT NULL,
  "focus_seconds"      int NOT NULL DEFAULT 0,
  "sessions_completed" int NOT NULL DEFAULT 0,
  "sessions_cancelled" int NOT NULL DEFAULT 0,
  PRIMARY KEY ("user_id", "local_date")
);

-- Outbox delivery is at-least-once, so the rollup needs its own guard. The
-- worker inserts here in the same transaction as the increment: a session that
-- is already listed cannot be counted twice.
CREATE TABLE "stat_rollup_applied" (
  "focus_session_id" uuid PRIMARY KEY REFERENCES "focus_sessions" ON DELETE CASCADE,
  "applied_at"       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE "outbox_events" (
  "id"             bigserial PRIMARY KEY,
  "aggregate_type" text NOT NULL,
  "aggregate_id"   uuid NOT NULL,
  "event_type"     text NOT NULL,
  "payload"        jsonb NOT NULL,
  "created_at"     timestamptz NOT NULL DEFAULT now(),
  "published_at"   timestamptz
);
-- Partial so the worker only ever scans unpublished rows.
CREATE INDEX "outbox_pending" ON "outbox_events" ("id") WHERE "published_at" IS NULL;

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { FastifyInstance } from "fastify";
import type { PrismaClient } from "@prisma/client";

import { buildApp } from "../../src/app";
import { FocusService } from "../../src/modules/focus/focusService";
import { StatsService } from "../../src/modules/stats/statsService";
import { signAccessToken } from "../../src/lib/tokens";
import { deliverPendingEvents } from "../../src/lib/outbox";
import { backdateSession, closeDb, dbAvailable, getDb, seedUser } from "./db";

/**
 * B9: the review findings that no in-memory fake can reproduce (unique
 * indexes, real P2002 codes, transactional outbox semantics) are verified
 * against a real Postgres, with the whole Fastify stack running on the real
 * Prisma client so these are HTTP-level tests.
 *
 * Skipped — not failed — when no database is reachable; CI provides one.
 */

describe.skipIf(!dbAvailable)("HTTP against real Postgres", () => {
  let app: FastifyInstance;
  let db: PrismaClient;

  const START = { focusMinutes: 25, breakMinutes: 5, roomId: null };

  /** Run worker-style outbox passes until nothing is pending. */
  async function deliverAll(stats: StatsService): Promise<void> {
    for (;;) {
      const delivered = await deliverPendingEvents(
        db,
        (event) =>
          stats.consumeFocusEvent({
            eventType: event.eventType,
            payload: event.payload as Record<string, unknown>,
          }),
      );
      if (delivered === 0) return;
    }
  }

  async function register(): Promise<{ token: string; userId: string }> {
    const userId = await seedUser(db);
    const username = `int_${userId.replaceAll("-", "_")}`;
    return { token: signAccessToken(userId, username), userId };
  }

  beforeAll(async () => {
    db = getDb();
    ({ app } = await buildApp(db));
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
    await closeDb();
  });

  it("duplicate register is 409 EMAIL_TAKEN and creates no second user", async () => {
    const userId = await seedUser(db);
    const email = `dup-${userId}@spacestudy.test`;
    const takenUsername = `dup_${userId}`;
    await db.$executeRaw`
      INSERT INTO users (email, username, password_hash)
      VALUES (${email}, ${takenUsername}, 'x')`;

    // Same email, fresh username: the only conflict is email, so the 409 is
    // unambiguously EMAIL_TAKEN, never USERNAME_TAKEN.
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: {
        email,
        username: `dupb_${userId.replaceAll("-", "").slice(0, 12)}`,
        password: "correct-horse-battery-9",
        timezone: "UTC",
      },
    });
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe("EMAIL_TAKEN");

    const rows = await db.$queryRaw<{ count: number }[]>`
      SELECT count(*)::int AS count FROM users WHERE email = ${email}`;
    expect(Number(rows[0]?.count)).toBe(1);
  });

  it("concurrent double start: exactly one 200 and one 409 TOO_MANY_OPEN_SESSIONS", async () => {
    const { token, userId } = await register();
    const results = await Promise.all([
      app.inject({
        method: "POST",
        url: "/api/v1/focus/start",
        headers: { authorization: `Bearer ${token}`, "idempotency-key": "race-aaaa" },
        payload: START,
      }),
      app.inject({
        method: "POST",
        url: "/api/v1/focus/start",
        headers: { authorization: `Bearer ${token}`, "idempotency-key": "race-bbbb" },
        payload: START,
      }),
    ]);

    const [first, second] = results;
    expect([first.statusCode, second.statusCode].sort((a, b) => a - b)).toEqual([200, 409]);
    const loser = first.statusCode === 409 ? first : second;
    expect(loser.json().error.code).toBe("TOO_MANY_OPEN_SESSIONS");

    const open = await db.focus_sessions.findMany({
      where: { user_id: userId, status: { in: ["running", "paused"] } },
    });
    expect(open).toHaveLength(1);
  });

  it("retrying an idempotency key after the session finished returns the first session", async () => {
    const { userId } = await register();
    const focus = new FocusService(db);

    const view = await focus.start(userId, START, "idem-1");
    const ended = await focus.end(userId, view.id, view.version);
    expect(ended.status).toBe("cancelled");

    // Same key, new request: the service must return the first session, not
    // create a second one (B3, "repeats return the first result").
    const repeated = await focus.start(userId, START, "idem-1");
    expect(repeated.id).toBe(view.id);
    expect(repeated.status).toBe("cancelled");

    const created = await db.focus_sessions.count({
      where: { user_id: userId, idempotency_key: "idem-1" },
    });
    expect(created).toBe(1);

    // The B3 regression guard at the database layer: the existing row is now
    // "cancelled" (outside any partial index), so under the old partial
    // index a new running session with the same key would insert cleanly.
    // The full unique index makes this insert a P2002, proving uniqueness
    // is enforced across all statuses, not just open ones.
    await expect(
      db.focus_sessions.create({
        data: {
          user_id: userId,
          session_type: "solo",
          status: "running",
          focus_duration_s: 1500,
          break_duration_s: 300,
          started_at: new Date(),
          ends_at: new Date(Date.now() + 1_500_000),
          idempotency_key: "idem-1",
        },
      }),
    ).rejects.toMatchObject({ code: "P2002" });
  });

  it("end after ends_at completes with full credit and a FocusCompleted event", async () => {
    const { userId } = await register();
    const focus = new FocusService(db);
    const stats = new StatsService(db);

    const view = await focus.start(userId, START, "due-1");
    await backdateSession(db, view.id);

    const ended = await focus.end(userId, view.id, view.version);
    expect(ended.status).toBe("completed");
    expect(ended.creditedFocusS).toBe(START.focusMinutes * 60);

    const events = await db.outbox_events.findMany({ where: { aggregate_id: view.id } });
    expect(events.map((e) => e.event_type)).toEqual(["FocusCompleted"]);

    await deliverAll(stats);
    const daily = await db.user_daily_stats.findFirst({ where: { user_id: userId } });
    expect(daily?.sessions_completed).toBe(1);
    expect(daily?.focus_seconds).toBe(START.focusMinutes * 60);
  });

  it("sweep and lazy completion race: exactly one FocusCompleted event, one rollup", async () => {
    const { userId } = await register();
    const focus = new FocusService(db);
    const stats = new StatsService(db);

    const view = await focus.start(userId, START, "race-1");
    await backdateSession(db, view.id);

    // Both settlement paths fire at once: the worker sweep and two lazy
    // checks. The version-CAS inside applyCompletion means only one commits
    // the update and the outbox write, no matter which path grabs the row
    // lock first — so the guarantees we assert are on the *outcome* (exactly
    // one event, one settled row), not on which path did it.
    const results = await Promise.all([
      focus.sweepOverdue(50),
      focus.active(userId),
      focus.settleIfDue(view.id, userId),
    ]);
    // The sweep's own count is racy (a lazy path may win the row lock first
    // and leave it nothing to claim); the lazy paths are deterministic:
    // whichever of the three won, every read now sees the completed row.
    // settleIfDue returns the completed row; active() returns null for completed sessions.
    expect(results[2]).not.toBeNull();
    expect(results[2]!.status).toBe("completed");

    const events = await db.outbox_events.findMany({ where: { aggregate_id: view.id } });
    expect(events.filter((e) => e.event_type === "FocusCompleted")).toHaveLength(1);

    const row = await db.focus_sessions.findUniqueOrThrow({ where: { id: view.id } });
    expect(row.status).toBe("completed");
    expect(row.credited_focus_s).toBe(START.focusMinutes * 60);

    // At-least-once delivery: a replayed event must be a no-op, so the
    // rollup increments exactly once.
    await deliverAll(stats);
    await deliverAll(stats);
    const daily = await db.user_daily_stats.findFirst({ where: { user_id: userId } });
    expect(daily?.sessions_completed).toBe(1);
    expect(daily?.focus_seconds).toBe(START.focusMinutes * 60);
  });

  it("a second delivery of the same FocusCompleted event neither throws nor double-counts", async () => {
    const { userId } = await register();
    const stats = new StatsService(db);
    const focus = new FocusService(db);

    const view = await focus.start(userId, START, "replay-1");
    await backdateSession(db, view.id);
    await focus.sweepOverdue(50);
    await deliverAll(stats);

    const before = await db.user_daily_stats.findFirst({ where: { user_id: userId } });
    const event = await db.outbox_events.findFirstOrThrow({
      where: { aggregate_id: view.id, event_type: "FocusCompleted" },
    });

    // The worker's dispatcher for this event, run twice more on purpose.
    await expect(
      stats.consumeFocusEvent({
        eventType: event.event_type,
        payload: event.payload as Record<string, unknown>,
      }),
    ).resolves.toBeUndefined();
    await stats.consumeFocusEvent({
      eventType: event.event_type,
      payload: event.payload as Record<string, unknown>,
    });

    const after = await db.user_daily_stats.findFirst({ where: { user_id: userId } });
    expect(after?.sessions_completed).toBe(before?.sessions_completed);
    expect(after?.focus_seconds).toBe(before?.focus_seconds);
  });
});

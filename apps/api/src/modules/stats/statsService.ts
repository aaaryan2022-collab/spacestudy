import type { PrismaClient } from "@prisma/client";
import { StatsRangeSchema, type StatsRange, type StatsSummary } from "@spacestudy/contracts";

import { localDateIn, addLocalDays, localDateRange } from "../../lib/localDate";

/**
 * Completed sessions roll up into user_daily_stats (doc: Statistics). Outbox
 * delivery is at-least-once, so each increment is guarded by stat_rollup_applied:
 * the insert and the increment commit together, and a replayed event finds the
 * row already there and does nothing.
 */
export class StatsService {
  constructor(private readonly db: PrismaClient) {}

  /**
   * Outbox consumer: given a claimed event, run the matching idempotent rollup.
   * Called by the worker's dispatcher. Only focus events have statistics today;
   * other event types are no-ops so the pass can always finalize.
   */
  async consumeFocusEvent(event: {
    eventType: string;
    payload: Record<string, unknown>;
  }): Promise<void> {
    if (event.eventType !== "FocusCompleted" && event.eventType !== "FocusCancelled") return;

    const sessionId = String(event.payload.sessionId ?? "");
    const userId = String(event.payload.userId ?? "");
    if (!sessionId || !userId) return;

    const profile = await this.db.profiles.findUnique({ where: { user_id: userId } });
    const timezone = profile?.timezone ?? "UTC";

    if (event.eventType === "FocusCompleted") {
      await this.applyFocusCompleted({
        sessionId,
        userId,
        timezone,
        completedAt: String(event.payload.completedAt ?? new Date().toISOString()),
        creditedFocusS: Number(event.payload.creditedFocusS ?? 0),
      });
    } else {
      await this.applyFocusCancelled({
        sessionId,
        userId,
        timezone,
        cancelledAt: String(event.payload.cancelledAt ?? new Date().toISOString()),
      });
    }
  }

  async applyFocusCompleted(payload: {
    sessionId: string;
    userId: string;
    timezone: string;
    completedAt: string;
    creditedFocusS: number;
  }): Promise<boolean> {
    const localDate = localDateIn(payload.timezone, new Date(payload.completedAt));

    return this.db.$transaction(async (tx) => {
      // Primary key on focus_session_id: a second delivery throws, which we read
      // as "already applied" and skip the increment below.
      const firstDelivery = await tx.stat_rollup_applied
        .create({ data: { focus_session_id: payload.sessionId } })
        .then(() => true)
        .catch((err: unknown) => {
          if (isPkeyViolation(err)) return false;
          throw err;
        });
      if (!firstDelivery) return false;

      await tx.user_daily_stats.upsert({
        where: { user_id_local_date: { user_id: payload.userId, local_date: new Date(localDate) } },
        update: {
          focus_seconds: { increment: payload.creditedFocusS },
          sessions_completed: { increment: 1 },
        },
        create: {
          user_id: payload.userId,
          local_date: new Date(localDate),
          focus_seconds: payload.creditedFocusS,
          sessions_completed: 1,
          sessions_cancelled: 0,
        },
      });
      return true;
    });
  }

  async applyFocusCancelled(payload: {
    sessionId: string;
    userId: string;
    timezone: string;
    cancelledAt: string;
  }): Promise<boolean> {
    const localDate = localDateIn(payload.timezone, new Date(payload.cancelledAt));

    return this.db.$transaction(async (tx) => {
      const firstDelivery = await tx.stat_rollup_applied
        .create({ data: { focus_session_id: payload.sessionId } })
        .then(() => true)
        .catch((err: unknown) => {
          if (isPkeyViolation(err)) return false;
          throw err;
        });
      if (!firstDelivery) return false;

      // A cancelled session is recorded for history but adds no focus seconds,
      // so it cannot inflate a total.
      await tx.user_daily_stats.upsert({
        where: { user_id_local_date: { user_id: payload.userId, local_date: new Date(localDate) } },
        update: { sessions_cancelled: { increment: 1 } },
        create: {
          user_id: payload.userId,
          local_date: new Date(localDate),
          focus_seconds: 0,
          sessions_completed: 0,
          sessions_cancelled: 1,
        },
      });
      return true;
    });
  }

  async summary(userId: string, timezone: string, range: string): Promise<StatsSummary> {
    const safeRange = StatsRangeSchema.parse(range) as StatsRange;
    const today = localDateIn(timezone, new Date());
    const from = windowStart(today, safeRange);

    const rows = await this.db.user_daily_stats.findMany({
      where: {
        user_id: userId,
        local_date: { gte: new Date(from), lte: new Date(today) },
      },
      orderBy: { local_date: "asc" },
    });

    const byDate = new Map(
      rows.map((r) => [
        localDateIn("UTC", r.local_date),
        {
          focusSeconds: r.focus_seconds,
          sessionsCompleted: r.sessions_completed,
          sessionsCancelled: r.sessions_cancelled,
        },
      ]),
    );

    const totals = rows.reduce(
      (acc, r) => ({
        focusSeconds: acc.focusSeconds + r.focus_seconds,
        sessionsCompleted: acc.sessionsCompleted + r.sessions_completed,
        sessionsCancelled: acc.sessionsCancelled + r.sessions_cancelled,
      }),
      { focusSeconds: 0, sessionsCompleted: 0, sessionsCancelled: 0 },
    );

    const best = rows.reduce<{ seconds: number; date: string | null }>(
      (acc, r) => {
        const date = localDateIn("UTC", r.local_date);
        return r.focus_seconds > acc.seconds ? { seconds: r.focus_seconds, date } : acc;
      },
      { seconds: 0, date: null },
    );

    // Streaks are read from the rollups, not from raw sessions, so they agree with
    // the numbers shown everywhere else (doc: Streaks).
    const streaks = computeStreaks(byDate, today);

    return {
      range: safeRange,
      from,
      to: today,
      ...totals,
      ...streaks,
      bestDaySeconds: best.seconds,
      bestDayDate: best.date,
      // Fill empty days so the chart has a point per day across the window.
      days: localDateRange(from, today).map((date) => ({
        date,
        focusSeconds: byDate.get(date)?.focusSeconds ?? 0,
        sessionsCompleted: byDate.get(date)?.sessionsCompleted ?? 0,
      })),
    };
  }

  /** Cursor pagination over finished sessions: opaque `started_at` + `id` pair. */
  async history(
    userId: string,
    limit: number,
    cursor?: string,
  ): Promise<{
    items: Array<{
      id: string;
      startedAt: string;
      endedAt: string | null;
      status: string;
      focusDurationS: number;
      breakDurationS: number;
      creditedFocusS: number | null;
    }>;
    nextCursor: string | null;
  }> {
    // Keyset pagination on the (started_at, id) sort key. An offset cursor would
    // skip or repeat rows as new sessions finish above it.
    const cursorRow = cursor ? decodeCursor(cursor) : null;

    const rows = await this.db.focus_sessions.findMany({
      where: {
        user_id: userId,
        status: { in: ["completed", "cancelled"] },
        ...(cursorRow
          ? {
              OR: [
                { started_at: { lt: cursorRow.startedAt } },
                { started_at: cursorRow.startedAt, id: { lt: cursorRow.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ started_at: "desc" }, { id: "desc" }],
      take: limit + 1,
    });

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;

    return {
      items: page.map((r) => ({
        id: r.id,
        startedAt: r.started_at.toISOString(),
        endedAt: (r.completed_at ?? r.cancelled_at)?.toISOString() ?? null,
        status: r.status,
        focusDurationS: r.focus_duration_s,
        breakDurationS: r.break_duration_s,
        creditedFocusS: r.credited_focus_s,
      })),
      nextCursor: hasMore && page.length > 0 ? encodeCursor(page[page.length - 1]!) : null,
    };
  }
}

export function windowStart(today: string, range: StatsRange): string {
  switch (range) {
    case "day":
      return today;
    case "week":
      return addLocalDays(today, -6);
    case "month":
      return addLocalDays(today, -29);
    case "all":
      // Bounded window: streaks need contiguous days and "all" is a display label.
      return addLocalDays(today, -364);
  }
}

export function computeStreaks(
  byDate: Map<string, { focusSeconds: number; sessionsCompleted: number }>,
  today: string,
): { currentStreak: number; longestStreak: number } {
  const hasDay = (d: string) => (byDate.get(d)?.sessionsCompleted ?? 0) > 0;

  let current = 0;
  // A streak survives today-so-far: if nothing is logged today, count from
  // yesterday, so the streak does not reset at 00:00 local time.
  let cursor = hasDay(today) ? today : addLocalDays(today, -1);
  while (hasDay(cursor)) {
    current += 1;
    cursor = addLocalDays(cursor, -1);
  }

  const dates = [...byDate.keys()].filter((d) => hasDay(d)).sort();
  let longest = 0;
  let run = 0;
  let previous: string | null = null;
  for (const date of dates) {
    run = previous !== null && addLocalDays(previous, 1) === date ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = date;
  }

  return { currentStreak: current, longestStreak: Math.max(longest, current) };
}

function encodeCursor(row: { started_at: Date; id: string }): string {
  return Buffer.from(`${row.started_at.getTime()}:${row.id}`, "utf8").toString("base64url");
}

/**
 * A malformed cursor means a client made it up, not that the user lacks data. We
 * return the first page rather than 500: pagination cursors are opaque hints.
 */
function decodeCursor(cursor: string): { startedAt: Date; id: string } | null {
  try {
    const [ms, id] = Buffer.from(cursor, "base64url").toString("utf8").split(":");
    const startedAt = new Date(Number(ms));
    if (!id || Number.isNaN(startedAt.getTime())) return null;
    return { startedAt, id };
  } catch {
    return null;
  }
}

function isPkeyViolation(err: unknown): boolean {
  return (
    typeof err === "object" && err !== null && "code" in err && (err as { code: unknown }).code === "23505"
  );
}

import { randomUUID } from "node:crypto";

import { Prisma } from "@prisma/client";
import type { PrismaClient } from "@prisma/client";
import {
  apiError,
  FocusStatusSchema,
  type FocusSessionView,
  type FocusStatus,
  MAX_FOCUS_DURATION_S,
  MAX_PAUSE_MS,
  MIN_FOCUS_DURATION_S,
} from "@spacestudy/contracts";

import { writeOutbox } from "../../lib/outbox";
import { isUniqueViolation } from "../../lib/prisma";
import {
  decideSettlement,
  planCancellation,
  planCompletion,
  toView,
  type StoredSession,
} from "./sessionLogic";

type SessionRow = Prisma.focus_sessionsGetPayload<object>;
type Tx = Prisma.TransactionClient;

/** Determine which unique constraint was violated by examining the error message. */
function classifyUniqueViolation(err: unknown): "focus_idempotency" | "one_open_solo" | "unknown" {
  if (!isUniqueViolation(err)) return "unknown";
  const message = String(err);
  if (message.includes("focus_idempotency")) return "focus_idempotency";
  if (message.includes("one_open_solo")) return "one_open_solo";
  return "unknown";
}

const toStored = (row: SessionRow): StoredSession => ({
  ...row,
  status: FocusStatusSchema.parse(row.status) as FocusStatus,
  total_paused_ms: Number(row.total_paused_ms),
});

/**
 * The server owns the timer. Every mutation is a compare-and-swap on `version`
 * inside a transaction, so a stale tab gets 409 instead of overwriting newer
 * state, and settlement is a conditional UPDATE, so the worker sweep and the
 * lazy-on-read check cannot both credit one session.
 */
export class FocusService {
  constructor(private readonly db: PrismaClient) {}

  /** Room sessions arrive in Phase 3; `roomId` is reserved for them now. */
  async start(
    userId: string,
    input: { focusMinutes: number; breakMinutes: number; roomId: string | null },
    idempotencyKey: string,
  ): Promise<FocusSessionView> {
    const focusDurationS = input.focusMinutes * 60;
    if (focusDurationS < MIN_FOCUS_DURATION_S || focusDurationS > MAX_FOCUS_DURATION_S) {
      throw apiError("BAD_FOCUS_DURATION", "Focus duration is outside the allowed range");
    }

    // The partial unique index (user_id, idempotency_key) WHERE status IN ('running','paused')
    // allows key reuse after a session finishes. Only check for open sessions.
    const existing = await this.db.focus_sessions.findFirst({
      where: { user_id: userId, idempotency_key: idempotencyKey, status: { in: ["running", "paused"] } },
    });
    if (existing) {
      // A repeat of the same request returns the first result, unchanged.
      const settled = await this.settleIfDue(existing.id, userId);
      return toView(toStored(settled ?? existing), Date.now());
    }

    const now = new Date();
    try {
      const created = await this.db.focus_sessions.create({
        data: {
          id: randomUUID(),
          user_id: userId,
          room_id: input.roomId,
          session_type: input.roomId ? "room" : "solo",
          status: "running",
          focus_duration_s: focusDurationS,
          break_duration_s: input.breakMinutes * 60,
          started_at: now,
          ends_at: new Date(now.getTime() + focusDurationS * 1000),
          version: 0,
          idempotency_key: idempotencyKey,
        },
      });
      return toView(toStored(created), now.getTime());
    } catch (err) {
      if (isUniqueViolation(err)) {
        const which = classifyUniqueViolation(err);
        if (which === "focus_idempotency") {
          // The idempotency key is already in use by an open session.
          throw apiError(
            "IDEMPOTENCY_KEY_REUSED",
            "A session with that idempotency key is already running or paused.",
          );
        }
        // one_open_solo rejects this in the database, so two concurrent starts
        // cannot both succeed even though we never checked first.
        throw apiError(
          "TOO_MANY_OPEN_SESSIONS",
          "You already have a focus session running. Finish it before starting another.",
        );
      }
      throw err;
    }
  }

  async active(userId: string): Promise<FocusSessionView | null> {
    const open = await this.db.focus_sessions.findFirst({
      where: { user_id: userId, status: { in: ["running", "paused"] } },
      orderBy: { started_at: "desc" },
    });
    if (!open) return null;

    // Lazy completion: reading after ends_at settles the session first, so a lost
    // timer job cannot leave a timer running forever.
    const settled = await this.settleIfDue(open.id, userId);
    return toView(toStored(settled ?? open), Date.now());
  }

  async pause(userId: string, sessionId: string, version: number): Promise<FocusSessionView> {
    const now = new Date();
    await this.db.$transaction(async (tx) => {
      const row = await this.loadOwned(tx, userId, sessionId);
      if (row.status !== "running") this.assertOpen(row, "running");

      // The version guard goes in the WHERE clause: checking it on a read first
      // would leave a window where another tab commits between the two.
      const changed = await tx.focus_sessions.updateMany({
        where: { id: sessionId, status: "running", version },
        data: { status: "paused", paused_at: now, version: { increment: 1 } },
      });
      this.assertSwapped(changed.count, row);
    });
    return this.reload(sessionId, now.getTime());
  }

  async resume(userId: string, sessionId: string, version: number): Promise<FocusSessionView> {
    const now = new Date();
    await this.db.$transaction(async (tx) => {
      const row = await this.loadOwned(tx, userId, sessionId);
      if (row.status !== "paused" || row.paused_at === null) this.assertOpen(row, "paused");

      const totalPausedMs =
        row.total_paused_ms + Math.max(0, now.getTime() - row.paused_at.getTime());

      const changed = await tx.focus_sessions.updateMany({
        where: { id: sessionId, status: "paused", version },
        data: {
          status: "running",
          paused_at: null,
          total_paused_ms: BigInt(totalPausedMs),
          // The deadline recedes by exactly the pause, per the timing model.
          ends_at: new Date(
            row.started_at.getTime() + row.focus_duration_s * 1000 + totalPausedMs,
          ),
          version: { increment: 1 },
        },
      });
      this.assertSwapped(changed.count, row);
    });
    return this.reload(sessionId, now.getTime());
  }

  /** "End early" from either open state. Credit is the time actually focused. */
  async end(userId: string, sessionId: string, version: number): Promise<FocusSessionView> {
    const now = new Date();
    await this.db.$transaction(async (tx) => {
      const row = await this.loadOwned(tx, userId, sessionId);
      if (row.status !== "running" && row.status !== "paused") {
        throw apiError(
          "SESSION_ALREADY_FINISHED",
          `That session is already ${row.status}`,
        );
      }
      const swapped = await this.applyCancellation(
        tx,
        sessionId,
        row,
        now,
        "ended_early",
        version,
      );
      this.assertSwapped(swapped ? 1 : 0, row);
    });
    // Reloaded outside the transaction: if the sweep settled it first, that
    // outcome is the truth we show.
    return this.reload(sessionId, now.getTime());
  }

  async settleIfDue(sessionId: string, userId?: string): Promise<SessionRow | null> {
    return this.db.$transaction(async (tx) => {
      await this.settleWithin(tx, sessionId, userId);
      return tx.focus_sessions.findUnique({ where: { id: sessionId } });
    });
  }

  /**
   * The worker sweep. Rows are locked with FOR UPDATE SKIP LOCKED *inside* the
   * transaction that settles them, so a second worker running the same sweep
   * skips them instead of racing. Locking and updating in one transaction is what
   * makes the lock last; a standalone locked SELECT would release it at once.
   */
  async sweepOverdue(limit = 50): Promise<number> {
    const pauseLimitS = Math.floor(MAX_PAUSE_MS / 1000);

    return this.db.$transaction(async (tx) => {
      const overdue = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT id FROM focus_sessions
        WHERE (status = 'running' AND ends_at <= now())
           OR (status = 'paused' AND paused_at <= now() - make_interval(secs => ${pauseLimitS}))
        ORDER BY ends_at ASC
        LIMIT ${limit}
        FOR UPDATE SKIP LOCKED
      `);

      for (const { id } of overdue) await this.settleWithin(tx, id);
      return overdue.length;
    });
  }

  private async settleWithin(tx: Tx, sessionId: string, userId?: string): Promise<void> {
    const row = await tx.focus_sessions.findFirst({
      where: { id: sessionId, ...(userId ? { user_id: userId } : {}) },
    });
    if (!row) return;

    const stored = toStored(row);
    const decision = decideSettlement(stored, Date.now());
    if (decision.kind === "none") return;

    const now = new Date();
    if (decision.kind === "complete") {
      await this.applyCompletion(tx, sessionId, stored, now);
    } else {
      await this.applyCancellation(tx, sessionId, stored, now, decision.reason);
    }
  }

  private async applyCompletion(
    tx: Tx,
    sessionId: string,
    row: StoredSession,
    now: Date,
  ): Promise<boolean> {
    const data = planCompletion(row, now);

    // The version guard makes completion exactly-once: whoever loses the race
    // matches zero rows and writes no event.
    const changed = await tx.focus_sessions.updateMany({
      where: { id: sessionId, status: "running", version: row.version },
      data: { ...data, total_paused_ms: BigInt(row.total_paused_ms) },
    });
    if (changed.count === 0) return false;

    await writeOutbox(tx, {
      aggregateType: "focus_session",
      aggregateId: sessionId,
      eventType: "FocusCompleted",
      payload: {
        sessionId,
        userId: row.user_id,
        roomId: row.room_id,
        startedAt: row.started_at.toISOString(),
        completedAt: now.toISOString(),
        focusDurationS: row.focus_duration_s,
        breakDurationS: row.break_duration_s,
        creditedFocusS: data.credited_focus_s,
      },
    });
    return true;
  }

  private async applyCancellation(
    tx: Tx,
    sessionId: string,
    row: StoredSession,
    now: Date,
    reason: "ended_early" | "pause_expired",
    expectedVersion = row.version,
  ): Promise<boolean> {
    const data = planCancellation(row, now);

    const changed = await tx.focus_sessions.updateMany({
      where: { id: sessionId, status: row.status, version: expectedVersion },
      data: { ...data, total_paused_ms: BigInt(data.total_paused_ms) },
    });
    if (changed.count === 0) return false;

    await writeOutbox(tx, {
      aggregateType: "focus_session",
      aggregateId: sessionId,
      eventType: "FocusCancelled",
      payload: {
        sessionId,
        userId: row.user_id,
        roomId: row.room_id,
        startedAt: row.started_at.toISOString(),
        cancelledAt: now.toISOString(),
        reason,
        creditedFocusS: data.credited_focus_s,
      },
    });
    return true;
  }

  private async loadOwned(tx: Tx, userId: string, sessionId: string): Promise<StoredSession> {
    const row = await tx.focus_sessions.findFirst({ where: { id: sessionId } });
    // Same error whether it is missing or someone else's: no existence leak.
    if (!row || row.user_id !== userId) {
      throw apiError("NOT_FOUND", "No such focus session");
    }
    return toStored(row);
  }

  private assertOpen(row: StoredSession, expected: FocusStatus): never {
    throw apiError(
      expected === "running" ? "SESSION_NOT_RUNNING" : "SESSION_NOT_PAUSED",
      `That session is ${row.status}, not ${expected}`,
    );
  }

  /**
   * The status and version were already checked on this read, so zero rows here
   * can only mean another writer got in between: the same stale-tab outcome.
   */
  private assertSwapped(count: number, row: StoredSession): void {
    if (count > 0) return;
    throw apiError(
      "CONFLICT",
      `This session changed in another tab (now ${row.status}). Reload to continue.`,
    );
  }

  private async reload(sessionId: string, atMs: number): Promise<FocusSessionView> {
    const row = await this.db.focus_sessions.findUnique({ where: { id: sessionId } });
    if (!row) throw apiError("NOT_FOUND", "No such focus session");
    return toView(toStored(row), atMs);
  }
}

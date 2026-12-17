import {
  computeElapsedMs,
  type FocusSessionView,
  type FocusStatus,
  MAX_PAUSE_MS,
} from "@spacestudy/contracts";

/** A focus_sessions row, with BigInt already normalised to number. */
export type StoredSession = {
  id: string;
  user_id: string;
  room_id: string | null;
  session_type: string;
  status: FocusStatus;
  focus_duration_s: number;
  break_duration_s: number;
  started_at: Date;
  paused_at: Date | null;
  total_paused_ms: number;
  ends_at: Date;
  break_ends_at: Date | null;
  completed_at: Date | null;
  cancelled_at: Date | null;
  version: number;
  credited_focus_s: number | null;
};

export type Settlement =
  | { kind: "none" }
  | { kind: "complete" }
  | { kind: "cancel"; reason: "pause_expired" };

/**
 * What the server owes the client for a session, and the only place elapsed time
 * is derived. The client renders from this and cannot change it.
 */
export function toView(row: StoredSession, nowMs: number): FocusSessionView {
  const { elapsedMs, remainingMs } = computeElapsedMs({
    startedAtMs: row.started_at.getTime(),
    endsAtMs: row.ends_at.getTime(),
    totalPausedMs: row.total_paused_ms,
    pausedAtMs: row.paused_at ? row.paused_at.getTime() : null,
    nowMs,
  });

  return {
    id: row.id,
    status: row.status,
    focusDurationS: row.focus_duration_s,
    breakDurationS: row.break_duration_s,
    startedAt: iso(row.started_at),
    endsAt: iso(row.ends_at),
    pausedAt: row.paused_at ? iso(row.paused_at) : null,
    totalPausedMs: row.total_paused_ms,
    breakEndsAt: row.break_ends_at ? iso(row.break_ends_at) : null,
    completedAt: row.completed_at ? iso(row.completed_at) : null,
    cancelledAt: row.cancelled_at ? iso(row.cancelled_at) : null,
    version: row.version,
    serverNow: new Date(nowMs).toISOString(),
    elapsedMs,
    remainingMs,
    creditedFocusS: row.credited_focus_s,
  };
}

const iso = (d: Date): string => d.toISOString();

/**
 * The lazy completion check and the worker sweep share this, so a lost timer job
 * and an on-time job reach the same verdict (doc: "No stranded sessions").
 */
export function decideSettlement(row: StoredSession, nowMs: number): Settlement {
  if (row.status === "running" && nowMs >= row.ends_at.getTime()) {
    return { kind: "complete" };
  }
  if (row.status === "paused" && row.paused_at !== null) {
    if (nowMs - row.paused_at.getTime() >= MAX_PAUSE_MS) {
      return { kind: "cancel", reason: "pause_expired" };
    }
  }
  return { kind: "none" };
}

/**
 * Fields for a completion. Focus credit is the whole duration: reaching the
 * deadline is the server's own judgement, and a disconnect or a closed tab never
 * reduces it (doc: "A disconnect never cancels a session").
 *
 * `paused_at` is cleared because of the schema's
 * CHECK (status = 'paused') = (paused_at IS NOT NULL).
 */
export function planCompletion(row: StoredSession, nowMs: Date) {
  const breakMs = row.break_duration_s > 0 ? row.break_duration_s * 1000 : 0;
  return {
    status: "completed" as const,
    completed_at: nowMs,
    cancelled_at: null,
    credited_focus_s: row.focus_duration_s,
    break_ends_at: breakMs > 0 ? new Date(nowMs.getTime() + breakMs) : row.break_ends_at,
    paused_at: null,
    version: row.version + 1,
  };
}

/**
 * Fields for an early end or an expired pause. Credit is what actually elapsed,
 * so a 25-minute session abandoned at 9 minutes contributes 9 minutes.
 *
 * `ends_at` is rebuilt from start + D + total_paused so the invariant
 * `ends_at = started_at + focus_duration + total_paused_ms` survives absorbing the
 * open pause. Every later read derives elapsed time from it, so the number shown
 * stays equal to the number credited.
 */
export function planCancellation(row: StoredSession, nowMs: Date) {
  const pauseExtension =
    row.paused_at !== null ? Math.max(0, nowMs.getTime() - row.paused_at.getTime()) : 0;

  const { elapsedMs } = computeElapsedMs({
    startedAtMs: row.started_at.getTime(),
    endsAtMs: row.ends_at.getTime(),
    totalPausedMs: row.total_paused_ms,
    pausedAtMs: row.paused_at ? row.paused_at.getTime() : null,
    nowMs: nowMs.getTime(),
  });

  const totalPausedMs = row.total_paused_ms + pauseExtension;

  return {
    status: "cancelled" as const,
    cancelled_at: nowMs,
    completed_at: null,
    credited_focus_s: Math.floor(elapsedMs / 1000),
    total_paused_ms: totalPausedMs,
    ends_at: new Date(row.started_at.getTime() + row.focus_duration_s * 1000 + totalPausedMs),
    paused_at: null,
    break_ends_at: null,
    version: row.version + 1,
  };
}

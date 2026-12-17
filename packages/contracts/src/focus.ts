import { z } from "zod";
import {
  BREAK_MINUTES_OPTIONS,
  FOCUS_MINUTES_OPTIONS,
  MAX_PAUSE_MS,
} from "./constants";

export const FocusStatusSchema = z.enum([
  "running",
  "paused",
  "completed",
  "cancelled",
]);
export type FocusStatus = z.infer<typeof FocusStatusSchema>;

/** Everything the client needs to render a countdown it cannot cheat. */
export const FocusSessionViewSchema = z.object({
  id: z.string().uuid(),
  status: FocusStatusSchema,
  focusDurationS: z.number().int(),
  breakDurationS: z.number().int(),
  startedAt: z.string(),
  endsAt: z.string(),
  pausedAt: z.string().nullable(),
  totalPausedMs: z.number().int(),
  breakEndsAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  cancelledAt: z.string().nullable(),
  /** Send this back on the next mutation; a mismatch returns 409. */
  version: z.number().int(),
  /** Server clock at the moment this view was built. */
  serverNow: z.string(),
  /** Server-computed, in ms, so the client never has to derive truth. */
  elapsedMs: z.number().int(),
  remainingMs: z.number().int(),
  /** Focus seconds credited to statistics. Only set once completed. */
  creditedFocusS: z.number().int().nullable(),
});
export type FocusSessionView = z.infer<typeof FocusSessionViewSchema>;

const nullableUuid = z.string().uuid().nullish().transform((v) => v ?? null);

const oneOf =
  <T extends readonly number[]>(allowed: T) =>
  (value: unknown): value is T[number] =>
    typeof value === "number" && (allowed as readonly number[]).includes(value);

export const StartFocusSchema = z.object({
  focusMinutes: z.number().int().refine(
    oneOf(FOCUS_MINUTES_OPTIONS),
    `focusMinutes must be one of ${FOCUS_MINUTES_OPTIONS.join(", ")}`,
  ),
  breakMinutes: z.number().int().refine(
    oneOf(BREAK_MINUTES_OPTIONS),
    `breakMinutes must be one of ${BREAK_MINUTES_OPTIONS.join(", ")}`,
  ),
  /** null means the personal ship; a room id only becomes valid in Phase 3. */
  roomId: nullableUuid,
});
export type StartFocusInput = z.infer<typeof StartFocusSchema>;

/**
 * Mutations that change state must echo the version they were built from, so a
 * stale tab cannot pause a session another tab already resumed.
 */
export const FocusMutationSchema = z.object({
  sessionId: z.string().uuid(),
  version: z.number().int(),
});
export type FocusMutationInput = z.infer<typeof FocusMutationSchema>;

export const ActiveFocusSchema = z.object({
  session: FocusSessionViewSchema.nullable(),
});

/**
 * Pure elapsed-time math from the design doc:
 *
 *   elapsed = min(D, now - start - P - (paused ? now - pause : 0))
 *
 * Exported so the client countdown and the server record run the same code, and
 * so it can be unit tested without a database.
 */
export function computeElapsedMs(input: {
  startedAtMs: number;
  endsAtMs: number;
  totalPausedMs: number;
  pausedAtMs: number | null;
  nowMs: number;
}): { elapsedMs: number; remainingMs: number } {
  const durationMs = input.endsAtMs - input.startedAtMs - input.totalPausedMs;
  const pausePenalty =
    input.pausedAtMs === null ? 0 : Math.max(0, input.nowMs - input.pausedAtMs);
  const raw = input.nowMs - input.startedAtMs - input.totalPausedMs - pausePenalty;
  const elapsedMs = Math.min(Math.max(0, Math.round(raw)), Math.max(0, Math.round(durationMs)));
  return { elapsedMs, remainingMs: Math.max(0, Math.round(durationMs) - elapsedMs) };
}

/**
 * True once the focus block is over and the session should be completed.
 *
 * `ends_at` already absorbs every completed pause (the doc moves it to
 * start + D + P on resume), so it must not be adjusted again here. A paused
 * session is never overdue: its deadline recedes while it sits paused, and the
 * pause limit is what eventually ends it.
 */
export function isFocusOverdue(
  endsAtMs: number,
  pausedAtMs: number | null,
  nowMs: number,
): boolean {
  return pausedAtMs === null && nowMs >= endsAtMs;
}

/** A pause held past the limit cancels the session (doc rule "Pause limit"). */
export function isPauseExpired(pausedAtMs: number, nowMs: number): boolean {
  return nowMs - pausedAtMs >= MAX_PAUSE_MS;
}

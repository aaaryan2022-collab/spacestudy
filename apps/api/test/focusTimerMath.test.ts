import { describe, expect, it } from "vitest";

import {
  computeElapsedMs,
  isFocusOverdue,
  isPauseExpired,
  MAX_PAUSE_MS,
} from "@spacestudy/contracts";

describe("computeElapsedMs", () => {
  const start = Date.UTC(2026, 0, 1, 0, 0, 0);
  const D = 25 * 60_000; // 25 minutes

  it("is zero at the start of a session", () => {
    const ends = start + D;
    const { elapsedMs, remainingMs } = computeElapsedMs({
      startedAtMs: start,
      endsAtMs: ends,
      totalPausedMs: 0,
      pausedAtMs: null,
      nowMs: start,
    });
    expect(elapsedMs).toBe(0);
    expect(remainingMs).toBe(D);
  });

  it("counts up as wall time passes", () => {
    const ends = start + D;
    const { elapsedMs, remainingMs } = computeElapsedMs({
      startedAtMs: start,
      endsAtMs: ends,
      totalPausedMs: 0,
      pausedAtMs: null,
      nowMs: start + 10 * 60_000,
    });
    expect(elapsedMs).toBe(10 * 60_000);
    expect(remainingMs).toBe(15 * 60_000);
  });

  it("never exceeds the configured duration, no matter how far past the end", () => {
    const ends = start + D;
    const { elapsedMs, remainingMs } = computeElapsedMs({
      startedAtMs: start,
      endsAtMs: ends,
      totalPausedMs: 0,
      pausedAtMs: null,
      nowMs: start + D + 10_000,
    });
    expect(elapsedMs).toBe(D);
    expect(remainingMs).toBe(0);
  });

  it("absorbs completed pauses into the deadline (a resumed deadline recedes)", () => {
    // Started, paused for 5 min, then resumed. The doc moves ends_at to
    // start + D + P, so the remaining focus is unchanged but the clock has slipped.
    const pause = 5 * 60_000;
    const ends = start + D + pause;
    const { elapsedMs, remainingMs } = computeElapsedMs({
      startedAtMs: start,
      endsAtMs: ends,
      totalPausedMs: pause,
      pausedAtMs: null,
      nowMs: start + 10 * 60_000,
    });
    // 10 min of wall, 5 of it paused: focus elapsed is 10 - 5 = 5 min. The pause
    // delays the deadline but never shrinks the remaining focus (20 min stays).
    expect(elapsedMs).toBe(5 * 60_000);
    expect(remainingMs).toBe(20 * 60_000);
  });

  it("freezes elapsed time while a session is paused", () => {
    const pause = 5 * 60_000;
    const pauseStart = start + 10 * 60_000;
    const ends = start + D + pause;
    // We are 20 min in, session has been paused for 5 min.
    const { elapsedMs } = computeElapsedMs({
      startedAtMs: start,
      endsAtMs: ends,
      totalPausedMs: 0,
      pausedAtMs: pauseStart,
      nowMs: pauseStart + 5 * 60_000,
    });
    // Focus elapsed is 10 min (the pause itself does not add focus time).
    expect(elapsedMs).toBe(10 * 60_000);
  });
});

describe("isFocusOverdue", () => {
  it("fires at and past the deadline for a running session", () => {
    const ends = 1000;
    expect(isFocusOverdue(ends, null, 999)).toBe(false);
    expect(isFocusOverdue(ends, null, 1000)).toBe(true);
    expect(isFocusOverdue(ends, null, 1001)).toBe(true);
  });

  it("is never overdue while paused (the pause limit handles that)", () => {
    const ends = 1000;
    expect(isFocusOverdue(ends, 500, 999999)).toBe(false);
  });
});

describe("isPauseExpired", () => {
  it("cancels a pause held past the limit", () => {
    const pausedAt = 0;
    expect(isPauseExpired(pausedAt, MAX_PAUSE_MS - 1)).toBe(false);
    expect(isPauseExpired(pausedAt, MAX_PAUSE_MS)).toBe(true);
  });
});

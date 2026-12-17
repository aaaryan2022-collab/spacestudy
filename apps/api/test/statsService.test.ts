import { describe, expect, it } from "vitest";

import { StatsService, computeStreaks, windowStart } from "../src/modules/stats/statsService";
import { localDateIn } from "../src/lib/localDate";
import { asPrismaClient, FakePrisma } from "./fakePrisma";

function make() {
  const fake = new FakePrisma();
  const svc = new StatsService(asPrismaClient(fake));
  return { fake, svc };
}

describe("StatsService.applyFocusCompleted (idempotent rollup)", () => {
  it("credits focus seconds on first delivery", async () => {
    const { fake, svc } = make();
    const userId = "33333333-3333-4333-8333-333333333333";
    const first = await svc.applyFocusCompleted({
      sessionId: "s1",
      userId,
      timezone: "Asia/Kolkata",
      completedAt: "2026-01-05T18:00:00Z", // 23:30 local in IST
      creditedFocusS: 1500,
    });
    expect(first).toBe(true);
    const row = fake.data.daily[0];
    if (!row) throw new Error("expected a daily rollup row in the fake");
    expect(row.focus_seconds).toBe(1500);
    expect(row.sessions_completed).toBe(1);
  });

  it("is a no-op on redelivery (at-least-once outbox)", async () => {
    const { fake, svc } = make();
    const userId = "33333333-3333-4333-8333-333333333333";
    const payload = {
      sessionId: "s1",
      userId,
      timezone: "Asia/Kolkata",
      completedAt: "2026-01-05T18:00:00Z",
      creditedFocusS: 1500,
    };
    await svc.applyFocusCompleted(payload);
    const second = await svc.applyFocusCompleted(payload);
    expect(second).toBe(false);
    const row = fake.data.daily[0];
    if (!row) throw new Error("expected a daily rollup row in the fake");
    // The rollup row still credits 1500, not 3000.
    expect(row.focus_seconds).toBe(1500);
    expect(fake.data.daily.length).toBe(1);
  });

  it("adds no focus seconds for a cancelled session, only a cancelled count", async () => {
    const { fake, svc } = make();
    const userId = "33333333-3333-4333-8333-333333333333";
    await svc.applyFocusCancelled({
      sessionId: "s2",
      userId,
      timezone: "Asia/Kolkata",
      cancelledAt: "2026-01-05T18:00:00Z",
    });
    const row = fake.data.daily[0];
    if (!row) throw new Error("expected a daily rollup row in the fake");
    expect(row.focus_seconds).toBe(0);
    expect(row.sessions_cancelled).toBe(1);
  });
});

describe("local-date boundary", () => {
  it("a session finished just after midnight UTC lands on the previous day for an early-East timezone", () => {
    // 2026-01-05 00:30 UTC is 2026-01-05 06:00 in IST, but 2026-01-04 16:30 in
    // US/Pacific. The UTC instant is shared; the local day differs.
    const instant = new Date("2026-01-05T00:30:00Z");
    expect(localDateIn("US/Pacific", instant)).toBe("2026-01-04");
    expect(localDateIn("Asia/Kolkata", instant)).toBe("2026-01-05");
  });
});

describe("streaks", () => {
  it("counts a contiguous run and keeps the longest", () => {
    const byDate = new Map([
      ["2026-01-03", { focusSeconds: 600, sessionsCompleted: 1 }],
      ["2026-01-04", { focusSeconds: 900, sessionsCompleted: 2 }],
      // gap on 2026-01-05
      ["2026-01-06", { focusSeconds: 300, sessionsCompleted: 1 }],
    ]);
    const streaks = computeStreaks(byDate, "2026-01-04");
    // 03 and 04 are consecutive; 06 is not adjacent to 04.
    expect(streaks.currentStreak).toBe(2);
    expect(streaks.longestStreak).toBe(2);
  });

  it("does not reset the streak at 00:00 local when nothing is logged yet today", () => {
    const byDate = new Map([
      ["2026-01-03", { focusSeconds: 600, sessionsCompleted: 1 }],
      ["2026-01-04", { focusSeconds: 900, sessionsCompleted: 1 }],
      // today, 01-05: nothing yet
    ]);
    const streaks = computeStreaks(byDate, "2026-01-05");
    // The streak survives from yesterday.
    expect(streaks.currentStreak).toBe(2);
  });
});

describe("windowStart", () => {
  it("returns the correct window for each range", () => {
    expect(windowStart("2026-01-05", "day")).toBe("2026-01-05");
    expect(windowStart("2026-01-05", "week")).toBe(addBack("2026-01-05", 6));
    expect(windowStart("2026-01-05", "month")).toBe(addBack("2026-01-05", 29));
    expect(windowStart("2026-01-05", "all")).toBe(addBack("2026-01-05", 364));
  });
});

// Local-only helper so the test does not import addLocalDays just to check the
// exported function's output (which is itself calendar math).
function addBack(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

describe("StatsService.history (keyset pagination)", () => {
  it("returns a page and a cursor when there is more", async () => {
    const { fake, svc } = make();
    const userId = "44444444-4444-4444-8444-444444444444";
    const base = Date.UTC(2026, 0, 1);
    // Seed 5 finished sessions, newest first by started_at.
    for (let i = 0; i < 5; i += 1) {
      fake.data.focus.push({
        id: `id-${i}`,
        user_id: userId,
        status: "completed",
        started_at: new Date(base + i * 1000),
        completed_at: new Date(base + i * 1000 + 60_000),
        focus_duration_s: 60,
        break_duration_s: 0,
        credited_focus_s: 60,
        total_paused_ms: BigInt(0),
      } as unknown as Record<string, unknown>);
    }

    const page1 = await svc.history(userId, 3, undefined);
    expect(page1.items.length).toBe(3);
    const newest = page1.items[0];
    if (!newest) throw new Error("expected a history item in the fake");
    expect(newest.id).toBe("id-4"); // newest
    expect(page1.nextCursor).toBeTruthy();

    const page2 = await svc.history(userId, 3, page1.nextCursor!);
    expect(page2.items.length).toBe(2);
    expect(page2.nextCursor).toBeNull();
  });

  it("a fabricated cursor falls back to the first page instead of 500", async () => {
    const { fake, svc } = make();
    const userId = "44444444-4444-4444-8444-444444444444";
    fake.data.focus.push({
      id: "id-0",
      user_id: userId,
      status: "completed",
      started_at: new Date(Date.UTC(2026, 0, 1)),
      completed_at: new Date(Date.UTC(2026, 0, 1)),
      focus_duration_s: 60,
      break_duration_s: 0,
      credited_focus_s: 60,
      total_paused_ms: BigInt(0),
    } as unknown as Record<string, unknown>);

    const page = await svc.history(userId, 10, "totally-bogus-cursor");
    expect(page.items.length).toBe(1);
  });
});

import { describe, expect, it } from "vitest";
import { Prisma } from "@prisma/client";

import { ApiError } from "@spacestudy/contracts";

import { FocusService } from "../src/modules/focus/focusService";
import { asPrismaClient, FakePrisma } from "./fakePrisma";

const USER = "11111111-1111-4111-8111-111111111111";

function make() {
  const fake = new FakePrisma();
  const svc = new FocusService(asPrismaClient(fake));
  return { fake, svc };
}

/** The single focus row the tests seed; assert it exists instead of assuming index 0. */
function focus0(fake: FakePrisma): FakePrisma["data"]["focus"][number] {
  const row = fake.data.focus[0];
  if (!row) throw new Error("expected a focus session row in the fake");
  return row;
}

describe("FocusService.start", () => {
  it("creates a running session with the server clock and duration bounds", async () => {
    const { fake, svc } = make();
    const before = Date.now();
    const view = await svc.start(USER, { focusMinutes: 25, breakMinutes: 5, roomId: null }, "key-a");
    const after = Date.now();
    expect(view.status).toBe("running");
    expect(view.version).toBe(0);
    expect(view.elapsedMs).toBeGreaterThanOrEqual(0);
    expect(view.elapsedMs).toBeLessThanOrEqual(after - before);
    expect(view.remainingMs).toBeGreaterThanOrEqual(25 * 60_000 - 100);
    expect(view.remainingMs).toBeLessThanOrEqual(25 * 60_000);
    const row = focus0(fake);
    expect(row.ends_at).toBeInstanceOf(Date);
    const duration = (row.ends_at as Date).getTime() - (row.started_at as Date).getTime();
    // Allow some tolerance for clock resolution and async timing (10ms should be enough)
    expect(duration).toBeGreaterThanOrEqual(25 * 60_000 - 10);
    expect(duration).toBeLessThanOrEqual(25 * 60_000 + 10);
  });

  it("rejects a focus duration below the minimum", async () => {
    const { svc } = make();
    await expect(
      svc.start(USER, { focusMinutes: 1, breakMinutes: 5, roomId: null }, "key-min"),
    ).rejects.toMatchObject({ code: "BAD_FOCUS_DURATION" });
  });

  it("rejects a focus duration above the maximum", async () => {
    const { svc } = make();
    await expect(
      svc.start(USER, { focusMinutes: 200, breakMinutes: 5, roomId: null }, "key-max"),
    ).rejects.toMatchObject({ code: "BAD_FOCUS_DURATION" });
  });

  it("is idempotent: the same key returns the first session", async () => {
    const { svc } = make();
    const a = await svc.start(USER, { focusMinutes: 25, breakMinutes: 5, roomId: null }, "same-key");
    const b = await svc.start(USER, { focusMinutes: 25, breakMinutes: 5, roomId: null }, "same-key");
    expect(b.id).toBe(a.id);
    expect(b.version).toBe(a.version);
  });

  it("returns the same settled session when idempotency key is reused (B3)", async () => {
    const { svc } = make();
    const v1 = await svc.start(USER, { focusMinutes: 25, breakMinutes: 5, roomId: null }, "reuse-key");
    await svc.end(USER, v1.id, 0); // complete the session
    // Reusing the same idempotency key returns the existing (settled) session
    const v2 = await svc.start(USER, { focusMinutes: 25, breakMinutes: 5, roomId: null }, "reuse-key");
    expect(v2.id).toBe(v1.id);
    // The session is settled (completed/cancelled)
    expect(["completed", "cancelled"]).toContain(v2.status);
  });

  it("returns TOO_MANY_OPEN_SESSIONS when a second session is started while one is open", async () => {
    const { svc } = make();
    await svc.start(USER, { focusMinutes: 25, breakMinutes: 5, roomId: null }, "one");
    // Simulate the one_open_solo constraint racing: a second start with a new key
    // must be rejected by the database, not by a first-then-check.
    await expect(
      svc.start(USER, { focusMinutes: 25, breakMinutes: 5, roomId: null }, "two"),
    ).rejects.toMatchObject({ code: "TOO_MANY_OPEN_SESSIONS" });
  });

  // A1: concurrent focus start with same idempotency key - with full unique index,
  // the second concurrent request finds the first's row (after it commits), settles it,
  // and returns it. The unique violation is handled gracefully.
  it("concurrent start with same idempotency key returns same session (no error)", async () => {
    const { svc } = make();
    const p1 = svc.start(USER, { focusMinutes: 25, breakMinutes: 5, roomId: null }, "race-key");
    const p2 = svc.start(USER, { focusMinutes: 25, breakMinutes: 5, roomId: null }, "race-key");
    const [v1, v2] = await Promise.all([p1, p2]);
    // Both requests return the same session (exactly-once semantics)
    expect(v1.id).toBe(v2.id);
    expect(v1.status).toBe("running");
    expect(v1.version).toBe(0);
  });
});

describe("FocusService.pause / resume (compare-and-swap)", () => {
  it("pauses a running session and bumps the version", async () => {
    const { fake, svc } = make();
    const v = await svc.start(USER, { focusMinutes: 25, breakMinutes: 5, roomId: null }, "p");
    const paused = await svc.pause(USER, v.id, 0);
    expect(paused.status).toBe("paused");
    expect(paused.version).toBe(1);
    expect(focus0(fake).paused_at).toBeInstanceOf(Date);
  });

  it("refuses to pause a session that is not running", async () => {
    const { svc } = make();
    const v = await svc.start(USER, { focusMinutes: 25, breakMinutes: 5, roomId: null }, "p");
    await svc.pause(USER, v.id, 0);
    await expect(svc.pause(USER, v.id, 1)).rejects.toMatchObject({ code: "SESSION_NOT_RUNNING" });
  });

  it("resumes and recedes the deadline by the pause length", async () => {
    const { fake, svc } = make();
    const v = await svc.start(USER, { focusMinutes: 25, breakMinutes: 5, roomId: null }, "p");
    const start = focus0(fake).started_at as Date;
    const before = focus0(fake).ends_at as Date;

    const paused = await svc.pause(USER, v.id, 0);
    const resumed = await svc.resume(USER, v.id, paused.version);
    expect(resumed.status).toBe("running");
    const after = focus0(fake).ends_at as Date;
    // The deadline moved back by the actual pause (>= 0), never forward.
    expect(after.getTime()).toBeGreaterThanOrEqual(before.getTime());
    // end - start = D + P, where P is the (possibly sub-millisecond) pause. It must
    // never be less than D and must equal exactly start + D + P.
    const totalPaused = Number(focus0(fake).total_paused_ms);
    expect(after.getTime() - start.getTime()).toBeGreaterThanOrEqual(25 * 60_000 + totalPaused - 1);
  });

  it("rejects a resume with a stale version", async () => {
    const { svc } = make();
    const v = await svc.start(USER, { focusMinutes: 25, breakMinutes: 5, roomId: null }, "p");
    await svc.pause(USER, v.id, 0);
    await expect(svc.resume(USER, v.id, 0)).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("rejects a foreign user's session as NOT_FOUND (no existence leak)", async () => {
    const { svc } = make();
    const v = await svc.start(USER, { focusMinutes: 25, breakMinutes: 5, roomId: null }, "p");
    const other = "22222222-2222-4222-8222-222222222222";
    await expect(svc.pause(other, v.id, 0)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("FocusService concurrency", () => {
  it("two tabs pausing the same session: exactly one succeeds, the other is told it is stale (409)", async () => {
    const { fake, svc } = make();
    const v = await svc.start(USER, { focusMinutes: 25, breakMinutes: 5, roomId: null }, "p");
    // Both tabs read version 0. One commits the pause; the other must lose.
    const first = svc.pause(USER, v.id, 0).then((s) => s.version);
    const second = svc.pause(USER, v.id, 0).then(
      () => "ok",
      (err: unknown) => (err instanceof ApiError ? err.status : -1),
    );
    await expect(first).resolves.toBe(1);
    await expect(second).resolves.toBe(409);
    // Exactly one paused session exists.
    expect(fake.data.focus.filter((r) => r.status === "paused").length).toBe(1);
  });

  it("a stale-version mutation that passes the status pre-check is rejected by the CAS (409 CONFLICT)", async () => {
    const { svc } = make();
    const v = await svc.start(USER, { focusMinutes: 25, breakMinutes: 5, roomId: null }, "p");
    await svc.pause(USER, v.id, 0); // version 1, paused
    await svc.resume(USER, v.id, 1); // version 2, running
    // A tab that still thinks the version is 0 now pauses: status is running so the
    // pre-check passes, but the version CAS matches zero rows.
    await expect(svc.pause(USER, v.id, 0)).rejects.toMatchObject({ code: "CONFLICT" });
  });
});

describe("FocusService.end", () => {
  it("ends early and credits the elapsed whole seconds", async () => {
    const { fake, svc } = make();
    const v = await svc.start(USER, { focusMinutes: 25, breakMinutes: 5, roomId: null }, "p");
    const ended = await svc.end(USER, v.id, 0);
    expect(ended.status).toBe("cancelled");
    expect(focus0(fake).cancelled_at).toBeInstanceOf(Date);
    // Ended immediately: credit is ~0 whole seconds.
    expect(Number(focus0(fake).credited_focus_s)).toBeLessThanOrEqual(1);
  });

  it("ending a session past its deadline completes it (credit = full duration)", async () => {
    const { fake, svc } = make();
    const v = await svc.start(USER, { focusMinutes: 25, breakMinutes: 5, roomId: null }, "p");
    // Force the deadline to be in the past.
    const row = focus0(fake);
    row.ends_at = new Date(Date.now() - 1000);
    row.started_at = new Date((row.ends_at as Date).getTime() - 25 * 60_000);

    const ended = await svc.end(USER, v.id, 0);
    expect(ended.status).toBe("completed");
    expect(ended.creditedFocusS).toBe(25 * 60);
    expect(focus0(fake).status).toBe("completed");
    // A FocusCompleted outbox event was written, not FocusCancelled
    expect(fake.data.outbox.some((e) => e.event_type === "FocusCompleted")).toBe(true);
    expect(fake.data.outbox.some((e) => e.event_type === "FocusCancelled")).toBe(false);
  });

  it("refuses to end an already-finished session", async () => {
    const { svc } = make();
    const v = await svc.start(USER, { focusMinutes: 25, breakMinutes: 5, roomId: null }, "p");
    await svc.end(USER, v.id, 0);
    await expect(svc.end(USER, v.id, 1)).rejects.toMatchObject({ code: "SESSION_ALREADY_FINISHED" });
  });
});

describe("FocusService settlement (lazy + sweep)", () => {
  it("lazily completes an overdue running session on read", async () => {
    const { fake, svc } = make();
    await svc.start(USER, { focusMinutes: 25, breakMinutes: 5, roomId: null }, "p");
    // Force the deadline to be in the past.
    const row = focus0(fake);
    row.ends_at = new Date(Date.now() - 1000);
    row.started_at = new Date((row.ends_at as Date).getTime() - 25 * 60_000);

    const active = await svc.active(USER);
    expect(active?.status).toBe("completed");
    expect(active?.creditedFocusS).toBe(25 * 60);
    // A FocusCompleted outbox event was written.
    expect(fake.data.outbox.some((e) => e.event_type === "FocusCompleted")).toBe(true);
  });

  it("does not double-complete: a second read leaves the session completed once", async () => {
    const { fake, svc } = make();
    await svc.start(USER, { focusMinutes: 25, breakMinutes: 5, roomId: null }, "p");
    const row = focus0(fake);
    row.ends_at = new Date(Date.now() - 1000);
    await svc.active(USER);
    await svc.active(USER);
    expect(fake.data.outbox.filter((e) => e.event_type === "FocusCompleted").length).toBe(1);
  });

  it("the sweep settles every overdue session and reports the count", async () => {
    const { fake, svc } = make();
    await svc.start(USER, { focusMinutes: 25, breakMinutes: 5, roomId: null }, "one");
    const row = focus0(fake);
    row.ends_at = new Date(Date.now() - 5000);

    const settled = await svc.sweepOverdue(10);
    expect(settled).toBe(1);
    expect(focus0(fake).status).toBe("completed");
  });

  it("an overdue pause beyond the limit is cancelled, not completed", async () => {
    const { fake, svc } = make();
    const v = await svc.start(USER, { focusMinutes: 25, breakMinutes: 5, roomId: null }, "p");
    await svc.pause(USER, v.id, 0);
    const row = focus0(fake);
    const pausedAt = new Date(Date.now() - (15 * 60 * 1000 + 1000));
    row.paused_at = pausedAt;
    // ends_at = started_at + D + P; keep it coherent with the start time.
    row.started_at = new Date(pausedAt.getTime() - 25 * 60_000);
    row.ends_at = new Date(pausedAt.getTime() + 15 * 60 * 1000);

    await svc.sweepOverdue(10);
    expect(focus0(fake).status).toBe("cancelled");
    expect(fake.data.outbox.some((e) => e.event_type === "FocusCancelled")).toBe(true);
  });
});

// Sanity: the fake really does surface Prisma P2002 with meta.target, which is what the services depend on.
describe("fakePrisma surfaces unique violations", () => {
  it("throws P2002 with meta.target on a duplicate open solo session", async () => {
    const fake = new FakePrisma();
    fake.data.focus.push(
      {
        id: "a",
        user_id: USER,
        session_type: "solo",
        status: "running",
        version: 0,
        total_paused_ms: BigInt(0),
        ends_at: new Date(),
        started_at: new Date(),
      } as unknown as Record<string, unknown>,
    );
    await expect(
      fake.focus_sessions.create({
        data: {
          id: "b",
          user_id: USER,
          session_type: "solo",
          status: "running",
        },
      }),
    ).rejects.toMatchObject({ code: "P2002" });
  });

  it("includes the violated constraint in meta.target", async () => {
    const fake = new FakePrisma();
    fake.data.focus.push(
      {
        id: "a",
        user_id: USER,
        session_type: "solo",
        status: "running",
        version: 0,
        total_paused_ms: BigInt(0),
        ends_at: new Date(),
        started_at: new Date(),
      } as unknown as Record<string, unknown>,
    );
    try {
      await fake.focus_sessions.create({
        data: {
          id: "b",
          user_id: USER,
          session_type: "solo",
          status: "running",
        },
      });
    } catch (err: unknown) {
      expect(err).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
      if (err instanceof Prisma.PrismaClientKnownRequestError) {
        expect(err.code).toBe("P2002");
        expect(err.meta?.target).toEqual(["one_open_solo"]);
      }
    }
  });
});

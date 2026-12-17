import { describe, expect, it } from "vitest";

import { deliverPendingEvents, writeOutbox } from "../src/lib/outbox";
import { asPrismaClient, FakePrisma } from "./fakePrisma";

function seed() {
  const fake = new FakePrisma();
  const db = asPrismaClient(fake);
  return { fake, db };
}

describe("deliverPendingEvents (at-least-once)", () => {
  it("dispatches only unpublished events and marks them published", async () => {
    const { fake, db } = seed();
    await writeOutbox(db, {
      aggregateType: "focus_session",
      aggregateId: "s1",
      eventType: "FocusCompleted",
      payload: { sessionId: "s1" },
    });
    await writeOutbox(db, {
      aggregateType: "focus_session",
      aggregateId: "s2",
      eventType: "FocusCancelled",
      payload: { sessionId: "s2" },
    });

    const dispatched: unknown[] = [];
    const count = await deliverPendingEvents(
      db,
      async (e) => {
        dispatched.push(e.eventType);
      },
    );

    expect(count).toBe(2);
    expect(dispatched).toEqual(["FocusCompleted", "FocusCancelled"]);
    // Every event is now finalized.
    expect(fake.data.outbox.every((e) => e.published_at != null)).toBe(true);
  });

  it("a second pass is empty (no double delivery)", async () => {
    const { db } = seed();
    await writeOutbox(db, {
      aggregateType: "focus_session",
      aggregateId: "s1",
      eventType: "FocusCompleted",
      payload: {},
    });
    await deliverPendingEvents(db, async () => {});
    const second = await deliverPendingEvents(db, async () => {});
    expect(second).toBe(0);
  });

  it("if dispatch throws, the event gets attempts incremented and stays unpublished for redelivery", async () => {
    const { fake, db } = seed();
    await writeOutbox(db, {
      aggregateType: "focus_session",
      aggregateId: "s1",
      eventType: "FocusCompleted",
      payload: {},
    });

    let calls = 0;
    const flaky = async () => {
      calls += 1;
      if (calls === 1) throw new Error("consumer crashed mid-page");
    };

    // Per-event delivery: function doesn't throw, but the failed event gets retries recorded
    const delivered = await deliverPendingEvents(db, flaky);
    expect(delivered).toBe(0); // no events successfully delivered
    const outbox0 = fake.data.outbox[0];
    if (!outbox0) throw new Error("expected an outbox event row in the fake");
    // The event should have attempts incremented and stay unpublished
    expect(outbox0.attempts).toBe(1);
    expect(outbox0.last_error).toContain("consumer crashed");
    expect(outbox0.failed_at).not.toBeNull();
    expect(outbox0.published_at).toBeNull();

    // A fresh, healthy consumer redelivers and finalizes.
    const redelivered = await deliverPendingEvents(db, async () => {});
    expect(redelivered).toBe(1);
    expect(outbox0.published_at).not.toBeNull();
    expect(outbox0.attempts).toBe(1); // attempts don't reset on success
  });
});

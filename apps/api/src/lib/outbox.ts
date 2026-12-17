import { Prisma } from "@prisma/client";
import type { PrismaClient } from "@prisma/client";

/**
 * Domain events travel through a transactional outbox so a completed session and
 * the statistics that follow it can never disagree (doc: "Rewards match the
 * record"). `writeOutbox` runs in the *same* transaction as the state change;
 * delivery is a separate, at-least-once pass.
 */

export type DomainEvent = {
  aggregateType: "focus_session" | "user";
  /** Polymorphic by design, so outbox_events carries no foreign key. */
  aggregateId: string;
  eventType: "FocusCompleted" | "FocusCancelled" | "UserRegistered" | (string & {});
  payload: Record<string, unknown>;
};

export async function writeOutbox(
  tx: Prisma.TransactionClient,
  event: DomainEvent,
): Promise<bigint> {
  const row = await tx.outbox_events.create({
    data: {
      aggregate_type: event.aggregateType,
      aggregate_id: event.aggregateId,
      event_type: event.eventType,
      payload: event.payload as Prisma.InputJsonValue,
    },
    select: { id: true },
  });
  return row.id;
}

export type ClaimedEvent = {
  id: bigint;
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  payload: unknown;
};

/**
 * One delivery pass. The three steps are deliberately *not* one transaction:
 *
 * 1. **Claim** — a short transaction locks a page of unpublished events with
 *    `FOR UPDATE SKIP LOCKED`, so two workers claim disjoint pages. The lock
 *    releases when that transaction commits.
 * 2. **Dispatch** — each event is handed to the consumer *outside* the lock
 *    transaction. The consumer opens its own transaction and is idempotent on
 *    its own key, so a redelivery is a no-op.
 * 3. **Finalize** — only after the page is dispatched do we mark it
 *    published.
 *
 * Finalizing last is what makes delivery at-least-once: a crash anywhere in
 * step 2 leaves the events unpublished, and the next pass delivers them again.
 * The idempotent consumers turn that into exactly-once *effect*. Marking
 * published before dispatching would instead be at-most-once — a crash would
 * lose the event and a reward could fail to reach the record.
 */
export async function deliverPendingEvents(
  db: PrismaClient,
  dispatch: (event: ClaimedEvent) => Promise<void>,
  batchSize = 50,
): Promise<number> {
  type RawRow = {
    id: bigint;
    aggregate_type: string;
    aggregate_id: string;
    event_type: string;
    payload: unknown;
  };

  const claimed = await db.$transaction(async (tx) =>
    tx.$queryRaw<RawRow[]>(
      Prisma.sql`
        SELECT id, aggregate_type, aggregate_id, event_type, payload
        FROM outbox_events
        WHERE published_at IS NULL
        ORDER BY id ASC
        LIMIT ${batchSize}
        FOR UPDATE SKIP LOCKED
      `,
    ),
  );

  if (claimed.length === 0) return 0;

  for (const row of claimed) {
    await dispatch({
      id: row.id,
      aggregateType: row.aggregate_type,
      aggregateId: row.aggregate_id,
      eventType: row.event_type,
      payload: row.payload,
    });
  }

  await db.outbox_events.updateMany({
    where: { id: { in: claimed.map((r) => r.id) } },
    data: { published_at: new Date() },
  });

  return claimed.length;
}

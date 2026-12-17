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
      // Initialize retry columns
      attempts: 0,
      last_error: null,
      failed_at: null,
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

/** Maximum delivery attempts before giving up and marking as permanently failed. */
export const MAX_DELIVERY_ATTEMPTS = 10;

/**
 * One delivery pass with per-event retry logic.
 *
 * For each event:
 * 1. Claim it (SELECT FOR UPDATE SKIP LOCKED)
 * 2. Dispatch to consumer
 * 3a. On success: mark published_at = now()
 * 3b. On failure: increment attempts, record error, set failed_at; if attempts >= MAX, mark as failed (published_at = 'failed' sentinel or leave unpublished with attempts=MAX)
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
    attempts: number;
  };

  // Step 1: Claim a batch of unpublished events
  const claimed = await db.$transaction(async (tx) =>
    tx.$queryRaw<RawRow[]>(
      Prisma.sql`
        SELECT id, aggregate_type, aggregate_id, event_type, payload, attempts
        FROM outbox_events
        WHERE published_at IS NULL AND attempts < ${MAX_DELIVERY_ATTEMPTS}
        ORDER BY id ASC
        LIMIT ${batchSize}
        FOR UPDATE SKIP LOCKED
      `,
    ),
  );

  if (claimed.length === 0) return 0;

  let delivered = 0;

  // Step 2: Process each event individually (per-event delivery)
  for (const row of claimed) {
    const event: ClaimedEvent = {
      id: row.id,
      aggregateType: row.aggregate_type,
      aggregateId: row.aggregate_id,
      eventType: row.event_type,
      payload: row.payload,
    };

    try {
      await dispatch(event);

      // Step 3a: Success - mark as published
      await db.outbox_events.update({
        where: { id: row.id },
        data: { published_at: new Date() },
      });
      delivered++;
    } catch (err) {
      // Step 3b: Failure - increment attempts, record error
      const newAttempts = row.attempts + 1;
      const errorMessage = err instanceof Error ? err.message : String(err);

      if (newAttempts >= MAX_DELIVERY_ATTEMPTS) {
        // Max attempts reached - mark as permanently failed (published_at stays null, attempts=MAX)
        await db.outbox_events.update({
          where: { id: row.id },
          data: {
            attempts: newAttempts,
            last_error: errorMessage,
            failed_at: new Date(),
          },
        });
      } else {
        // Will retry on next pass
        await db.outbox_events.update({
          where: { id: row.id },
          data: {
            attempts: newAttempts,
            last_error: errorMessage,
            failed_at: new Date(),
          },
        });
      }
    }
  }

  return delivered;
}

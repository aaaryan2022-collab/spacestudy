import { z } from "zod";

/**
 * Socket messages and HTTP bodies share one envelope shape so Phase 3 can reuse
 * the validation layer unchanged: `{ v, type, seq, ts, data }`.
 */
export const PROTOCOL_VERSION = 1;

export const EnvelopeSchema = z.object({
  v: z.literal(PROTOCOL_VERSION),
  type: z.string().min(1).max(64),
  seq: z.number().int().nonnegative(),
  ts: z.number().int(),
  data: z.unknown(),
});
export type Envelope<T = unknown> = Omit<z.infer<typeof EnvelopeSchema>, "data"> & {
  data: T;
};

/** Shape of every successful REST response body. */
export const OkSchema = <T extends z.ZodTypeAny>(data: T) =>
  z.object({ data, serverNow: z.string() });

export type Ok<T> = { data: T; serverNow: string };

export function ok<T>(data: T): Ok<T> {
  return { data, serverNow: new Date().toISOString() };
}

/** Header the client sends on state-creating POSTs (doc: Idempotency). */
export const IDEMPOTENCY_KEY_HEADER = "idempotency-key";
export const IdempotencyKeySchema = z
  .string()
  .min(8)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/, "Idempotency-Key must be URL-safe");

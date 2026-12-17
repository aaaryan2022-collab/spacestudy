import { PrismaClient, Prisma } from "@prisma/client";

export const prisma = new PrismaClient({
  log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
});

/** Postgres error code for a unique violation, straight from the driver. */
export const UNIQUE_VIOLATION = "23505";

/** Prisma wraps it as P2002 with the violated target in meta.target. */
export function isUniqueViolation(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    return err.code === "P2002";
  }
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code: unknown }).code === UNIQUE_VIOLATION
  );
}

/** Extract the unique constraint target from a Prisma P2002 error or raw Postgres error. */
export function uniqueViolationTarget(err: unknown): string[] | null {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
    const target = err.meta?.target;
    if (Array.isArray(target)) return target as string[];
  }
  return null;
}

/** Check if a unique violation targets a column/constraint containing the given substring. */
export function uniqueViolationTargets(err: unknown, substring: string): boolean {
  const target = uniqueViolationTarget(err);
  if (!target) return false;
  return target.some((t) => t.includes(substring));
}

/**
 * A session row as stored. `total_paused_ms` arrives as BigInt from Prisma;
 * normalising here keeps the maths in plain numbers everywhere downstream.
 */
export type FocusSessionRow = {
  id: string;
  user_id: string;
  room_id: string | null;
  session_type: string;
  status: string;
  focus_duration_s: number;
  break_duration_s: number;
  started_at: Date;
  paused_at: Date | null;
  total_paused_ms: bigint | number;
  ends_at: Date;
  break_ends_at: Date | null;
  completed_at: Date | null;
  cancelled_at: Date | null;
  version: number;
  credited_focus_s: number | null;
};

export const totalPausedMs = (row: { total_paused_ms: bigint | number }): number =>
  typeof row.total_paused_ms === "bigint"
    ? Number(row.total_paused_ms)
    : row.total_paused_ms;

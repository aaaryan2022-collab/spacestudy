import { z } from "zod";
import { MAX_PAGINATION_LIMIT, DEFAULT_PAGINATION_LIMIT } from "./constants";

export const StatsRangeSchema = z.enum(["day", "week", "month", "all"]);
export type StatsRange = z.infer<typeof StatsRangeSchema>;

export const StatsSummarySchema = z.object({
  range: StatsRangeSchema,
  /** Local-date window actually aggregated, inclusive, in the user's timezone. */
  from: z.string(),
  to: z.string(),
  focusSeconds: z.number().int(),
  sessionsCompleted: z.number().int(),
  sessionsCancelled: z.number().int(),
  /** Consecutive local days with at least one completed session. */
  currentStreak: z.number().int(),
  longestStreak: z.number().int(),
  bestDaySeconds: z.number().int(),
  bestDayDate: z.string().nullable(),
  /** Daily buckets, oldest first, for the history chart. */
  days: z.array(
    z.object({
      date: z.string(),
      focusSeconds: z.number().int(),
      sessionsCompleted: z.number().int(),
    }),
  ),
});
export type StatsSummary = z.infer<typeof StatsSummarySchema>;

export const HistoryQuerySchema = z.object({
  cursor: z.string().max(80).optional(),
  limit: z.coerce
    .number()
    .int()
    .positive()
    .max(MAX_PAGINATION_LIMIT)
    .default(DEFAULT_PAGINATION_LIMIT),
});

export const HistoryPageSchema = z.object({
  items: z.array(
    z.object({
      id: z.string().uuid(),
      startedAt: z.string(),
      endedAt: z.string().nullable(),
      status: z.string(),
      focusDurationS: z.number().int(),
      breakDurationS: z.number().int(),
      creditedFocusS: z.number().int().nullable(),
    }),
  ),
  nextCursor: z.string().nullable(),
});
export type HistoryPage = z.infer<typeof HistoryPageSchema>;

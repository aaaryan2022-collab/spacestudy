import { apiError } from "@spacestudy/contracts";

/**
 * Statistics are keyed by local calendar date in the user's timezone (doc:
 * "keyed by user and local date in the user's time zone"), so a session ended at
 * 1am in Kolkata lands on the previous UTC day and must still roll up correctly.
 */

const partsFormatter = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = partsFormatter.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    partsFormatter.set(timeZone, formatter);
  }
  return formatter;
}

export function isValidTimezone(timeZone: string): boolean {
  try {
    formatterFor(timeZone).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function assertValidTimezone(timeZone: string): void {
  if (!isValidTimezone(timeZone)) {
    throw apiError("UNSUPPORTED_TIMEZONE", `Unknown time zone: ${timeZone}`);
  }
}

/** 'YYYY-MM-DD' for an instant as seen in a timezone. */
export function localDateIn(timeZone: string, at: Date): string {
  const parts = formatterFor(timeZone).formatToParts(at);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

const DAY_MS = 86_400_000;

/**
 * Calendar arithmetic on the date string itself. Doing it in UTC avoids the
 * daylight-saving trap where adding 24h to a local midnight lands two days over.
 */
export function addLocalDays(date: string, days: number): string {
  const shifted = new Date(`${date}T00:00:00Z`).getTime() + days * DAY_MS;
  return new Date(shifted).toISOString().slice(0, 10);
}

/** Whole-day distance from `from` to `to`, both 'YYYY-MM-DD'. */
export function diffLocalDays(from: string, to: string): number {
  return Math.round(
    (new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime()) /
      DAY_MS,
  );
}

/** Inclusive list of local dates from `from` to `to`. */
export function localDateRange(from: string, to: string): string[] {
  const out: string[] = [];
  const span = diffLocalDays(from, to);
  for (let i = 0; i <= span; i += 1) out.push(addLocalDays(from, i));
  return out;
}

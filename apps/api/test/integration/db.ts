import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";

import { PrismaClient } from "@prisma/client";

let client: PrismaClient | null = null;

/**
 * Mirrors setup.ts's default. setupFiles run AFTER test collection, so the
 * gate below (evaluated at collection time, when `describe.skipIf` is read)
 * must see the same URL the tests will.
 */
const DEFAULT_DATABASE_URL =
  "postgresql://spacestudy:spacestudy@127.0.0.1:54322/spacestudy_test";

/**
 * A one-off synchronous TCP probe, run once at module load: is something
 * accepting connections on the database host:port? CI's Postgres service is
 * reachable and the suite runs; locally there is usually nothing on that
 * port, and the suite skips itself — a missing database is reported as
 * skipped, never as a failure.
 */
function probeDatabase(url: string): boolean {
  let host = "127.0.0.1";
  let port = 5432;
  try {
    const parsed = new URL(url);
    host = parsed.hostname || host;
    port = Number(parsed.port) || port;
  } catch {
    return false;
  }

  // /dev/tcp is a bash built-in (no binary needed); `timeout` caps a
  // half-open connection at 3 s. Linux CI runs it under sh's default; on
  // Windows the whole script must run under bash (Git Bash), whose /dev/tcp
  // and coreutils `timeout` both exist.
  const script = `timeout 3 bash -c 'exec 3<>/dev/tcp/${host}/${port}'`;
  try {
    execSync(script, {
      stdio: "ignore",
      shell: process.platform === "win32" ? "bash" : undefined,
      timeout: 10_000,
    });
    return true;
  } catch {
    return false;
  }
}

export const dbAvailable: boolean = probeDatabase(
  process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL,
);

export function getDb(): PrismaClient {
  if (!client) client = new PrismaClient();
  return client;
}

/** Best-effort disconnect so vitest can exit cleanly. */
export async function closeDb(): Promise<void> {
  await client?.$disconnect().catch(() => undefined);
  client = null;
}

/**
 * Seed a user the way the stats consumer needs it (user + profile for the
 * timezone), without argon2 or the outbox, so a test can focus on one thing.
 */
export async function seedUser(db: PrismaClient): Promise<string> {
  const userId = randomUUID();
  await db.$transaction(async (tx) => {
    await tx.users.create({
      data: {
        id: userId,
        email: `int-${userId}@spacestudy.test`,
        username: `int_${userId.replaceAll("-", "_")}`,
        password_hash: "integration-test",
      },
    });
    await tx.profiles.create({
      data: { user_id: userId, display_name: "Integration Tester", timezone: "UTC" },
    });
  });
  return userId;
}

/**
 * Backdate a session far enough into the past that it is overdue, without
 * waiting out a real focus duration. Shifts the whole window (started_at,
 * ends_at, break_ends_at) together so the timing invariant
 * ends_at = started_at + focus_duration_s + total_paused_ms still holds; only
 * the wall-clock position moves. 2h exceeds every duration the suite starts
 * (max 25 min), so ends_at lands well before now() and decideSettlement says
 * "complete".
 */
export async function backdateSession(db: PrismaClient, sessionId: string): Promise<void> {
  await db.$executeRaw`
    UPDATE focus_sessions
       SET started_at    = started_at    - interval '2 hours',
           ends_at       = ends_at       - interval '2 hours',
           break_ends_at = break_ends_at - interval '2 hours'
     WHERE id = ${sessionId}::uuid`;
}

import { env } from "./lib/env";
import { prisma } from "./lib/prisma";
import { FocusService } from "./modules/focus/focusService";
import { StatsService } from "./modules/stats/statsService";
import { deliverPendingEvents } from "./lib/outbox";

/**
 * A single background worker with two independent duties:
 *
 *  - **Sweep**: every `FOCUS_SWEEP_INTERVAL_MS`, settle any focus session whose
 *    deadline has passed or whose pause has expired. This is the "on time" path;
 *    lazy completion on read is the fallback for when this loop is down.
 *  - **Outbox drain**: pick up domain events written by the sweep (and by the
 *    API) and hand them to the statistics consumer — idempotent, so exactly-once
 *    by effect even though delivery is at-least-once.
 *
 * Both a missed sweep deadline and a lost outbox event end in the same place
 * (a settled session and a rolled-up statistic) because they share one decision
 * function and one idempotent consumer.
 */
function log(level: "info" | "error", message: string, extra?: Record<string, unknown>): void {
  const line = JSON.stringify({ level, message, ...extra });
  if (level === "error") console.error(line);
  else console.log(line);
}

export interface WorkerHandle {
  stop(): Promise<void>;
}

export function startWorker(): WorkerHandle {
  const focus = new FocusService(prisma);
  const stats = new StatsService(prisma);

  let stopping = false;
  let timer: NodeJS.Timeout | null = null;
  let inFlight: Promise<void> | null = null;

  async function tick(): Promise<void> {
    if (inFlight) return; // never overlap a tick with itself
    inFlight = (async () => {
      try {
        const settled = await focus.sweepOverdue(50);
        if (settled > 0) log("info", "swept overdue focus sessions", { settled });

        const delivered = await deliverPendingEvents(
          prisma,
          (event) =>
            stats.consumeFocusEvent({
              eventType: event.eventType,
              payload: event.payload as Record<string, unknown>,
            }),
          50,
        );
        if (delivered > 0) log("info", "delivered outbox events", { delivered });
      } catch (err) {
        // One failed tick must not kill the loop; the next tick retries.
        log("error", "worker tick failed", { error: String(err) });
      } finally {
        inFlight = null;
      }
    })();

    await inFlight;
  }

  const loop = (): void => {
    if (stopping) return;
    void tick().finally(() => {
      if (!stopping) timer = setTimeout(loop, env.FOCUS_SWEEP_INTERVAL_MS);
    });
  };

  log("info", "focus worker started", { intervalMs: env.FOCUS_SWEEP_INTERVAL_MS });
  timer = setTimeout(loop, 0);
  timer.unref();

  return {
    stop() {
      stopping = true;
      if (timer) clearTimeout(timer);
      // Resolve the currently in-flight tick (or a no-op) so callers can await it.
      const pending = inFlight;
      inFlight = null;
      return (pending ?? Promise.resolve()).catch(() => undefined);
    },
  };
}

async function main(): Promise<void> {
  const worker = startWorker();
  let shuttingDown = false;

  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    log("info", `${signal} received; stopping worker`);
    await worker.stop();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

void main();

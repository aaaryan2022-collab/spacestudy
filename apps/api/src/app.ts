import fastify, { type FastifyInstance } from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import type { PrismaClient } from "@prisma/client";

import { env } from "./lib/env";
import { prisma } from "./lib/prisma";
import { registerErrorHandler, registerSecurityHooks } from "./lib/httpUtils";
import { registerRoutes, type Services } from "./routes";
import { createLimiters } from "./lib/rateLimit";
import { AuthService } from "./modules/auth/authService";
import { FocusService } from "./modules/focus/focusService";
import { UserService } from "./modules/user/userService";
import { StatsService } from "./modules/stats/statsService";
import { SpaceshipService } from "./modules/spaceship/spaceshipService";
import { AstronautService } from "./modules/astronaut/astronautService";

/**
 * One deployable modular monolith (doc: Deployment). The gateway, workers and
 * 3D services all move in beside these routes later; the Phase 1-2 surface is
 * a REST API over a single Prisma client. `db` is injectable so the whole stack
 * can be exercised in-process against a test double; production passes the
 * shared singleton.
 */
export async function buildApp(
  db: PrismaClient = prisma,
  customLimiters?: { loginLimiter: ReturnType<typeof createLimiters>["loginLimiter"]; restLimiter: ReturnType<typeof createLimiters>["restLimiter"]; accountLimiter: ReturnType<typeof createLimiters>["accountLimiter"] },
): Promise<{ app: FastifyInstance; services: Services }> {
  const app = fastify({
    // A request should never outlive its error path without a log line.
    logger: {
      level: process.env.LOG_LEVEL ?? (env.NODE_ENV === "production" ? "info" : "debug"),
      // Keep pino's default redaction off: no secrets ride in request bodies,
      // and tokens are read from cookies/headers that are not logged.
    },
    trustProxy: env.TRUST_PROXY === 1,
  });

  await app.register(cookie);
  await app.register(cors, {
    // Exact-origin allow-list with credentials: the app's cookies are how the
    // browser authenticates, so "*" would be both useless and a foot-gun.
    origin: [env.WEB_ORIGIN],
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Idempotency-Key"],
    maxAge: 600,
  });

  registerSecurityHooks(app);
  registerErrorHandler(app);

  const services: Services = {
    auth: new AuthService(db),
    focus: new FocusService(db),
    user: new UserService(db),
    stats: new StatsService(db),
    spaceship: new SpaceshipService(db),
    astronaut: new AstronautService(db),
  };

  const limiters = customLimiters ?? createLimiters();
registerRoutes(app, services, limiters);

  app.get("/healthz", async () => ({
    ok: true,
    time: new Date().toISOString(),
  }));

  return { app, services };
}

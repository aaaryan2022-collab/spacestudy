import type { FastifyInstance, FastifyReply } from "fastify";

import {
  IDEMPOTENCY_KEY_HEADER,
  IdempotencyKeySchema,
  LoginSchema,
  ok,
  PatchPreferencesSchema,
  PatchUserSchema,
  RegisterSchema,
  RevokeAllSchema,
  StartFocusSchema,
  StatsRangeSchema,
  HistoryQuerySchema,
  apiError,
  REFRESH_TOKEN_TTL_S,
  ACCESS_TOKEN_TTL_S,
  PatchCustomizationSchema,
} from "@spacestudy/contracts";

import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  cookieOptions,
} from "./lib/tokens";
import {
  parseBody,
  requireAuth,
  type AuthenticatedRequest,
} from "./lib/httpUtils";
import { getLoginLimiter, getRestLimiter } from "./lib/rateLimit";
import type { AuthService } from "./modules/auth/authService";
import type { FocusService } from "./modules/focus/focusService";
import type { UserService } from "./modules/user/userService";
import type { StatsService } from "./modules/stats/statsService";
import type { SpaceshipService } from "./modules/spaceship/spaceshipService";
import type { AstronautService } from "./modules/astronaut/astronautService";

export type Services = {
  auth: AuthService;
  focus: FocusService;
  user: UserService;
  stats: StatsService;
  spaceship: SpaceshipService;
  astronaut: AstronautService;
};

/**
 * Applies the refresh + access cookies after a service that returns a session has
 * been created. The refresh cookie is deliberately not echoed in the response
 * body: the page has no use for it, so it should not reach scripts.
 */
function applyAuthCookies(reply: FastifyReply, session: { accessToken: string; refreshToken: string }): void {
  reply.setCookie(ACCESS_COOKIE, session.accessToken, cookieOptions(ACCESS_TOKEN_TTL_S));
  reply.setCookie(REFRESH_COOKIE, session.refreshToken, cookieOptions(REFRESH_TOKEN_TTL_S));
}

function clearAuthCookies(reply: FastifyReply): void {
  reply.clearCookie(ACCESS_COOKIE, { path: "/" });
  reply.clearCookie(REFRESH_COOKIE, { path: "/" });
}

export function registerRoutes(
  app: FastifyInstance,
  services: Services,
  limiters?: { loginLimiter: ReturnType<typeof getLoginLimiter>; restLimiter: ReturnType<typeof getRestLimiter> },
): void {
  // One login attempt budget per IP; the doc pairs this with a 5-per-account
  // limit, which is the same surface in a monolith where the IP is the user.
  const loginLimiter = limiters?.loginLimiter ?? getLoginLimiter();
  // Overall REST budget per IP; the auth endpoints share it on top of the login
  // budget, so a hammer attack on any endpoint exhausts the global one first.
  const restLimiter = limiters?.restLimiter ?? getRestLimiter();

  // Preflight OPTIONS requests are not user actions; billing them would let the
  // browser's own CORS dance exhaust the budget. Async: see registerSecurityHooks
  // for why a sync onRequest hook deadlocks fastify.inject in this runtime.
  app.addHook("onRequest", async (req) => {
    if (req.method === "OPTIONS") return;
    restLimiter.consume(req.ip);
  });

  // --- Auth ---
  app.post("/api/v1/auth/register", async (req, reply) => {
    loginLimiter.consume(req.ip);
    const input = parseBody(RegisterSchema, req.body);
    const session = await services.auth.register(input);
    applyAuthCookies(reply, session);
    return ok({ user: session.user, accessToken: session.accessToken });
  });

  app.post("/api/v1/auth/login", async (req, reply) => {
    loginLimiter.consume(req.ip);
    const input = parseBody(LoginSchema, req.body);
    const session = await services.auth.login(input);
    applyAuthCookies(reply, session);
    return ok({ user: session.user, accessToken: session.accessToken });
  });

  app.post("/api/v1/auth/refresh", async (req, reply) => {
    const rawRefresh = req.cookies[REFRESH_COOKIE];
    if (!rawRefresh) throw apiError("UNAUTHENTICATED", "No refresh cookie provided");

    const session = await services.auth.refresh(rawRefresh);
    applyAuthCookies(reply, session);
    return ok({ user: session.user, accessToken: session.accessToken });
  });

  app.post("/api/v1/auth/logout", { preHandler: [requireAuth] }, async (req, reply) => {
    const user = (req as AuthenticatedRequest).user;
    await services.auth.logout(user.id);
    clearAuthCookies(reply);
    return ok({ loggedOut: true });
  });

  app.get("/api/v1/auth/me", { preHandler: [requireAuth] }, async (req) => {
    const user = (req as AuthenticatedRequest).user;
    const authUser = await services.auth.userById(user.id);
    return ok(authUser);
  });

  app.post("/api/v1/auth/revoke-all", { preHandler: [requireAuth] }, async (req, reply) => {
    const user = (req as AuthenticatedRequest).user;
    parseBody(RevokeAllSchema, req.body); // validate shape
    await services.auth.revokeAllForUser(user.id);
    clearAuthCookies(reply);
    return ok({ revokedAll: true });
  });

  // --- User / profile ---
  app.get("/api/v1/users/me", { preHandler: [requireAuth] }, async (req) => {
    const user = (req as AuthenticatedRequest).user;
    const authUser = await services.auth.userById(user.id);
    return ok(authUser);
  });

  app.patch("/api/v1/users/me", { preHandler: [requireAuth] }, async (req) => {
    const user = (req as AuthenticatedRequest).user;
    const input = parseBody(PatchUserSchema, req.body);
    const updated = await services.user.patchUser(user.id, input);
    return ok(updated);
  });

  app.patch("/api/v1/users/me/preferences", { preHandler: [requireAuth] }, async (req) => {
    const user = (req as AuthenticatedRequest).user;
    const input = parseBody(PatchPreferencesSchema, req.body);
    const updated = await services.user.patchPreferences(user.id, input);
    return ok(updated);
  });

  app.get("/api/v1/users/:userId", async (req) => {
    const { userId } = req.params as { userId: string };
    const profile = await services.user.getPublicProfile(userId);
    return ok(profile);
  });

  // --- Spaceship ---
  app.get("/api/v1/spaceship/me", { preHandler: [requireAuth] }, async (req) => {
    const user = (req as AuthenticatedRequest).user;
    const spaceship = await services.spaceship.getMySpaceship(user.id);
    return ok(spaceship);
  });

  app.get("/api/v1/spaceship/:spaceshipId", async (req) => {
    const { spaceshipId } = req.params as { spaceshipId: string };
    const spaceship = await services.spaceship.getSpaceshipById(spaceshipId);
    return ok(spaceship);
  });

  app.patch("/api/v1/spaceship/me/customization", { preHandler: [requireAuth] }, async (req) => {
    const user = (req as AuthenticatedRequest).user;
    const input = parseBody(PatchCustomizationSchema, req.body);
    const spaceship = await services.spaceship.patchCustomization(user.id, input);
    return ok(spaceship);
  });

  app.get("/api/v1/spaceship/me/unlocks", { preHandler: [requireAuth] }, async (req) => {
    const user = (req as AuthenticatedRequest).user;
    const unlocks = await services.spaceship.getMyUnlocks(user.id);
    return ok({ unlocks });
  });

  // --- Astronaut ---
  app.get("/api/v1/astronaut/me", { preHandler: [requireAuth] }, async (req) => {
    const user = (req as AuthenticatedRequest).user;
    const astronaut = await services.astronaut.getMyAstronaut(user.id);
    return ok(astronaut);
  });

  // --- Focus ---
  app.post("/api/v1/focus/start", { preHandler: [requireAuth] }, async (req) => {
    const user = (req as AuthenticatedRequest).user;
    const input = parseBody(StartFocusSchema, req.body);

    const rawKey = req.headers[IDEMPOTENCY_KEY_HEADER];
    if (typeof rawKey !== "string") {
      throw apiError("VALIDATION_FAILED", "Idempotency-Key header is required when starting a session");
    }
    const idempotencyKey = IdempotencyKeySchema.parse(rawKey);

    const session = await services.focus.start(user.id, input, idempotencyKey);
    return ok(session);
  });

  app.get("/api/v1/focus/active", { preHandler: [requireAuth] }, async (req) => {
    const user = (req as AuthenticatedRequest).user;
    const session = await services.focus.active(user.id);
    return ok({ session });
  });

  app.post("/api/v1/focus/:sessionId/pause", { preHandler: [requireAuth] }, async (req) => {
    const user = (req as AuthenticatedRequest).user;
    const { sessionId } = req.params as { sessionId: string };
    const { version } = parseMutationParams(req.body);

    const session = await services.focus.pause(user.id, sessionId, version);
    return ok(session);
  });

  app.post("/api/v1/focus/:sessionId/resume", { preHandler: [requireAuth] }, async (req) => {
    const user = (req as AuthenticatedRequest).user;
    const { sessionId } = req.params as { sessionId: string };
    const { version } = parseMutationParams(req.body);

    const session = await services.focus.resume(user.id, sessionId, version);
    return ok(session);
  });

  app.post("/api/v1/focus/:sessionId/end", { preHandler: [requireAuth] }, async (req) => {
    const user = (req as AuthenticatedRequest).user;
    const { sessionId } = req.params as { sessionId: string };
    const { version } = parseMutationParams(req.body);

    const session = await services.focus.end(user.id, sessionId, version);
    return ok(session);
  });

  app.get("/api/v1/focus/history", { preHandler: [requireAuth] }, async (req) => {
    const user = (req as AuthenticatedRequest).user;
    const query = parseBody(HistoryQuerySchema, req.query);
    const page = await services.stats.history(user.id, query.limit, query.cursor);
    return ok(page);
  });

  // --- Statistics ---
  app.get("/api/v1/stats/summary", { preHandler: [requireAuth] }, async (req) => {
    const user = (req as AuthenticatedRequest).user;
    const rawRange = (req.query as Record<string, string>).range ?? "week";
    const range = StatsRangeSchema.parse(rawRange);

    const authUser = await services.auth.userById(user.id);
    const summary = await services.stats.summary(user.id, authUser.timezone, range);
    return ok(summary);
  });
}

/**
 * Mutations must echo the version they were built from; a stale tab is told the
 * session moved, not silently allowed to overwrite.
 */
function parseMutationParams(body: unknown): { version: number } {
  if (
    typeof body === "object" &&
    body !== null &&
    "version" in body &&
    typeof (body as { version: unknown }).version === "number"
  ) {
    return { version: (body as { version: number }).version };
  }
  throw apiError("VALIDATION_FAILED", "version number is required in request body");
}

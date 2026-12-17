import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { ZodError, z } from "zod";
import { apiError, errorEnvelope, statusForError } from "@spacestudy/contracts";

import { ACCESS_COOKIE, verifyAccessToken } from "./tokens";
import { assertTrustedOrigin, usesAmbientAuth } from "./security";

export type AuthenticatedRequest = FastifyRequest & {
  user: { id: string; username: string };
};

/** Extracts access token from httpOnly cookie or Authorization header. */
export function getAccessToken(req: FastifyRequest): string | null {
  const cookie = req.cookies[ACCESS_COOKIE];
  if (cookie) return cookie;

  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) return header.slice(7).trim();

  return null;
}

export async function getUserId(req: FastifyRequest): Promise<string | null> {
  const token = getAccessToken(req);
  if (!token) return null;
  try {
    const claims = verifyAccessToken(token);
    return claims.sub;
  } catch {
    return null;
  }
}

export async function requireAuth(
  req: FastifyRequest,
  _reply: FastifyReply,
): Promise<void> {
  const token = getAccessToken(req);
  if (!token) throw apiError("UNAUTHENTICATED", "Sign in to continue.");
  const claims = verifyAccessToken(token);
  (req as AuthenticatedRequest).user = { id: claims.sub, username: claims.username };
}

/**
 * Global hook for the Origin/CSRF guard on state-changing requests. Runs before
 * auth: the check only needs to know whether the credential is ambient (cookie)
 * or explicit (bearer), which is visible from the headers alone.
 * Only ambient (cookie) authentication is subject to the Origin check.
 */
export function registerSecurityHooks(app: FastifyInstance): void {
  // Async so the guard is awaited in the request pipeline; a sync hook body that
  // throws is handled the same, but the async form is what `fastify.inject` runs
  // reliably in this runtime (a sync onRequest hook deadlocks the injected
  // request). The Origin/CSRF guard still executes and still throws.
  app.addHook("onRequest", async (req) => {
    if (req.method === "POST" || req.method === "PATCH" || req.method === "PUT" || req.method === "DELETE") {
      if (usesAmbientAuth(req)) {
        assertTrustedOrigin(req);
      }
    }
  });
}

/** Parses body with a Zod schema, translating failures to 400 VALIDATION_FAILED. */
export function parseBody<T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> {
  try {
    return schema.parse(body);
  } catch (err) {
    if (err instanceof ZodError) {
      const issue = err.issues[0];
      const detail = issue
        ? `${issue.path.join(".")}: ${issue.message}`
        : "Invalid request body";
      throw apiError("VALIDATION_FAILED", detail, err.format());
    }
    throw err;
  }
}

/** Parses route params with a Zod schema, translating failures to 400 VALIDATION_FAILED. */
export function parseParams<T extends z.ZodTypeAny>(schema: T, params: unknown): z.infer<T> {
  try {
    return schema.parse(params);
  } catch (err) {
    if (err instanceof ZodError) {
      const issue = err.issues[0];
      const detail = issue
        ? `${issue.path.join(".")}: ${issue.message}`
        : "Invalid route params";
      throw apiError("VALIDATION_FAILED", detail, err.format());
    }
    throw err;
  }
}

/** Translates thrown errors into the standard JSON envelope with the right status. */
export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error, req, reply) => {
    const status = statusForError(error);
    // Anything that is not a client error is a server fault: log it (with the
    // stack) and strip the details before they reach the wire.
    if (status >= 500) {
      req.log.error({ err: error }, "unhandled error");
    }
    reply.code(status).send(errorEnvelope(status >= 500 ? undefined : error));
  });
}

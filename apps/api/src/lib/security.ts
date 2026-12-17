import { apiError } from "@spacestudy/contracts";
import type { FastifyRequest } from "fastify";

import { env } from "./env";

const ALLOWED_ORIGIN = new URL(env.WEB_ORIGIN).origin;

/**
 * Mutations ride on httpOnly cookies. SameSite=Lax already blocks a cross-site
 * form post from carrying them, but Lax permits top-level GET navigations, and a
 * future relaxation to "none" would silently open every endpoint. The Origin
 * check is the part that does not depend on cookie flags staying correct.
 */
export function assertTrustedOrigin(req: FastifyRequest): void {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return;

  const origin = req.headers.origin;
  // No Origin header: a same-origin XHR/fetch from an older client, or a
  // non-browser caller. Those carry the token via Authorization, which is not
  // ambient, so there is nothing for an attacker site to forge.
  if (origin === undefined) return;

  if (origin !== ALLOWED_ORIGIN) {
    throw apiError("FORBIDDEN", "Request origin is not allowed.");
  }
}

/**
 * True when the request was authenticated by the ambient cookie rather than an
 * explicit Authorization header. Only cookie-authenticated writes need the Origin
 * check; a bearer-token caller cannot be tricked into sending it cross-site.
 */
export function usesAmbientAuth(req: FastifyRequest): boolean {
  const header = req.headers.authorization;
  return header === undefined || !header.startsWith("Bearer ");
}

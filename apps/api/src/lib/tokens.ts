import { createHmac, randomBytes, randomUUID } from "node:crypto";

import jwt from "jsonwebtoken";

import {
  ACCESS_TOKEN_TTL_S,
  ApiError,
  REFRESH_TOKEN_TTL_S,
  apiError,
} from "@spacestudy/contracts";

import { env, isProduction } from "./env";

export const ACCESS_COOKIE = "ss_access";
export const REFRESH_COOKIE = "ss_refresh";

export type AccessTokenClaims = {
  sub: string;
  username: string;
  /** Issued-at seconds, used as the CSRF/before-refresh guard. */
  iat: number;
};

export function signAccessToken(userId: string, username: string): string {
  return jwt.sign({ sub: userId, username }, env.ACCESS_TOKEN_SECRET, {
    expiresIn: ACCESS_TOKEN_TTL_S,
    algorithm: "HS256",
  });
}

export function verifyAccessToken(token: string): AccessTokenClaims {
  try {
    const payload = jwt.verify(token, env.ACCESS_TOKEN_SECRET, {
      algorithms: ["HS256"],
    });
    if (typeof payload === "string" || !payload || typeof payload.sub !== "string") {
      throw apiError("UNAUTHENTICATED", "Invalid session");
    }
    return payload as unknown as AccessTokenClaims;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw apiError("UNAUTHENTICATED", "Your session expired. Please sign in again.");
  }
}

export function newRefreshToken(): { token: string; hash: string; id: string; familyId: string } {
  const token = randomBytes(48).toString("base64url");
  return {
    token,
    hash: hashRefreshToken(token),
    id: randomUUID(),
    familyId: randomUUID(),
  };
}

/**
 * Keyed by an HMAC rather than a bare digest, so a database leak alone cannot be
 * used to mint sessions against us — an attacker would also need
 * REFRESH_TOKEN_SECRET. The token itself is 48 random bytes, so this is defence in
 * depth rather than the thing that stops guessing.
 */
export function hashRefreshToken(token: string): string {
  return createHmac("sha256", env.REFRESH_TOKEN_SECRET).update(token).digest("hex");
}

export function refreshTokenExpiry(now = Date.now()): Date {
  return new Date(now + REFRESH_TOKEN_TTL_S * 1000);
}

export function cookieOptions(maxAgeS: number) {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeS,
  };
}

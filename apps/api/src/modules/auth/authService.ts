import { randomBytes, randomUUID } from "node:crypto";

import argon2 from "argon2";
import type { PrismaClient } from "@prisma/client";
import {
  apiError,
  type AuthResponse,
  type AuthUser,
  type LoginInput,
  type RegisterInput,
} from "@spacestudy/contracts";

import { isUniqueViolation, uniqueViolationTargets } from "../../lib/prisma";
import {
  hashRefreshToken,
  newRefreshToken,
  refreshTokenExpiry,
  signAccessToken,
} from "../../lib/tokens";
import { assertValidTimezone } from "../../lib/localDate";
import { writeOutbox } from "../../lib/outbox";

const DISPLAY_NAME_DEFAULT = (username: string) => username;

/**
 * `refreshToken` is the plaintext secret for the httpOnly cookie. It is the only
 * place a refresh token leaves this service in cleartext; the database holds only
 * its SHA-256.
 */
export type AuthSession = AuthResponse & { refreshToken: string };

export class AuthService {
  constructor(private readonly db: PrismaClient) {}

  async register(input: RegisterInput): Promise<AuthSession> {
    assertValidTimezone(input.timezone);
    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });

    const userId = randomUUID();
    try {
      await this.db.$transaction(async (tx) => {
        await tx.users.create({
          data: {
            id: userId,
            email: input.email,
            username: input.username,
            password_hash: passwordHash,
            account_status: "active",
          },
        });
        await tx.profiles.create({
          data: {
            user_id: userId,
            display_name: DISPLAY_NAME_DEFAULT(input.username),
            timezone: input.timezone,
            focus_defaults: { focusMinutes: 25, breakMinutes: 5 },
          },
        });
        await tx.astronauts.create({
          data: {
            user_id: userId,
            character_model: "astronaut-basic",
            color_scheme: "blue",
          },
        });
        await tx.spaceships.create({
          data: {
            owner_id: userId,
            environment_theme: "starter",
            customization: {},
            object_states: {},
          },
        });

        // Emit UserRegistered event for downstream consumers (spaceship, stats, etc.)
        await writeOutbox(tx, {
          aggregateType: "user",
          aggregateId: userId,
          eventType: "UserRegistered",
          payload: {
            userId,
            email: input.email,
            username: input.username,
            timezone: input.timezone,
          },
        });
      });
    } catch (err) {
      if (isUniqueViolation(err)) {
        if (uniqueViolationTargets(err, "email")) throw apiError("EMAIL_TAKEN", "An account with that email already exists.");
        if (uniqueViolationTargets(err, "username")) throw apiError("USERNAME_TAKEN", "An account with that username already exists.");
        throw apiError("CONFLICT", "An account with that email or username already exists.");
      }
      throw err;
    }

    return this.issueSession(userId);
  }


  async login(input: LoginInput): Promise<AuthSession> {
    // Accepts an email or a username (LoginSchema identifier).
    const user = await this.db.users.findFirst({
      where: {
        OR: [
          { email: input.identifier.toLowerCase() },
          { username: input.identifier.toLowerCase() },
        ],
      },
    });

    // Run a hash even when the user is missing, so login latency does not reveal
    // whether an account exists.
    const hashToCheck = user?.password_hash ?? await dummyHash();
    const valid = await argon2.verify(hashToCheck, input.password).catch(() => false);
    if (!user || !valid) {
      throw apiError("INVALID_CREDENTIALS", "Wrong email or password.");
    }
    if (user.account_status !== "active") {
      throw apiError("FORBIDDEN", "This account is not active.");
    }

    return this.issueSession(user.id);
  }

  /**
   * Rotates a refresh token within its own family. The new token must inherit
   * `family_id`, otherwise replaying an old token could no longer find the live
   * ones to revoke and theft detection would be silently impossible.
   *
   * Revocation is a compare-and-swap inside the transaction: `updateMany` keyed on
   * `revoked_at: null` means only one of two concurrent refreshes with the same
   * token wins, and the loser falls through to the reuse branch.
   */
  async refresh(rawToken: string): Promise<AuthSession> {
    const stored = await this.db.refresh_tokens.findUnique({
      where: { token_hash: hashRefreshToken(rawToken) },
    });

    if (!stored) {
      throw apiError("UNAUTHENTICATED", "Refresh token is invalid.");
    }

    if (stored.revoked_at) {
      // Someone replayed a token we already retired. Treat the whole family as
      // compromised (doc: "Reuse of an old token revokes its whole token family").
      await this.db.refresh_tokens.updateMany({
        where: { family_id: stored.family_id, revoked_at: null },
        data: { revoked_at: new Date() },
      });
      throw apiError("UNAUTHENTICATED", "Session reused. Please sign in again.");
    }

    if (stored.expires_at.getTime() < Date.now()) {
      throw apiError("UNAUTHENTICATED", "Session expired. Please sign in again.");
    }

    const next = newRefreshToken();
    await this.db.$transaction(async (tx) => {
      const retired = await tx.refresh_tokens.updateMany({
        where: { id: stored.id, revoked_at: null },
        data: { revoked_at: new Date() },
      });
      if (retired.count === 0) {
        // Lost the race to a concurrent refresh. Do not mint a child: this caller
        // is replaying, so revoke the family like any other reuse.
        await tx.refresh_tokens.updateMany({
          where: { family_id: stored.family_id, revoked_at: null },
          data: { revoked_at: new Date() },
        });
        throw apiError("UNAUTHENTICATED", "Session reused. Please sign in again.");
      }

      await tx.refresh_tokens.create({
        data: {
          id: next.id,
          user_id: stored.user_id,
          token_hash: next.hash,
          family_id: stored.family_id,
          expires_at: refreshTokenExpiry(),
        },
      });
    });

    // Read outside the transaction: userById uses this.db, not tx.
    const user = await this.userById(stored.user_id);
    return {
      user,
      accessToken: signAccessToken(stored.user_id, user.username),
      refreshToken: next.token,
    };
  }

  async logout(rawToken: string): Promise<void> {
    const stored = await this.db.refresh_tokens.findUnique({
      where: { token_hash: hashRefreshToken(rawToken) },
    });

    if (!stored) return;

    await this.db.refresh_tokens.updateMany({
      where: { family_id: stored.family_id, revoked_at: null },
      data: { revoked_at: new Date() },
    });
  }

  /** Replaces all refresh tokens, used on password change / account recovery. */
  async revokeAllForUser(userId: string): Promise<void> {
    await this.db.refresh_tokens.updateMany({
      where: { user_id: userId, revoked_at: null },
      data: { revoked_at: new Date() },
    });
  }

  async userById(userId: string): Promise<AuthUser> {
    const row = await this.db.users.findUnique({
      where: { id: userId },
      include: { profile: true },
    });
    if (!row || !row.profile) throw apiError("NOT_FOUND", "User not found");

    const defaults = (row.profile.focus_defaults ?? {}) as Record<string, unknown>;
    return {
      id: row.id,
      email: row.email,
      username: row.username,
      displayName: row.profile.display_name,
      timezone: row.profile.timezone,
      focusDefaults: {
        focusMinutes: Number(defaults.focusMinutes ?? 25),
        breakMinutes: Number(defaults.breakMinutes ?? 5),
      },
      createdAt: row.created_at.toISOString(),
    };
  }

  private async issueSession(userId: string): Promise<AuthSession> {
    const user = await this.userById(userId);
    const next = newRefreshToken();

    await this.db.refresh_tokens.create({
      data: {
        id: next.id,
        user_id: userId,
        token_hash: next.hash,
        family_id: next.familyId,
        expires_at: refreshTokenExpiry(),
      },
    });

    return {
      user,
      accessToken: signAccessToken(userId, user.username),
      refreshToken: next.token,
    };
  }
}

// Valid dummy argon2id hash generated once at startup and cached, so missing-user
// logins do the same hash work as wrong-password logins (constant-time-ish timing).
let _dummyHash: string | null = null;
async function dummyHash(): Promise<string> {
  if (_dummyHash) return _dummyHash;
  const argon2 = (await import("argon2")).default;
  _dummyHash = await argon2.hash(randomBytes(16).toString("hex"), {
    type: argon2.argon2id,
  });
  return _dummyHash;
}

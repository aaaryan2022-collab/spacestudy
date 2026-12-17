import type { PrismaClient } from "@prisma/client";
import { apiError, type PatchPreferencesInput, type PatchUserInput } from "@spacestudy/contracts";

import { assertValidTimezone } from "../../lib/localDate";

export class UserService {
  constructor(private readonly db: PrismaClient) {}

  async patchPreferences(
    userId: string,
    input: PatchPreferencesInput,
  ): Promise<{
    displayName: string;
    timezone: string;
    focusMinutes: number;
    breakMinutes: number;
  }> {
    if (input.timezone) assertValidTimezone(input.timezone);

    const profile = await this.db.profiles.findUnique({ where: { user_id: userId } });
    if (!profile) throw apiError("NOT_FOUND", "User not found");

    // Prisma replaces the whole jsonb value, so merge the current defaults in.
    const current = (profile.focus_defaults ?? {}) as Record<string, unknown>;
    const nextDefaults =
      input.focusMinutes !== undefined || input.breakMinutes !== undefined
        ? {
            focusMinutes: input.focusMinutes ?? Number(current.focusMinutes ?? 25),
            breakMinutes: input.breakMinutes ?? Number(current.breakMinutes ?? 5),
          }
        : undefined;

    const updated = await this.db.profiles.update({
      where: { user_id: userId },
      data: {
        ...(input.displayName !== undefined ? { display_name: input.displayName } : {}),
        ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
        ...(nextDefaults ? { focus_defaults: nextDefaults } : {}),
      },
    });

    const defaults = (updated.focus_defaults ?? {}) as Record<string, unknown>;
    return {
      displayName: updated.display_name,
      timezone: updated.timezone,
      focusMinutes: Number(defaults.focusMinutes ?? 25),
      breakMinutes: Number(defaults.breakMinutes ?? 5),
    };
  }

  async patchUser(
    userId: string,
    input: PatchUserInput,
  ): Promise<{
    displayName: string;
    timezone: string;
  }> {
    if (input.timezone) assertValidTimezone(input.timezone);

    const profile = await this.db.profiles.findUnique({ where: { user_id: userId } });
    if (!profile) throw apiError("NOT_FOUND", "User not found");

    const updated = await this.db.profiles.update({
      where: { user_id: userId },
      data: {
        ...(input.displayName !== undefined ? { display_name: input.displayName } : {}),
        ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
      },
    });

    return {
      displayName: updated.display_name,
      timezone: updated.timezone,
    };
  }

  async getPublicProfile(userId: string): Promise<{
    id: string;
    username: string;
    displayName: string;
    createdAt: string;
  }> {
    const user = await this.db.users.findUnique({
      where: { id: userId },
      select: { id: true, username: true, created_at: true },
    });
    if (!user) throw apiError("NOT_FOUND", "User not found");

    const profile = await this.db.profiles.findUnique({ where: { user_id: userId } });
    if (!profile) throw apiError("NOT_FOUND", "Profile not found");

    return {
      id: user.id,
      username: user.username,
      displayName: profile.display_name,
      createdAt: user.created_at.toISOString(),
    };
  }
}

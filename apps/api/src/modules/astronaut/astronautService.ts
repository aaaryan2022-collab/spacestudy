import type { PrismaClient } from "@prisma/client";
import { Prisma } from "@prisma/client";

import { apiError } from "@spacestudy/contracts";
import type { Astronaut, PatchAstronautInput } from "@spacestudy/contracts";

type AstronautRow = {
  user_id: string;
  character_model: string;
  outfit: string | null;
  color_scheme: string | null;
  animation_preferences: Prisma.JsonValue | null;
  updated_at: Date;
};

const toAstronaut = (row: AstronautRow): Astronaut => ({
  userId: row.user_id,
  characterModel: row.character_model,
  outfit: row.outfit,
  colorScheme: row.color_scheme,
  animationPreferences: (row.animation_preferences as Record<string, unknown> | null) ?? null,
  updatedAt: row.updated_at.toISOString(),
});

export class AstronautService {
  constructor(private readonly db: PrismaClient) {}

  async getMyAstronaut(userId: string): Promise<Astronaut> {
    const row = await this.db.astronauts.findUnique({ where: { user_id: userId } });
    if (!row) throw apiError("NOT_FOUND", "Astronaut not found");
    return toAstronaut(row);
  }

  async ensureAstronaut(userId: string): Promise<Astronaut> {
    const existing = await this.db.astronauts.findUnique({ where: { user_id: userId } });
    if (existing) return toAstronaut(existing);

    const created = await this.db.astronauts.create({
      data: {
        user_id: userId,
        character_model: "default",
        outfit: null,
        color_scheme: null,
        animation_preferences: Prisma.JsonNull,
      },
    });
    return toAstronaut(created);
  }

  async patchAstronaut(userId: string, input: PatchAstronautInput): Promise<Astronaut> {
    const now = new Date();
    const updated = await this.db.astronauts.update({
      where: { user_id: userId },
      data: {
        character_model: input.characterModel ?? undefined,
        outfit: input.outfit ?? undefined,
        color_scheme: input.colorScheme ?? undefined,
        animation_preferences: input.animationPreferences as Prisma.InputJsonValue | undefined,
        updated_at: now,
      },
    });
    return toAstronaut(updated);
  }
}
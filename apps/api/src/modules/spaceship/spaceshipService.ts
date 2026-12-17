import type { PrismaClient } from "@prisma/client";
import { Prisma } from "@prisma/client";

import { apiError } from "@spacestudy/contracts";
import type { Spaceship, PatchCustomizationInput, Unlock } from "@spacestudy/contracts";

type SpaceshipRow = {
  id: string;
  owner_id: string;
  environment_theme: string;
  customization: Prisma.JsonValue | null;
  object_states: Prisma.JsonValue | null;
  last_visited_at: Date | null;
  created_at: Date;
  updated_at: Date;
};

type UnlockRow = {
  user_id: string;
  item_key: string;
  source: string;
  unlocked_at: Date;
};

const toSpaceship = (row: SpaceshipRow): Spaceship => ({
  id: row.id,
  ownerId: row.owner_id,
  environmentTheme: row.environment_theme as Spaceship["environmentTheme"],
  customization: (row.customization as Record<string, unknown> | null) ?? null,
  objectStates: (row.object_states as Record<string, unknown> | null) ?? null,
  lastVisitedAt: row.last_visited_at?.toISOString() ?? null,
  createdAt: row.created_at.toISOString(),
  updatedAt: row.updated_at.toISOString(),
});

const toUnlock = (row: UnlockRow): Unlock => ({
  itemKey: row.item_key,
  source: row.source,
  unlockedAt: row.unlocked_at.toISOString(),
});

export class SpaceshipService {
  constructor(private readonly db: PrismaClient) {}

  async getMySpaceship(userId: string): Promise<Spaceship> {
    const row = await this.db.spaceships.findUnique({ where: { owner_id: userId } });
    if (!row) throw apiError("NOT_FOUND", "Spaceship not found");
    return toSpaceship(row);
  }

  async getSpaceshipById(spaceshipId: string): Promise<Spaceship> {
    const row = await this.db.spaceships.findUnique({ where: { id: spaceshipId } });
    if (!row) throw apiError("NOT_FOUND", "Spaceship not found");
    return toSpaceship(row);
  }

  async patchCustomization(
    userId: string,
    input: PatchCustomizationInput,
  ): Promise<Spaceship> {
    const now = new Date();
    const updated = await this.db.spaceships.update({
      where: { owner_id: userId },
      data: {
        customization: input.customization as Prisma.InputJsonValue,
        object_states: input.objectStates as Prisma.InputJsonValue | undefined,
        updated_at: now,
      },
    });
    return toSpaceship(updated);
  }

  async getMyUnlocks(userId: string): Promise<Unlock[]> {
    const rows = await this.db.user_unlocks.findMany({
      where: { user_id: userId },
      orderBy: { unlocked_at: "desc" },
    });
    return rows.map(toUnlock);
  }

  async ensureSpaceship(userId: string): Promise<Spaceship> {
    const existing = await this.db.spaceships.findUnique({ where: { owner_id: userId } });
    if (existing) return toSpaceship(existing);

    const created = await this.db.spaceships.create({
      data: {
        owner_id: userId,
        environment_theme: "starter",
        customization: Prisma.JsonNull,
        object_states: Prisma.JsonNull,
      },
    });
    return toSpaceship(created);
  }
}
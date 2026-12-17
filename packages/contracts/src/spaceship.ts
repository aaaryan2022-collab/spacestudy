import { z } from "zod";

/** Spaceship environment themes. */
export const EnvironmentThemeSchema = z.enum(["starter", "commander", "explorer"]);
export type EnvironmentTheme = z.infer<typeof EnvironmentThemeSchema>;

/** Customization JSON shape (kept loose for extensibility). */
export const CustomizationSchema = z.record(z.unknown());
export type Customization = z.infer<typeof CustomizationSchema>;

/** Object states JSON shape. */
export const ObjectStatesSchema = z.record(z.unknown());
export type ObjectStates = z.infer<typeof ObjectStatesSchema>;

export const SpaceshipSchema = z.object({
  id: z.string().uuid(),
  ownerId: z.string().uuid(),
  environmentTheme: EnvironmentThemeSchema,
  customization: CustomizationSchema.nullable(),
  objectStates: ObjectStatesSchema.nullable(),
  lastVisitedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Spaceship = z.infer<typeof SpaceshipSchema>;

export const PatchCustomizationSchema = z.object({
  customization: CustomizationSchema,
  objectStates: ObjectStatesSchema.optional(),
});
export type PatchCustomizationInput = z.infer<typeof PatchCustomizationSchema>;

export const UnlockSchema = z.object({
  itemKey: z.string(),
  source: z.string(),
  unlockedAt: z.string(),
});
export type Unlock = z.infer<typeof UnlockSchema>;
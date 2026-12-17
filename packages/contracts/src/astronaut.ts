import { z } from "zod";

export const AstronautSchema = z.object({
  userId: z.string().uuid(),
  characterModel: z.string(),
  outfit: z.string().nullable(),
  colorScheme: z.string().nullable(),
  animationPreferences: z.record(z.unknown()).nullable(),
  updatedAt: z.string(),
});
export type Astronaut = z.infer<typeof AstronautSchema>;

export const PatchAstronautSchema = z.object({
  characterModel: z.string().optional(),
  outfit: z.string().nullable().optional(),
  colorScheme: z.string().nullable().optional(),
  animationPreferences: z.record(z.unknown()).nullable().optional(),
}).refine((v) => Object.keys(v).length > 0, "No fields to update");
export type PatchAstronautInput = z.infer<typeof PatchAstronautSchema>;
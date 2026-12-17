import { z } from "zod";

/** Public profile view (for other users). */
export const PublicProfileSchema = z.object({
  user: z.object({
    id: z.string().uuid(),
    username: z.string(),
    displayName: z.string(),
    createdAt: z.string(),
  }),
  astronaut: z.object({
    characterModel: z.string(),
    outfit: z.string().nullable(),
    colorScheme: z.string().nullable(),
  }).nullable(),
  stats: z.object({
    currentStreak: z.number().int(),
    totalFocusSeconds: z.number().int(),
    sessionsCompleted: z.number().int(),
  }).nullable(),
});
export type PublicProfile = z.infer<typeof PublicProfileSchema>;
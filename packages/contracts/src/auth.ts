import { z } from "zod";
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
} from "./constants";

/** Postgres `citext` compares case-insensitively; we normalise before writing. */
export const normalizeUsername = (value: string): string => value.trim().toLowerCase();

export const USERNAME_PATTERN = /^[a-z0-9_]+$/;

export const RegisterSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1)
    .max(254)
    .email()
    .transform((v) => v.toLowerCase()),
  username: z
    .string()
    .transform(normalizeUsername)
    .refine(
      (v) => v.length >= USERNAME_MIN_LENGTH && v.length <= USERNAME_MAX_LENGTH,
      `Username must be ${USERNAME_MIN_LENGTH}-${USERNAME_MAX_LENGTH} characters`,
    )
    .refine(
      (v) => USERNAME_PATTERN.test(v),
      "Username may only contain letters, numbers and underscores",
    ),
  /**
   * Length is checked before trimming: stripping whitespace from a password that
   * is all spaces would otherwise turn a rejected password into an empty one.
   */
  password: z
    .string()
    .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
    .max(PASSWORD_MAX_LENGTH),
  timezone: z.string().min(1).max(64).default("UTC"),
});
export type RegisterInput = z.infer<typeof RegisterSchema>;

export const LoginSchema = z.object({
  /** Accepts an email or a username. */
  identifier: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const AuthUserSchema = z.object({
  id: z.string().uuid(),
  email: z.string(),
  username: z.string(),
  displayName: z.string(),
  timezone: z.string(),
  focusDefaults: z.object({
    focusMinutes: z.number().int(),
    breakMinutes: z.number().int(),
  }),
  createdAt: z.string(),
});
export type AuthUser = z.infer<typeof AuthUserSchema>;

export const AuthResponseSchema = z.object({
  user: AuthUserSchema,
  accessToken: z.string(),
});
export type AuthResponse = z.infer<typeof AuthResponseSchema>;

/**
 * What the services hand the route layer. The refresh token is deliberately
 * outside AuthResponseSchema: the route reads it to set an httpOnly cookie and
 * strips it before the body is sent, so it never reaches page scripts.
 */
export const AuthSessionSchema = AuthResponseSchema.extend({
  refreshToken: z.string(),
});
export type AuthSession = z.infer<typeof AuthSessionSchema>;

export const PatchPreferencesSchema = z.object({
  displayName: z.string().trim().min(1).max(48).optional(),
  timezone: z.string().min(1).max(64).optional(),
  focusMinutes: z.number().int().positive().optional(),
  breakMinutes: z.number().int().nonnegative().optional(),
}).refine((v) => Object.keys(v).length > 0, "No fields to update");
export type PatchPreferencesInput = z.infer<typeof PatchPreferencesSchema>;

/** Full profile update (displayName + timezone). */
export const PatchUserSchema = z.object({
  displayName: z.string().trim().min(1).max(48).optional(),
  timezone: z.string().min(1).max(64).optional(),
}).refine((v) => Object.keys(v).length > 0, "No fields to update");
export type PatchUserInput = z.infer<typeof PatchUserSchema>;

/** Token revocation request. */
export const RevokeAllSchema = z.object({
  /** Optional: revoke only this specific refresh token instead of all. */
  refreshToken: z.string().optional(),
});
export type RevokeAllInput = z.infer<typeof RevokeAllSchema>;

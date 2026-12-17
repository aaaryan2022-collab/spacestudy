import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_PORT: z.coerce.number().int().positive().default(3001),
  DATABASE_URL: z.string().min(1),
  ACCESS_TOKEN_SECRET: z.string().min(16),
  REFRESH_TOKEN_SECRET: z.string().min(16),
  WEB_ORIGIN: z.string().url().default("http://localhost:3000"),
  FOCUS_SWEEP_INTERVAL_MS: z.coerce.number().int().min(100).default(1000),
  TRUST_PROXY: z.coerce.number().int().min(0).max(1).default(0),
});

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((i) => `  ${i.path.join(".")}: ${i.message}`)
    .join("\n");
  throw new Error(`Invalid environment. Copy .env.example to .env and fill it in.\n${issues}`);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === "production";

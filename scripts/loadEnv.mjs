import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";

/**
 * Minimal .env loader so we do not depend on a runtime flag that behaves
 * differently under tsx on Windows. Later files (apps/api/.env) win over the
 * repo root, which lets one shared DATABASE_URL live at the root and a
 * Prisma-visible copy sit next to the schema.
 */
export function loadEnv(startDir) {
  const candidates = [];
  let dir = startDir;
  for (let i = 0; i < 5; i += 1) {
    candidates.push(resolve(dir, ".env"));
    dir = dirname(dir);
  }
  const loaded = [];
  for (const file of candidates) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      // Already-loaded higher-priority file wins; real env vars win over files.
      if (!(key in loaded)) loaded[key] = value;
      if (!(key in process.env)) process.env[key] = value;
    }
  }
  return loaded;
}

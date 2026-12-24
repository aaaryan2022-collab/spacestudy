import { defineConfig } from '@playwright/test';

/**
 * Runs against the local dev stack (`npm run dev` in the repo root: web :3000,
 * api :3001, Postgres :5433). Set BASE_URL to point elsewhere.
 */
export default defineConfig({
  testDir: './apps/web/tests',
  timeout: 120_000,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:3000',
  },
});

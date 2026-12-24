/**
 * Playwright smoke test: full auth + focus-room flow.
 *
 *   register -> login -> open the Phaser focus room -> start a 5-minute
 *   focus session -> pause -> resume -> stop ("Stand up").
 *
 * Screenshots are written as real files under <cwd>/test-results/screenshots
 * so they can be inspected outside the test runner.
 *
 * Run from the repo root (the same directory the dev server is started from)
 * against the local stack:
 *
 *   npx playwright test apps/web/tests/playwright/auth-smoke.test.ts \
 *     --reporter=list --workers=1
 *
 * Uses a unique user per run so it can be re-run without collisions.
 */
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const SHOT_DIR = path.join(process.cwd(), 'test-results', 'screenshots');

test('register, log in, drive a 5-minute focus session in the room', async ({ page, request }, testInfo) => {
  test.setTimeout(120_000);
  fs.mkdirSync(SHOT_DIR, { recursive: true });

  const stamp = Date.now();
  const email = `playwright.smoke.${stamp}@spacestudy.dev`;
  const username = `pilot_${stamp}`; // 19 chars, under the 24-char max
  const password = 'CorrectHorseBattery9';

  const shot = async (name: string) => {
    const file = path.join(SHOT_DIR, `${name}.png`);
    await page.screenshot({ path: file });
    await testInfo.attach(name, { body: fs.readFileSync(file), contentType: 'image/png' });
  };

  // --- 1. Register -----------------------------------------------------
  await page.goto(`${BASE_URL}/register`);
  await page.locator('input[type="email"]').waitFor();
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="text"]', username);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]');

  // Registration auto-logs-in (issues httpOnly cookies). Depending on timing it
  // lands on /login or straight on /dashboard.
  await page.waitForURL(/\/(login|dashboard)/, { timeout: 20_000 });
  await shot('1-registered');

  // --- 2. Log in (only if we ended up on /login) -----------------------
  if (page.url().includes('/login')) {
    await page.fill('input[type="email"]', email);
    await page.fill('input[type="password"]', password);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
  }
  await shot('2-logged-in');

  // Set a 5-minute focus default so the room's timer starts at 5:00. The
  // browser carries the httpOnly auth cookie, so this works from the page.
  await page.evaluate(async () => {
    const res = await fetch('/api/v1/users/me/preferences', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ focusMinutes: 5, breakMinutes: 0 }),
    });
    if (!res.ok) throw new Error(`failed to set 5-minute default: ${res.status}`);
  });

  // --- 3. Open the focus room (fresh mount re-reads the user) ---------
  await page.goto(`${BASE_URL}/game`);
  await expect(page.locator('canvas').first()).toBeVisible({ timeout: 20_000 });
  // The timer panel shows the upcoming 5-minute session while idle.
  await expect(page.getByRole('button', { name: /Start Study/i })).toBeVisible({ timeout: 20_000 });
  // The 5-minute default should drive the idle clock to 05:00.
  await expect(page.getByText('05:00', { exact: true }).first()).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(500); // let the Phaser scene settle
  await shot('3-room-idle');

  // --- 4. Start -------------------------------------------------------
  await page.getByRole('button', { name: /Start Study/i }).click();
  // While running the main control reads "Pause" and the top-center bar shows.
  await expect(page.getByRole('button', { name: /Pause/i }).first()).toBeVisible({ timeout: 10_000 });
  await shot('4-running');

  // --- 5. Pause -------------------------------------------------------
  await page.getByRole('button', { name: /Pause/i }).first().click();
  await expect(page.getByRole('button', { name: /Resume/i })).toBeVisible({ timeout: 10_000 });
  await shot('5-paused');

  // --- 6. Resume ------------------------------------------------------
  await page.getByRole('button', { name: /Resume/i }).click();
  await expect(page.getByRole('button', { name: /Pause/i }).first()).toBeVisible({ timeout: 10_000 });
  await shot('6-resumed');

  // --- 7. Stop ("Stand up") -------------------------------------------
  await page.getByRole('button', { name: /Stand up/i }).first().click();
  await expect(page.getByRole('button', { name: /Start Study/i })).toBeVisible({ timeout: 10_000 });
  await shot('7-stopped');
});
